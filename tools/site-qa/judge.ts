// "Be the judge": the five things a judge does in the first minute, on a phone, on production. Times each step and
// saves a screenshot per step (docs/site-qa/judge-*.jpg). The /check example returns a saved answer: $0, no AI call.
// Usage: npx tsx tools/site-qa/judge.ts [--base https://getbythebook.vercel.app]
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { TARGETS } from "./config";

const ROOT = process.cwd();
const SHOTS = join(ROOT, "docs/site-qa");
const OUT = join(ROOT, "tools/site-qa/out");

type Step = { step: string; ms: number | null; ok: boolean; notes: string[]; screenshot: string };

/** A California school whose live result has a finding (the first by code, so the run is repeatable). */
async function schoolWithFinding(): Promise<{ cds: string; name: string }> {
  const dir = join(ROOT, "public-data/live/results");
  const names = new Map((JSON.parse(await readFile(join(ROOT, "public-data/live/schools.json"), "utf8")) as { cds: string; name: string }[]).map((s) => [s.cds, s.name]));
  for (const file of (await readdir(dir)).sort()) {
    const result = JSON.parse(await readFile(join(dir, file), "utf8")) as { cds: string; state: string };
    const name = names.get(result.cds);
    // A name that only this school has, so the search has one right answer.
    if (result.state === "findings" && name && [...names.values()].filter((n) => n === name).length === 1) return { cds: result.cds, name };
  }
  throw new Error("No school with a finding in public-data/live/results.");
}

async function shot(page: Page, name: string): Promise<string> {
  const file = `judge-${name}.jpg`;
  await page.screenshot({ path: join(SHOTS, file), type: "jpeg", quality: 60 });
  return file;
}

async function timed<T>(fn: () => Promise<T>): Promise<{ ms: number; value: T }> {
  const started = Date.now();
  const value = await fn();
  return { ms: Date.now() - started, value };
}

async function main(): Promise<void> {
  const arg = process.argv.indexOf("--base");
  const base = arg >= 0 ? process.argv[arg + 1] : TARGETS.prod.base;
  await mkdir(SHOTS, { recursive: true });
  await mkdir(OUT, { recursive: true });
  const school = await schoolWithFinding();
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const steps: Step[] = [];
  const run = async (step: string, body: (notes: string[]) => Promise<void>) => {
    const notes: string[] = [];
    let ok = true;
    let ms: number | null = null;
    try { ms = (await timed(() => body(notes))).ms; }
    catch (error) { ok = false; notes.push(`FAILED: ${(error instanceof Error ? error.message : String(error)).split("\n")[0]}`); }
    steps.push({ step, ms, ok, notes, screenshot: await shot(page, String(steps.length + 1)) });
  };
  try {
    await run("1. Open the link on a phone", async (notes) => {
      await page.goto(base, { waitUntil: "load" });
      const h1 = page.locator("h1").first();
      await h1.waitFor();
      notes.push(`first heading: “${(await h1.innerText()).replace(/\s+/g, " ").slice(0, 120)}”`);
      notes.push(`search box visible without scrolling: ${await page.getByRole("search").first().isVisible() && (await page.getByRole("search").first().boundingBox())!.y < 812}`);
    });
    await run(`2. Search a school (“${school.name}”)`, async (notes) => {
      const input = page.getByRole("search").locator("input").first();
      await input.click();
      await input.fill(school.name);
      const started = Date.now();
      const hit = page.locator(`a[href*="${school.cds}"]`).first();
      await hit.waitFor({ timeout: 10000 });
      notes.push(`result appeared ${Date.now() - started} ms after typing`);
      await Promise.all([page.waitForURL(`**/${school.cds}`), hit.click()]);
      await page.waitForLoadState("load");
      notes.push(`school page: ${page.url().replace(base, "")}`);
    });
    await run("3. Open a finding", async (notes) => {
      const card = page.locator("article").first();
      await card.waitFor({ timeout: 10000 });
      await card.scrollIntoViewIfNeeded();
      const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
      notes.push(`quote shown: ${await card.locator("blockquote").count() > 0}`);
      notes.push(`"not legal advice" on the page: ${/not legal advice/i.test(text)}`);
      notes.push(`link to the school's own file: ${await card.locator("a[href^='http']").count() > 0}`);
      notes.push(`law link + rule page link: ${await card.locator("a[href*='/rule/']").count() > 0}`);
    });
    await run("4. Switch to Spanish", async (notes) => {
      await page.evaluate(() => window.scrollTo(0, 0));
      const es = page.locator("a[hreflang='es']").first();
      await Promise.all([page.waitForURL("**/es/**"), es.click()]);
      await page.waitForLoadState("load");
      notes.push(`now at ${page.url().replace(base, "")} (same school: ${page.url().includes(school.cds)})`);
      notes.push(`html lang: ${await page.locator("html").getAttribute("lang")}`);
    });
    await run("5. Try /check with an example", async (notes) => {
      await page.goto(`${base}/check`, { waitUntil: "load" });
      const example = page.locator("button", { hasText: /./ }).filter({ has: page.locator("span.font-bold") }).first();
      await example.waitFor({ timeout: 10000 });
      notes.push(`example tried: ${(await example.innerText()).replace(/\s+/g, " ").slice(0, 80)}`);
      const started = Date.now();
      await example.click();
      // The result heading (#result) replaces the progress card (#progress) when the answer is in.
      const shown = await page.locator("#result").waitFor({ timeout: 60000 }).then(() => true).catch(() => false);
      if (!shown) notes.push("no result within 60 s");
      await page.locator("#result").scrollIntoViewIfNeeded().catch(() => undefined);
      notes.push(`answer shown after ${Date.now() - started} ms`);
      await page.waitForTimeout(1500);
    });
  } finally {
    await browser.close();
  }
  await writeFile(join(OUT, "judge.json"), `${JSON.stringify({ base, school, steps }, null, 2)}\n`);
  for (const s of steps) process.stdout.write(`${s.ok ? "OK " : "BAD"} ${s.step} — ${s.ms ?? "-"} ms — ${s.notes.join(" · ")} [${s.screenshot}]\n`);
}

main().catch((error) => { process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`); process.exitCode = 1; });
