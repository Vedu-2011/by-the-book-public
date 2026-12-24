// Job btbx1 640: card 01 showed a shortened § 49056 that read like the law's own words. The card's HTML source is only
// on the MacBook, so this repaints just the law text, taken word for word from engine/laws/edc-49056.md, (a)(4)(A).
// Same image size. Safe to run again. If card 01 is ever re-rendered from its HTML, run this after it (or fix the HTML).
// Run from the repo root: node docs/gallery/genhacks-cover/repaint-card-01-law.mjs
import { chromium } from "playwright";
import fs from "node:fs";
const law = fs.readFileSync("engine/laws/edc-49056.md", "utf8").match(/^\(4\) \(A\) (A public elementary school pupil .+)$/m)?.[1];
if (!law) throw new Error("§ 49056(a)(4)(A) not found in the saved law text");
const font = fs.readFileSync("app/_og/fonts/literata-latin-400-normal.woff").toString("base64");
const browser = await chromium.launch();
for (const file of ["public/devpost-gallery/card-01.png", "public/devpost-gallery/genhacks/card-01.png"]) {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  await page.setContent(`<style>@font-face{font-family:L;src:url(data:font/woff;base64,${font})}*{margin:0}
    #p{position:absolute;left:830px;top:536px;width:590px;height:262px}
    #t{position:absolute;left:18px;top:4px;width:548px;font:29px/36px L;color:#1c1a17}</style>
    <img id="i" src="data:image/png;base64,${fs.readFileSync(file).toString("base64")}" style="position:absolute;left:0;top:0">
    <div id="p"><div id="t"></div></div>`);
  const fits = await page.evaluate(async (text) => {
    await document.fonts.ready;
    const img = document.getElementById("i");
    await img.decode();
    if (img.naturalWidth !== 1500 || img.naturalHeight !== 1000) return false;
    const c = Object.assign(document.createElement("canvas"), { width: 1500, height: 1000 }).getContext("2d");
    c.drawImage(img, 0, 0);
    document.getElementById("p").style.background = `rgb(${[...c.getImageData(1415, 540, 1, 1).data].slice(0, 3)})`;
    const t = document.getElementById("t");
    t.textContent = `“${text}”`;
    await document.fonts.load("29px L");
    return t.offsetTop + t.offsetHeight <= 262;
  }, law);
  if (!fits) throw new Error(`${file}: wrong image size, or the law text does not fit`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: file });
  await page.close();
  console.log(file);
}
await browser.close();
