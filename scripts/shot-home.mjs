// Quick look at the home page while building (job ui1 050): screenshots at given widths and moments after load, plus
// optional full-page shots. Playwright's own Chromium, headless. Usage:
//   node scripts/shot-home.mjs <url> <out dir> [--times 100,300,1500] [--widths 1440,375] [--full]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [url, out, ...rest] = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : dflt;
};
const times = opt("times", "1500").split(",").map(Number);
const widths = opt("widths", "1440,375").split(",").map(Number);
const full = rest.includes("--full");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const w of widths) {
  const h = w < 700 ? 812 : 900;
  for (const t of times) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: "commit" });
    const start = Date.now();
    await page.waitForFunction(() => document.body !== null);
    await page.waitForTimeout(Math.max(0, t - (Date.now() - start)));
    await page.screenshot({ path: `${out}/w${w}-t${t}.png`, fullPage: full });
    await page.close();
  }
}
await browser.close();
