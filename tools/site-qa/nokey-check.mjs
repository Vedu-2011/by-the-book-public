// Local check that /check stays honest with no AI key (job 079). Exits 1 if either step fails.
// Usage: node tools/site-qa/nokey-check.mjs <screenshot dir> [base url, default http://localhost:3013]
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const out = process.argv[2];
const base = process.argv[3] ?? "http://localhost:3013";
const messages = { "": JSON.parse(readFileSync("messages/en.json", "utf8")), "/es": JSON.parse(readFileSync("messages/es.json", "utf8")) };
const b = await chromium.launch();
let failed = false;
for (const [lang, w] of [["", 375], ["/es", 1440]]) {
  const name = lang || "/en";
  const expected = messages[lang].check.errorTitles.unavailable;
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  await p.goto(`${base}${lang}/check`, { waitUntil: "networkidle" });
  await p.waitForTimeout(1000); // hydration
  await p.locator('input[type="url"]').first().fill("https://example.org/some-new-handbook.pdf");
  await p.locator('form button[type="submit"]').first().click();
  const err = p.getByTestId("check-error");
  await err.waitFor({ timeout: 15000 });
  const text = (await err.innerText()).replace(/\n+/g, " | ");
  const okError = text.includes(expected);
  console.log(name, okError ? "PASS" : "FAIL", "error:", text);
  failed ||= !okError;
  await err.scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${out}/check-nokey${lang.replace("/", "-") || "-en"}-${w}.png` });
  // A saved example still gives a full result.
  await p.locator("ul button").first().click();
  try {
    await p.locator("#result").waitFor({ timeout: 20000 });
    const gone = (await p.getByTestId("check-error").count()) === 0;
    console.log(name, gone ? "PASS" : "FAIL", "saved example shows a result; error gone:", gone);
    failed ||= !gone;
  } catch {
    console.log(name, "FAIL", "saved example gave no result");
    failed = true;
  }
  await p.screenshot({ path: `${out}/check-nokey-example${lang.replace("/", "-") || "-en"}-${w}.png` });
}
await b.close();
process.exit(failed ? 1 : 0);
