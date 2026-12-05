import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DocSchema, PassageSchema } from "@/lib/schema";
import { loadCard } from "@/engine/card-files";
import { passageIdFor, type BenchPrediction } from "@/engine/bench";
import { shortlist } from "@/engine/retrieve";
import { CT_DIR } from "./paths";

const ROOT = process.cwd();
const CARD_ID = "ct-recess";
const SEED = 190731;
const PERSONAL_CONTACT = /[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?\d[\d ().-]{7,}\d)/;

export type CtCensusCandidate = {
  passageId: string;
  docId: string;
  page: number;
  prediction: BenchPrediction["prediction"];
  text: string;
  handbookLink: string;
};

export type CtBlindRow = { id: string; state: "CT"; text: string; page: number; handbookLink: string };

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const random = seededRandom(seed);
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Keep every clear passage and add three non-clear passages per clear passage, excluding clear pages. */
export function buildCtBlindRows(candidates: readonly CtCensusCandidate[], seed = SEED): CtBlindRow[] {
  const safe = new Map<string, CtCensusCandidate>();
  for (const candidate of candidates) {
    if (PERSONAL_CONTACT.test(candidate.text)) continue;
    safe.set(candidate.passageId, candidate);
  }
  const unique = [...safe.values()];
  const clear = unique.filter((candidate) => candidate.prediction === "clear").sort((a, b) => a.passageId.localeCompare(b.passageId));
  if (!clear.length) throw new Error("CT blind census requires at least one clear passage.");
  const clearPages = new Set(clear.map((candidate) => `${candidate.docId}:${candidate.page}`));
  const other = unique
    .filter((candidate) => candidate.prediction !== "clear" && !clearPages.has(`${candidate.docId}:${candidate.page}`))
    .sort((a, b) => a.passageId.localeCompare(b.passageId));
  const sample = shuffle([...clear, ...shuffle(other, seed).slice(0, clear.length * 3)], seed ^ 0x5f3759df);
  return sample.map((candidate) => ({
    id: createHash("sha256").update(`${seed}\0${candidate.passageId}`).digest("hex").slice(0, 12),
    state: "CT",
    text: candidate.text,
    page: candidate.page,
    handbookLink: candidate.handbookLink,
  }));
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csv(rows: CtBlindRow[]): string {
  const lines = [["id", "state", "passage text", "page", "handbook link"], ...rows.map((row) => [row.id, row.state, row.text, row.page, row.handbookLink])];
  return `${lines.map((line) => line.map(csvCell).join(",")).join("\n")}\n`;
}

async function readJsonl<T>(path: string): Promise<T[]> {
  const source = await readFile(path, "utf8");
  return source.split(/\r?\n/).filter(Boolean).map((line, index) => {
    try { return JSON.parse(line) as T; }
    catch { throw new Error(`Invalid JSON on line ${index + 1} of ${path}.`); }
  });
}

async function candidatesFromSavedRun(): Promise<CtCensusCandidate[]> {
  const docs = new Map((await readJsonl<unknown>(join(CT_DIR, "documents.jsonl"))).map((raw) => {
    const doc = DocSchema.parse(raw);
    return [doc.id, doc] as const;
  }));
  const predictions = await readJsonl<BenchPrediction>(join(CT_DIR, "bench-predictions.jsonl"));
  const card = await loadCard(CARD_ID);
  const rows: CtCensusCandidate[] = [];
  const seen = new Set<string>();
  for (const prediction of predictions.filter((row) => row.ruleId === CARD_ID)) {
    if (seen.has(prediction.passageId)) continue;
    seen.add(prediction.passageId);
    const doc = docs.get(prediction.docId);
    if (!doc) throw new Error(`Prediction references missing CT document ${prediction.docId}.`);
    const pagesPath = join(CT_DIR, "text", `${doc.id}.jsonl`);
    const pages = (await readJsonl<unknown>(pagesPath)).map((raw, index) => {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`Invalid page ${index + 1} for CT document ${doc.id}.`);
      return PassageSchema.parse({ docId: doc.id, ...raw });
    });
    const page = pages.find((entry) => entry.page === prediction.page);
    if (!page) throw new Error(`Prediction references missing CT page ${doc.id}:${prediction.page}.`);
    const passage = shortlist(page, card).find((entry) => passageIdFor(entry, CARD_ID) === prediction.passageId);
    if (!passage) throw new Error(`Could not reconstruct CT passage ${prediction.passageId}.`);
    rows.push({ passageId: prediction.passageId, docId: doc.id, page: prediction.page, prediction: prediction.prediction, text: passage.text, handbookLink: doc.url });
  }
  return rows;
}

async function build(): Promise<void> {
  const candidates = await candidatesFromSavedRun();
  const rows = buildCtBlindRows(candidates);
  const clearCount = candidates.filter((row) => row.prediction === "clear" && !PERSONAL_CONTACT.test(row.text)).length;
  const otherCount = rows.length - clearCount;
  const cardCommit = execFileSync("git", ["log", "-1", "--format=%H", "--", "engine/cards/drafts/ct-recess.json"], { cwd: ROOT, encoding: "utf8" }).trim();
  const dir = join(ROOT, "bench/census/ct");
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "to-label.csv"), csv(rows));
  await writeFile(join(dir, "README.md"), [
    "# Connecticut blind census input",
    "",
    `Input: \`to-label.csv\`. It has ${clearCount} unique clear passage${clearCount === 1 ? "" : "s"} plus ${otherCount} other passage${otherCount === 1 ? "" : "s"}. It contains no engine labels or answer hints. Do not label this file in this job.`,
    "",
    `The row order and blind IDs use fixed seed \`${SEED}\`. Rows are deduplicated by passage ID; sampled other passages do not reuse a handbook page represented by a clear passage. Passages come from saved extracted handbook text, and links point to source handbooks. Contact-detail passages are excluded.`,
    "",
    `Frozen draft card commit: \`${cardCommit}\` (\`engine/cards/drafts/ct-recess.json\`).`,
    "",
  ].join("\n"));
  process.stdout.write(`${rows.length} blind rows written (${clearCount} clear passages plus ${otherCount} other passages).\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  build().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
