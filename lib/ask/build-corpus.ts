// Builds the "Ask your handbook" text files from the pipeline's saved handbook text (DATA_DIR, local only).
// Run: DATA_DIR=... npx tsx lib/ask/build-corpus.ts
// Output: DATA_DIR/ask-full/<state>/<docId>.json.gz (local only, never in git; build-slim.ts makes the shipped copy)
// = { docId, pages: [{ page, text }] } for every readable handbook that a
// published school result lists. Lines with an email address or a phone number are left out (no contact details on
// the site). No network, no AI.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { CONTACT_LINE, tidyPageText } from "./text";

const DATA_DIR = process.env.DATA_DIR;
if (!DATA_DIR) throw new Error("DATA_DIR is required (the pipeline's local data folder).");

const STATES = [
  { st: "ca", results: "public-data/live/results", text: path.join(DATA_DIR, "text") },
  { st: "il", results: "public-data/live/states/il/results", text: path.join(DATA_DIR, "states/il/text") },
  { st: "mn", results: "public-data/live/states/mn/results", text: path.join(DATA_DIR, "states/mn/text") },
  { st: "ok", results: "public-data/live/states/ok/results", text: path.join(DATA_DIR, "states/ok/text") },
] as const;

let total = 0;
for (const { st, results, text } of STATES) {
  const ids = new Set<string>();
  for (const file of readdirSync(results).filter((f) => f.endsWith(".json"))) {
    const result = JSON.parse(readFileSync(path.join(results, file), "utf8")) as { docs?: { id: string; textStatus?: string }[] };
    for (const doc of result.docs ?? []) if (doc.textStatus === "ok") ids.add(doc.id);
  }
  const out = path.join(DATA_DIR, "ask-full", st);
  mkdirSync(out, { recursive: true });
  let written = 0, missing = 0, bytes = 0;
  for (const id of [...ids].sort()) {
    const src = path.join(text, `${id}.jsonl`);
    if (!existsSync(src)) { missing += 1; continue; }
    const pages = readFileSync(src, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as { page: number; text: string })
      .map(({ page, text: raw }) => ({ page, text: tidyPageText(raw.split(/\r?\n/).filter((l) => !CONTACT_LINE.test(l)).join("\n")) }))
      .filter((p) => p.text.length > 0);
    const gz = gzipSync(JSON.stringify({ docId: id, pages }), { level: 9 });
    writeFileSync(path.join(out, `${id}.json.gz`), gz);
    written += 1; bytes += gz.length;
  }
  total += bytes;
  console.log(`${st}: ${written} handbooks, ${missing} missing text, ${(bytes / 2 ** 20).toFixed(1)} MB`);
}
console.log(`total ${(total / 2 ** 20).toFixed(1)} MB`);
