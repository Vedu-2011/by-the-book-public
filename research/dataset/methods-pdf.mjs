// Makes public-data/research/methods.pdf from docs/METHODS.md, so the PDF and the page can't say different things:
//   node research/dataset/methods-pdf.mjs && npx tsx --conditions=react-server research/dataset/build.ts
// (the second command puts the new size and SHA-256 in MANIFEST.json and SHA256SUMS.txt)
// Only the markdown METHODS.md uses is handled: headings, paragraphs, lists, tables, bold, italics and code.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const OUT = "public-data/research/methods.pdf";
const source = readFileSync("docs/METHODS.md", "utf8");
const front = /^---\n([\s\S]*?)\n---\n/.exec(source);
if (!front) throw new Error("docs/METHODS.md has no title block");
const meta = Object.fromEntries([...front[1].matchAll(/^(\w+): "(.*)"$/gm)].map((m) => [m[1], m[2]]));

const escape = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Bold, italics and code; code is set aside first so nothing inside it is changed. */
function inline(text) {
  const codes = [];
  return escape(text)
    .replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, "$1<em>$2</em>")
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
}
const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));

function block(text) {
  const lines = text.split("\n");
  const heading = /^(#{2,4}) (.*)$/.exec(text);
  if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
  if (lines[0].startsWith("|")) {
    const [head, , ...rows] = lines;
    return `<table><thead><tr>${cells(head).map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }
  if (/^- /.test(lines[0])) return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^- /, ""))}</li>`).join("")}</ul>`;
  if (/^\d+\. /.test(lines[0])) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ""))}</li>`).join("")}</ol>`;
  return `<p>${inline(lines.join(" "))}</p>`;
}

const body = source.slice(front[0].length).trim().split(/\n{2,}/).map(block).join("\n");
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>By the Book methods</title><style>
body { font: 10.5pt/1.45 Georgia, serif; color: #111; }
h1 { font-size: 20pt; line-height: 1.2; margin: 0 0 6pt; } h2 { font-size: 14pt; margin: 16pt 0 6pt; break-after: avoid; }
.by { margin: 0 0 2pt; } p, ul, ol { margin: 0 0 8pt; } li { margin-bottom: 4pt; } code { font: 9pt Menlo, monospace; overflow-wrap: anywhere; }
table { border-collapse: collapse; width: 100%; margin: 0 0 10pt; font-size: 9.5pt; } tr { break-inside: avoid; }
th, td { text-align: left; vertical-align: top; padding: 3pt 8pt 3pt 0; } thead { border-bottom: 1pt solid #111; }
</style></head><body><h1>${inline(meta.title)}</h1><p class="by">${inline(meta.subtitle)}</p><p class="by">${inline(meta.author)}</p>
${body}</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.setContent(html);
  await page.pdf({ path: OUT, format: "Letter", margin: { top: "0.9in", bottom: "0.9in", left: "0.9in", right: "0.9in" } });
} finally {
  await browser.close();
}
console.log(`wrote ${OUT}`);
