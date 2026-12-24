// Renders the result card (By the Book next to plain AI, job btbx1 091) at 1500x1000 (Devpost) and 1280x720.
// Every number comes from public-data/live/whole-v2.json. Run from the repo root: node docs/gallery/genhacks-cover/make-result.mjs
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
const dir = path.dirname(new URL(import.meta.url).pathname);
const POS = 3; // place in the upload order
const file = JSON.parse(fs.readFileSync("public-data/live/whole-v2.json", "utf8"));
const { byTheBook: b, plainAi: p } = file.keys.find((k) => k.key === "agreed");
if (p.recall.right <= b.recall.right || b.precision.right / b.precision.of <= p.precision.right / p.precision.of)
  throw new Error("the data no longer says what this card says; rewrite the card first");
const squares = ({ right, of }) => Array.from({ length: of }, (_, i) => (i < right ? "<b></b>" : '<b class="no"></b>')).join("");
const fill = {
  total: file.handbooks.total, pos: POS, bR: b.precision.right, bO: b.precision.of, pR: p.precision.right, pO: p.precision.of,
  bAll: file.quotesOnPage.byTheBook.of, pAll: file.quotesOnPage.plainAi.of, // one quote per flag = all flags made
  known: file.handbooks.known, clean: file.handbooks.clean,
  bC: b.recall.right, pC: p.recall.right, of: b.recall.of,
  bFlags: squares(b.precision), pFlags: squares(p.precision), bFound: squares(b.recall), pFound: squares(p.recall),
};
const html = fs.readFileSync(path.join(dir, "result.html"), "utf8").replace(/\{\{(\w+)\}\}/g, (_, k) => {
  if (fill[k] === undefined) throw new Error(`no value for ${k}`);
  return String(fill[k]);
});
const tmp = path.join(dir, "_result.tmp.html"); // next to the source so the font paths work
fs.writeFileSync(tmp, html);
const browser = await chromium.launch();
try {
  for (const [w, h, out] of [
    [1500, 1000, "public/devpost-gallery/genhacks/card-15-result.png"],
    [1280, 720, "public/devpost-gallery/result-1280x720.png"],
  ]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto("file://" + tmp);
    if (w === 1280) await page.evaluate(() => document.body.classList.add("wide"));
    await page.evaluate(() => document.fonts.ready);
    const box = await page.evaluate(() => {
      const r = document.querySelector(".safe").getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    });
    const safe = box.l >= w * 0.125 && box.r <= w * 0.875 + 0.5 && box.t >= h * 0.125 && box.b <= h * 0.875;
    console.log(out, JSON.stringify(box), safe ? "inside the middle 75%" : "OUTSIDE the middle 75%");
    if (!safe) process.exitCode = 1;
    await page.screenshot({ path: out });
    await page.close();
  }
} finally {
  await browser.close();
  fs.unlinkSync(tmp);
}
