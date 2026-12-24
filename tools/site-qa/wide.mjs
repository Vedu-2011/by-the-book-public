// Lists elements wider than the 375px viewport (job 079). Usage: node tools/site-qa/wide.mjs <url>
import { chromium } from "playwright";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 375, height: 812 } });
await p.goto(process.argv[2], { waitUntil: "networkidle" });
const r = await p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > 376)
  .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 80)} right=${Math.round(e.getBoundingClientRect().right)} text=${(e.textContent || "").slice(0, 60).replace(/\s+/g, " ")}`).slice(0, 15));
console.log(r.join("\n"));
await b.close();
