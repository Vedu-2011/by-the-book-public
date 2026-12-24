// Quick problem list from a site-qa visits.jsonl (job 079). Usage: node tools/site-qa/summary.mjs <visits.jsonl>
import { readFileSync } from "node:fs";
const rows = readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
let n = 0;
for (const v of rows) {
  const out = [];
  if (v.error) out.push(`ERROR ${v.error}`);
  if ((v.status ?? 0) >= 400 && !v.path.endsWith("no-such-page-site-qa")) out.push(`status ${v.status}`);
  if (v.consoleErrors.length) out.push(`console: ${v.consoleErrors.slice(0, 2).join(" || ")}`);
  if (v.failedRequests.length) out.push(`failed: ${v.failedRequests.slice(0, 2).join(" || ")}`);
  for (const [vp, list] of Object.entries(v.axe ?? {})) for (const a of list) if (a.impact === "serious" || a.impact === "critical") out.push(`axe ${vp} ${a.impact} ${a.id} x${a.nodes} ${a.example}`);
  for (const [vp, c] of Object.entries(v.checks ?? {})) {
    if (c.sideways) out.push(`sideways ${vp}`);
    if (c.overlaps?.length) out.push(`overlap ${vp}: ${c.overlaps.slice(0, 1)}`);
    if (c.clipped?.length) out.push(`clipped ${vp}: ${c.clipped.slice(0, 1)}`);
    if (c.banned?.some((b) => !b.quoted)) out.push(`BANNED ${vp}`);
    if (c.leftover?.length) out.push(`leftover ${vp}: ${c.leftover.slice(0, 2).join(" | ")}`);
    if (vp === "phone" && c.englishOnSpanish?.length) out.push(`ENGLISH: ${c.englishOnSpanish.join(" | ")}`);
  }
  if (out.length) { n += 1; console.log(`${v.lang} ${v.path}\n  ${[...new Set(out)].join("\n  ")}`); }
}
console.log(`${rows.length} visits, ${n} with problems`);
