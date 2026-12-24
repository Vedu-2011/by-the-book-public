// One-off (job btbx1 091): cards 02, 13, 03, 05, 07 and 14 each moved one place later when the result card came in at 3.
// Their HTML sources are only on the MacBook, so this repaints just the "n / 15" footer with the same font.
// make-renumbered.mjs has the new order, so a full re-render there gives the same numbers. Not safe to run twice.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
const dir = path.dirname(new URL(import.meta.url).pathname);
const font = fs.readFileSync(path.join(dir, "../../../app/_og/fonts/archivo-latin-600-normal.woff")).toString("base64");
// where: "top" = right-aligned in the header, "bottom" = after the name at the lower left
const CARDS = [["02", 4, "top"], ["13", 5, "bottom"], ["03", 6, "bottom"], ["05", 7, "top"], ["07", 8, "top"], ["14", 9, "top"]];
const browser = await chromium.launch();
for (const [id, pos, where] of CARDS) {
  const file = `public/devpost-gallery/genhacks/card-${id}.png`;
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  const spot = where === "top" ? "left:1368px;top:54px;width:66px" : "left:240px;top:929px;width:66px";
  await page.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff;base64,${font})}*{margin:0}
    .p{position:absolute;${spot};height:34px;background:#faf8f3;font:22px/34px A;color:#55514a;white-space:nowrap}
    .p span{position:absolute;${where === "top" ? "right:4px" : "left:5px"}}</style>
    <img src="data:image/png;base64,${fs.readFileSync(file).toString("base64")}" style="position:absolute;left:0;top:0">
    <div class="p"><span>${pos} / 15</span></div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file });
  await page.close();
  console.log(pos, file);
}
await browser.close();
