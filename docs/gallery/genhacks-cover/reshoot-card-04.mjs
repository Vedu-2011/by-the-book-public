// Puts today's home search (typed "Charles F") on gallery card 04 and re-shoots docs/screenshots/home.png + search.png.
// The card's HTML source is only on the MacBook, so this repaints just the screenshot panel, at the same place and size.
// The raw shot is kept beside this file (card-04-search.png). Safe to run twice.
// Run from the repo root: node docs/gallery/genhacks-cover/reshoot-card-04.mjs http://localhost:3012
import { chromium } from "@playwright/test";
import fs from "node:fs";
const base = process.argv[2];
if (!base) throw new Error("usage: reshoot-card-04.mjs <base url>");
const CARD = "public/devpost-gallery/genhacks/card-04.png";
const RAW = "docs/gallery/genhacks-cover/card-04-search.png";
const PANEL = { x: 760, y: 150, w: 670, h: 600 };
const browser = await chromium.launch();

async function open(viewport, deviceScaleFactor, typed) {
  const page = await browser.newPage({ viewport, deviceScaleFactor });
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500); // the headline's entrance
  if (typed) {
    const box = page.getByRole("combobox").or(page.getByRole("searchbox")).first();
    await box.click();
    await box.pressSequentially(typed, { delay: 60 });
    await page.getByText(typed === "Fresno" ? "West Fresno Middle" : "Charles F. Brown Elementary").first().waitFor();
    await page.waitForTimeout(800);
  }
  return page;
}

let page = await open({ width: 1440, height: 900 }, 1);
await page.screenshot({ path: "docs/screenshots/home.png" });
await page.close();
page = await open({ width: 1440, height: 900 }, 1, "Fresno");
await page.screenshot({ path: "docs/screenshots/search.png" });
await page.close();

const W = 640; // a little narrower than the panel, so five whole rows fit
page = await open({ width: W, height: 1300 }, 2, "Charles F");
const box = await page.getByRole("combobox").or(page.getByRole("searchbox")).first().boundingBox();
// Start just above the "Find a school" label. The sentence above the search (job 660) is made invisible (same layout)
// for this crop only, so no half-cut line shows at the top of the panel.
await page.addStyleTag({ content: '[data-testid="home-hero-explain"]{visibility:hidden}' });
const label = await page.locator("label").filter({ hasText: /^Find a school$/ }).first().boundingBox();
const top = label ? label.y - 20 : box.y - 64;
await page.screenshot({ path: RAW, clip: { x: 0, y: top, width: W, height: (W * PANEL.h) / PANEL.w } });
await page.close();

page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const uri = (f) => `data:image/png;base64,${fs.readFileSync(f).toString("base64")}`;
await page.setContent(`<style>*{margin:0}img{position:absolute;left:0;top:0}
  .p{position:absolute;left:${PANEL.x}px;top:${PANEL.y}px;width:${PANEL.w}px;height:${PANEL.h}px;border-radius:18px;overflow:hidden}
  .p img{width:100%;height:100%}</style><img src="${uri(CARD)}"><div class="p"><img src="${uri(RAW)}"></div>`);
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
await page.screenshot({ path: CARD });
await browser.close();
console.log("home.png, search.png,", RAW, CARD);
