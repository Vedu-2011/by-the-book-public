// Lists English blocks (lang="en", not quotes/links/names) on Spanish pages (job 079).
// Usage: node tools/site-qa/es-english.mjs <base> /es/path ...
import { chromium } from "playwright";
const [base, ...paths] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
for (const path of paths) {
  await p.goto(base + path, { waitUntil: "networkidle" });
  const blocks = await p.evaluate(() => [...document.querySelectorAll('[lang^="en"]')]
    .filter((e) => e !== document.documentElement && !e.parentElement?.closest('[lang^="en"]'))
    .filter((e) => !e.closest("blockquote, q, a, code, [data-quote]"))
    .map((e) => (e.innerText || "").replace(/\s+/g, " ").trim())
    .filter((t) => t.split(" ").length >= 6));
  console.log(`${path}: ${blocks.length}`);
  for (const t of blocks.slice(0, 8)) console.log("   ", t.slice(0, 160));
}
await b.close();
