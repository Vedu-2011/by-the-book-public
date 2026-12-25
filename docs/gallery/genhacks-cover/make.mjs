// Renders the GenHacks cover card (1500x1000). Run from the repo root: node docs/gallery/genhacks-cover/make.mjs
// Numbers: /api/v1/stats (CA 76 + IL 30 + MN 9 + OK 5 = 120 documents with a clear finding; 1,291 + 388 + 296 + 107 = 2,082 documents).
import { chromium } from "playwright";
import path from "node:path";
const dir = path.dirname(new URL(import.meta.url).pathname);
const out = process.argv[2] ?? "public/devpost-gallery/card-00-genhacks-cover.png";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
await p.goto("file://" + path.join(dir, "cover.html"));
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(400);
const box = await p.evaluate(() => { const r = document.querySelector(".safe").getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
console.log("safe box", JSON.stringify(box));
await p.locator(".card").screenshot({ path: out });
await b.close();
console.log(out);
