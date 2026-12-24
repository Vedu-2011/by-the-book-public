// GenHacks gallery: re-renders the older cards (not 8, retired in job btbx1 091) from GenHacks/_video/gallery-v2/_N.html with footers "pos / 15" in the
// GenHacks upload order (cover = 1). Writes public/devpost-gallery/genhacks/card-NN.png. Temp html files are removed.
// Card 04's picture was re-shot from the redesigned site (reshoot-card-04.mjs, job btbx1 600). _4.html still has the old
// picture, so run reshoot-card-04.mjs again after this script.
// Run from the repo root: node docs/gallery/genhacks-cover/make-renumbered.mjs
// Then run repaint-card-01-law.mjs: _1.html still has the shortened § 49056 text (job btbx1 640).
import { chromium } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const SRC = path.join(os.homedir(), "Hackathons/GenHacks/_video/gallery-v2");
// Positions 2..15 (the cover is 1). null = card-15-result.png, position 3, made by make-result.mjs.
const ORDER = [1, null, 2, 13, 3, 5, 7, 14, 4, 6, 9, 10, 11, 12];
const b = await chromium.launch();
for (const [i, n] of ORDER.entries()) {
  const pos = i + 2;
  if (n === null) continue;
  const html = fs.readFileSync(`${SRC}/_${n}.html`, "utf8");
  const from = `<i>${n} / 14</i>`;
  if (!html.includes(from)) throw new Error(`footer not found in _${n}.html`);
  const tmp = `${SRC}/_gh083_${n}.html`;
  fs.writeFileSync(tmp, html.replace(from, `<i>${pos} / 15</i>`));
  const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  await p.goto("file://" + tmp);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(700);
  const out = `public/devpost-gallery/genhacks/card-${String(n).padStart(2, "0")}.png`;
  await p.screenshot({ path: out });
  await p.close();
  fs.unlinkSync(tmp);
  console.log(pos, out);
}
await b.close();
