// Proves each in-page check catches a real problem and stays quiet on a clean page. Made-up HTML, no network.
// Usage: npx tsx tools/site-qa/selftest.ts   (exits 1 if a check misses)
import { chromium } from "playwright";
import { pageChecks } from "./checks";
import { BANNED, LEFTOVER } from "./config";

const BAD = `<html lang="es"><body style="margin:0;font:16px sans-serif">
  <div style="position:relative;height:60px"><p style="position:absolute;top:0;left:0;margin:0">Primera línea de texto aquí</p>
  <p style="position:absolute;top:4px;left:10px;margin:0">Segunda línea encima</p></div>
  <div style="width:900px">Una caja muy ancha que no cabe</div>
  <div style="width:80px;height:20px;overflow:hidden;white-space:nowrap">Texto que se corta porque es muy largo</div>
  <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
  <p>Check your school handbook and read what the law says about recess.</p>
  <p lang="en">Check your school handbook and read the law.</p>
  <p>Este manual es ilegal según la ley.</p>
  <p>TODO: escribir esto</p>
  <p>Maple Grove Elementary School Handbook</p>
</body></html>`;
const CLEAN = `<html lang="es"><body style="margin:0;font:16px sans-serif">
  <p>Revise el manual de su escuela y lea lo que dice la ley sobre el recreo.</p>
  <p lang="en">Check your school handbook and read the law.</p>
  <blockquote class="font-book">Students who violate the dress code lose recess.</blockquote>
  <a href="/es">EN<span class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)"> English</span></a>
  <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="">
  <p>Made-up sample data used only in tests.</p>
</body></html>`;

async function run(html: string) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
  });
  await context.addInitScript({ content: "window.__name = (f) => f;" });
  const page = await context.newPage();
  await page.setContent(html);
  const result = await page.evaluate(pageChecks, {
    banned: BANNED.source,
    leftover: LEFTOVER.source,
    spanish: true,
  });
  await browser.close();
  return result;
}

async function main(): Promise<void> {
  const bad = await run(BAD);
  const clean = await run(CLEAN);
  const expectations: [string, boolean][] = [
    ["bad: overlapping text found", bad.overlaps.length > 0],
    ["bad: sideways scrolling found", bad.sideways !== null],
    ["bad: cut-off text found", bad.clipped.length > 0],
    ["bad: image without alt found", bad.imgNoAlt.length === 1],
    [
      "bad: English on the Spanish page found",
      bad.englishOnSpanish.some((t) => t.startsWith("Check your school")),
    ],
    [
      "bad: text marked lang=en not flagged",
      !bad.englishOnSpanish.some((t) => t.includes("read the law.")),
    ],
    [
      "bad: English name sorted as a name",
      bad.englishNames.some((t) => t.includes("Maple Grove")),
    ],
    ["bad: banned word in our words found", bad.banned.some((b) => !b.quoted)],
    ["bad: leftover found", bad.leftover.some((t) => t.includes("TODO"))],
    ["clean: no overlaps", clean.overlaps.length === 0],
    ["clean: no sideways", clean.sideways === null],
    ["clean: no English left", clean.englishOnSpanish.length === 0],
    ['clean: alt="" is fine', clean.imgNoAlt.length === 0],
    [
      "clean: banned word only inside a handbook quote",
      clean.banned.length === 1 && clean.banned[0].quoted,
    ],
    [
      'clean: "Made-up sample data" is not a leftover',
      clean.leftover.length === 0,
    ],
  ];
  let failed = 0;
  for (const [name, ok] of expectations) {
    process.stdout.write(`${ok ? "PASS" : "FAIL"} ${name}\n`);
    if (!ok) failed += 1;
  }
  if (failed) {
    process.stdout.write(`${JSON.stringify({ bad, clean }, null, 1)}\n`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  process.stderr.write(
    `${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
});
