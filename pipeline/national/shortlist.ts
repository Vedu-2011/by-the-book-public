import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { dataDir } from "../lib/paths";

type Page = { page: number; text: string };
type Document = { url: string; title: string; pages: Page[]; sha256: string; fetchedAt: string; kind: string; truncated: boolean };
type Result = { leaid: string; status: string; documents?: Document[] };
export type NationalCandidate = { leaid: string; document: number; page: number; key: string; text: string; chars: number };

const RECESS = /\brecess(?:es)?\b/gi;
const CONSEQUENCE = /\b(?:detention|punish\w*|disciplin\w*|consequence\w*|withhold\w*|den(?:y|ied|ying)|los\w*|restrict\w*|shorten\w*|misbehav\w*|misconduct|infract\w*|behavior\w*|behaviour\w*|conduct|privilege|earn\w*|rule\w*)\b/gi;
const MAX_GAP = 240;
const CONTEXT = 220;
const MAX_PASSAGE = 1_800;

/** Deterministic, text-only first pass. The reader gets source-exact context around each matched pair. */
export function shortlistText(leaid: string, document: number, page: number, text: string): NationalCandidate[] {
  const recess = [...text.matchAll(RECESS)].map((match) => ({ start: match.index!, end: match.index! + match[0].length }));
  const consequence = [...text.matchAll(CONSEQUENCE)].map((match) => ({ start: match.index!, end: match.index! + match[0].length }));
  const windows: Array<{ start: number; end: number }> = [];
  for (const a of recess) for (const b of consequence) {
    if (Math.abs(a.start - b.start) > MAX_GAP) continue;
    let start = Math.max(0, Math.min(a.start, b.start) - CONTEXT);
    let end = Math.min(text.length, Math.max(a.end, b.end) + CONTEXT);
    if (end - start > MAX_PASSAGE) {
      const middle = Math.floor((a.start + b.start) / 2);
      start = Math.max(0, middle - Math.floor(MAX_PASSAGE / 2));
      end = Math.min(text.length, start + MAX_PASSAGE);
      start = Math.max(0, end - MAX_PASSAGE);
    }
    const prior = windows.find((window) => start <= window.end && end >= window.start);
    if (prior) { prior.start = Math.min(prior.start, start); prior.end = Math.max(prior.end, end); }
    else windows.push({ start, end });
  }
  return windows.sort((a, b) => a.start - b.start).map(({ start, end }, index) => ({
    leaid, document, page,
    key: `${leaid}:${document}:${page}:${index + 1}:${createHash("sha256").update(text.slice(start, end).trim()).digest("hex")}`,
    text: text.slice(start, end).trim(), chars: end - start,
  })).filter((candidate) => candidate.text.length > 0);
}

export function nationalShortlist(root = path.join(dataDir(), "national")): NationalCandidate[] {
  const dir = path.join(root, "results");
  const rows: NationalCandidate[] = [];
  for (const name of fs.readdirSync(dir).filter((file) => file.endsWith(".json")).sort()) {
    const result = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as Result;
    if (result.status !== "read") continue;
    (result.documents ?? []).forEach((doc, document) => doc.pages.forEach((page) => {
      rows.push(...shortlistText(result.leaid, document, page.page, page.text));
    }));
  }
  return rows;
}

if (process.argv[1]?.endsWith("shortlist.ts")) {
  const root = path.join(dataDir(), "national");
  const candidates = nationalShortlist(root);
  const inputTokens = candidates.reduce((sum, row) => sum + Math.ceil(row.text.length / 3) + 400, 0);
  const estimate = 2 * inputTokens * 0.1 / 1_000_000 + 2 * candidates.length * 1_500 * 0.5 / 1_000_000;
  const destination = path.join(root, "recess-shortlist.jsonl");
  fs.writeFileSync(destination, candidates.map((row) => JSON.stringify(row)).join("\n") + (candidates.length ? "\n" : ""));
  process.stdout.write(`${JSON.stringify({ candidates: candidates.length, districts: new Set(candidates.map((row) => row.leaid)).size, passageChars: candidates.reduce((sum, row) => sum + row.text.length, 0), estimatedUsdWithMaxRetryReservation: Number(estimate.toFixed(6)), output: destination }, null, 2)}\n`);
}
