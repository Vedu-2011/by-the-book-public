// Renders the GenHacks-only card about the hidden-test bar (job btbx1 671) at 1500x1000.
// Every number comes from public-data/live/states/{ok,mn}/bench.json. Run from the repo root: node docs/gallery/genhacks-cover/make-bar.mjs
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
const dir = path.dirname(new URL(import.meta.url).pathname);
const OUT = "public/devpost-gallery/genhacks/card-16-bar.png";
const POS = 4; // place in the upload order (takes card-02's place)
const MIN = 10;
function state(id) {
  const file = JSON.parse(fs.readFileSync(`public-data/live/states/${id}/bench.json`, "utf8"));
  const { opus, sonnet } = file.scores;
  const both = Number(/(\d+) clear calls on the hidden set that both AI keys decided/.exec(file.gate.reason)?.[1]);
  const bar = Number(/≥ (\d+) clear calls/.exec(file.gate.rule)?.[1]);
  if (!Number.isInteger(both) || bar !== MIN) throw new Error(`${id}: the gate text changed; check the card`);
  return { a: opus.frozen.clear, b: sonnet.frozen.clear, both, passed: file.gate.passed, n: file.split.frozen };
}
const ok = state("ok");
const mn = state("mn");
const allRight = (s) => s.a.truePositive === s.a.predicted && s.b.truePositive === s.b.predicted;
if (ok.passed || !mn.passed || !allRight(ok) || !allRight(mn) || mn.both !== MIN)
  throw new Error("the data no longer says what this card says; rewrite the card first");
const squares = (n) => Array.from({ length: MIN }, (_, i) => (i < n ? "<b></b>" : '<b class="no"></b>')).join("");
const fill = {
  pos: POS, min: MIN,
  okR: ok.a.truePositive, okP: ok.a.predicted, okR2: ok.b.truePositive, okP2: ok.b.predicted, okBoth: ok.both, okN: ok.n, okSq: squares(ok.both),
  mnR: mn.a.truePositive, mnP: mn.a.predicted, mnR2: mn.b.truePositive, mnP2: mn.b.predicted, mnBoth: mn.both, mnN: mn.n, mnSq: squares(mn.both),
};
const html = fs.readFileSync(path.join(dir, "bar.html"), "utf8").replace(/\{\{(\w+)\}\}/g, (_, k) => {
  if (fill[k] === undefined) throw new Error(`no value for ${k}`);
  return String(fill[k]);
});
const tmp = path.join(dir, "_bar.tmp.html"); // next to the source so the font paths work
fs.writeFileSync(tmp, html);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  await page.goto("file://" + tmp);
  await page.evaluate(() => document.fonts.ready);
  const box = await page.evaluate(() => {
    // Measure every piece of text and every square, not just the wrapper: a long line can stick out of it.
    const rects = [...document.querySelectorAll(".sq b")].map((e) => e.getBoundingClientRect());
    const walk = document.createTreeWalker(document.querySelector(".safe"), NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      if (!walk.currentNode.data.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      rects.push(...range.getClientRects());
    }
    return {
      l: Math.min(...rects.map((r) => r.left)), t: Math.min(...rects.map((r) => r.top)),
      r: Math.max(...rects.map((r) => r.right)), b: Math.max(...rects.map((r) => r.bottom)),
    };
  });
  const safe = box.l >= 187.5 && box.r <= 1312.5 && box.t >= 125 && box.b <= 875;
  console.log(OUT, JSON.stringify(box), safe ? "inside the middle 75%" : "OUTSIDE the middle 75%");
  if (!safe) process.exitCode = 1;
  await page.screenshot({ path: OUT });
} finally {
  await browser.close();
  fs.unlinkSync(tmp);
}
