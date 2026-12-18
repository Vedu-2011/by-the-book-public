// Builds the slim "Ask your handbook" text that ships with the site: lib/ask/slim/<state>/<docId>.json.br.
// Source: the full saved text in DATA_DIR/ask-full/<state>/<docId>.json.gz (local only, made by build-corpus.ts; too
// big for git). Keeps every sentence that names a topic (topics.ts) plus the sentence before and after it, word for word.
// Parts left out are marked by an empty line, so a quote can never be joined across them (validate.ts, retrieve.ts).
// Run: DATA_DIR=... npx tsx lib/ask/build-slim.ts   — no network, no AI.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { brotliCompressSync, constants, gunzipSync } from "node:zlib";
import { ASK_STATES } from "./corpus";
import { splitUnits } from "./retrieve";
import { onTopic, topicStems } from "./topics";

const DATA_DIR = process.env.DATA_DIR;
if (!DATA_DIR) throw new Error("DATA_DIR is required (the pipeline's local data folder).");
const SRC = path.join(DATA_DIR, "ask-full");
const OUT = "lib/ask/slim";
/** Sentences kept on each side of an on-topic sentence. */
const CONTEXT = 1;

const cards = readdirSync("engine/cards").filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join("engine/cards", f), "utf8")) as { find: { must: string[]; near: string[]; mustAny?: string[] } });
const stems = topicStems(cards);

export function slimPage(text: string): string {
  const units = splitUnits(text);
  const keep = new Set<number>();
  units.forEach((u, i) => {
    if (!onTopic(u, stems)) return;
    for (let j = Math.max(0, i - CONTEXT); j <= Math.min(units.length - 1, i + CONTEXT); j += 1) keep.add(j);
  });
  const runs: string[] = [];
  let run: string[] = [];
  units.forEach((u, i) => {
    if (keep.has(i)) run.push(u);
    else if (run.length) { runs.push(run.join("\n")); run = []; }
  });
  if (run.length) runs.push(run.join("\n"));
  return runs.join("\n\n");
}

let total = 0, biggest = 0, files = 0;
for (const st of ASK_STATES) {
  const out = path.join(OUT, st);
  mkdirSync(out, { recursive: true });
  let bytes = 0, written = 0;
  for (const f of readdirSync(path.join(SRC, st)).filter((n) => n.endsWith(".json.gz")).sort()) {
    const doc = JSON.parse(gunzipSync(readFileSync(path.join(SRC, st, f))).toString("utf8")) as { docId: string; pages: { page: number; text: string }[] };
    const pages = doc.pages.map((p) => ({ page: p.page, text: slimPage(p.text) })).filter((p) => p.text.length > 0);
    const br = brotliCompressSync(JSON.stringify({ docId: doc.docId, pages }), { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 24 } });
    const file = path.join(out, `${doc.docId}.json.br`);
    writeFileSync(file, br);
    bytes += br.length; written += 1; files += 1;
    biggest = Math.max(biggest, statSync(file).size);
  }
  total += bytes;
  console.log(`${st}: ${written} handbooks, ${(bytes / 2 ** 20).toFixed(1)} MB`);
}
console.log(`total ${(total / 2 ** 20).toFixed(1)} MB in ${files} files; biggest file ${(biggest / 2 ** 10).toFixed(0)} KB`);
