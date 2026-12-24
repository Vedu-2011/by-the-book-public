// /check judge paths (job 090). Saved (published) handbooks answer from saved results for free; LIVE=1 also runs
// the two paid paths (an Illinois handbook, and a link pasted on the home page), one AI check each.
// LIVE=1 ONLY_PASTE=1 QA_TAG=x WAIT_LOGIC=1 runs only the pasted link, under a new tag, and waits for the logic check.
// Usage: [LIVE=1] node tools/site-qa/check-090.mjs <out dir> [base, default http://localhost:3013]
import { chromium } from "playwright";

const out = process.argv[2];
const base = process.argv[3] ?? "http://localhost:3013";
const CA_FOUND = "https://resources.finalsite.net/images/v1761260701/efcpsorg/aeobekb7zkoomekidead/25-26LAZEARFAMILYHANDBOOKEnglish.pdf";
const CA_CLEAN = "https://cdn.prod.website-files.com/698dfd853da66b824162781f/6ac406886d6abd34eb082765_DOSA%20Parent%20and%20Student%20Handbook%2026-27.pdf";
const IL = "https://content.myconnectsuite.com/api/documents/a64b11fced7f4191a96e40e1ca7eea96.pdf";
// The same CA handbook with a query string: not in the saved results, so it goes to the live engine.
const CA_PASTED = `${CA_FOUND}?qa=${process.env.QA_TAG ?? "090"}`;
const LIVE_WAIT_MS = 150000;

const cases = [
  { name: "ca-found", url: CA_FOUND, widths: [375, 1440], via: "form" },
  { name: "ca-clean", url: CA_CLEAN, widths: [375, 1440], via: "form" },
  { name: "es-ca-found", url: CA_FOUND, widths: [375], via: "form", lang: "/es" },
  ...(process.env.LIVE ? [
    ...(process.env.ONLY_PASTE ? [] : [{ name: "il-live", url: IL, widths: [1440], via: "form" }]),
    { name: "home-paste-live", url: CA_PASTED, widths: [375], via: "home" },
  ] : []),
];
const b = await chromium.launch();
let failed = false;
for (const c of cases) for (const w of c.widths) {
  // QA_IP: a made-up local address, so a rerun is not stopped by the 3-a-day visitor limit (only real on Vercel).
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, extraHTTPHeaders: process.env.QA_IP ? { "x-real-ip": process.env.QA_IP } : {} });
  const p = await ctx.newPage();
  const errors = [];
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 160)}`));
  const lang = c.lang ?? "";
  const t0 = Date.now();
  if (c.via === "home") {
    await p.goto(`${base}${lang || "/"}`, { waitUntil: "networkidle" });
    await p.waitForTimeout(800);
    await p.locator("#home-check-url").fill(c.url);
    await p.locator("#home-check-url").press("Enter");
    await p.waitForURL(/\/check\?url=/);
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(800);
    const prefilled = await p.locator('input[type="url"]').first().inputValue();
    if (prefilled !== c.url) { console.log("FAIL", c.name, "prefill:", prefilled); failed = true; }
  } else {
    await p.goto(`${base}${lang}/check`, { waitUntil: "networkidle" });
    await p.waitForTimeout(800);
    await p.locator('input[type="url"]').first().fill(c.url);
  }
  await p.locator('form button[type="submit"]').first().click();
  let verdict = "FAIL";
  let summary = "";
  try {
    await Promise.race([
      p.locator("#result").waitFor({ timeout: LIVE_WAIT_MS }),
      p.getByTestId("check-error").waitFor({ timeout: LIVE_WAIT_MS }),
    ]);
    await p.waitForTimeout(1500);
    // The logic check streams in after the result; wait until its line stops saying "running".
    if (process.env.WAIT_LOGIC && (await p.getByTestId("check-logic-status").count())) {
      await p.waitForFunction(() => !/one passage at a time|un pasaje a la vez/i.test(document.querySelector("[data-testid='check-logic-status']")?.textContent ?? ""), null, { timeout: LIVE_WAIT_MS });
      summary = `logic: ${(await p.getByTestId("check-logic-status").first().innerText({ timeout: 5000 }).catch(() => "status line gone")).replace(/\s+/g, " ").slice(0, 160)} · `;
    }
    const err = await p.getByTestId("check-error").count();
    const section = err ? p.getByTestId("check-error") : p.locator("#result").locator("xpath=ancestor::section[1]");
    summary += (await section.innerText()).replace(/\s+/g, " ").slice(0, 400);
    verdict = err ? "FAIL" : "PASS";
    await (err ? p.getByTestId("check-error") : p.locator("#result")).scrollIntoViewIfNeeded();
  } catch (e) {
    summary = `no result: ${e.message.slice(0, 80)}`;
  }
  const sideways = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  if (sideways || errors.length) verdict = "FAIL";
  failed ||= verdict === "FAIL";
  await p.screenshot({ path: `${out}/check-${c.name}-${w}.jpg`, type: "jpeg", quality: 55 });
  console.log(verdict, c.name, w, `${Math.round((Date.now() - t0) / 1000)}s`, sideways ? "SIDEWAYS" : "", errors.length ? `console: ${errors[0]}` : "", "|", summary);
  await ctx.close();
}
await b.close();
process.exit(failed ? 1 : 0);
