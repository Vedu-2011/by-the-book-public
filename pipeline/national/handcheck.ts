import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../lib/paths";

export const NATIONAL_HANDCHECK_SEED = "by-the-book-national-recess-handcheck-2026-11-29-v1";
type Sample = { leaid: string; stratum: string; reserve: boolean };
type Candidate = { key: string; leaid: string };
type Reading = { key: string; leaid: string; verdict: "yes" | "no" | "unclear" };
type SourceDocument = { title: string; url: string; pages: Array<{ page: number; text: string }> };
type Crawl = { leaid: string; status: string; documents?: SourceDocument[] };
export type HandcheckRow = { leaid: string; stratum: string; expected: "yes" | "no"; sources: Array<{ title: string; url: string; pages: number[] }> };

function score(seed: string, id: string): string { return createHash("sha256").update(`${seed}:${id}`).digest("hex"); }

export function selectHandcheck(sample: Sample[], crawl: Crawl[], candidates: Candidate[], readings: Reading[], count = 30, seed = NATIONAL_HANDCHECK_SEED): HandcheckRow[] {
  const candidateKeys = new Map<string, string[]>();
  for (const row of candidates) candidateKeys.set(row.leaid, [...(candidateKeys.get(row.leaid) ?? []), row.key]);
  const readingByKey = new Map<string, Reading>();
  for (const row of readings) if (!readingByKey.has(row.key)) readingByKey.set(row.key, row);
  const crawlByLeaid = new Map(crawl.map((row) => [row.leaid, row]));
  const groups: Record<"yes" | "no", HandcheckRow[]> = { yes: [], no: [] };
  for (const district of sample.filter((row) => !row.reserve)) {
    const result = crawlByLeaid.get(district.leaid);
    if (result?.status !== "read") continue;
    const keys = candidateKeys.get(district.leaid) ?? [];
    if (keys.length === 0) continue;
    const answers = keys.map((key) => readingByKey.get(key)).filter((row) => row?.leaid === district.leaid);
    if (answers.length !== keys.length || answers.some((row) => row?.verdict === "unclear")) continue;
    const verdict: "yes" | "no" | null = answers.some((row) => row?.verdict === "yes") ? "yes"
      : answers.every((row) => row?.verdict === "no") ? "no" : null;
    if (!verdict) continue;
    groups[verdict].push({
      leaid: district.leaid, stratum: district.stratum, expected: verdict,
      sources: (result.documents ?? []).map((doc) => ({
        title: doc.title, url: doc.url,
        pages: doc.pages.filter((page) => /\brecess(?:es)?\b/i.test(page.text)).map((page) => page.page),
      })),
    });
  }
  return (["yes", "no"] as const).flatMap((expected) => groups[expected]
    .sort((a, b) => score(seed, a.leaid).localeCompare(score(seed, b.leaid)) || a.leaid.localeCompare(b.leaid))
    .slice(0, count));
}

function main(): void {
  const root = path.join(dataDir(), "national");
  const sample = fs.readFileSync(path.join(root, "sample.jsonl"), "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as Sample);
  const crawl = fs.readdirSync(path.join(root, "results")).filter((name) => name.endsWith(".json")).map((name) => JSON.parse(fs.readFileSync(path.join(root, "results", name), "utf8")) as Crawl);
  const candidates = fs.readFileSync(path.join(root, "recess-shortlist.jsonl"), "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as Candidate);
  const readings = fs.readFileSync(path.join(root, "recess-readings.jsonl"), "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as Reading);
  const rows = selectHandcheck(sample, crawl, candidates, readings);
  const output = path.join(root, "handcheck-seed.jsonl");
  fs.writeFileSync(output, rows.map((row) => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : ""));
  process.stdout.write(`${JSON.stringify({ seed: NATIONAL_HANDCHECK_SEED, yes: rows.filter((row) => row.expected === "yes").length, no: rows.filter((row) => row.expected === "no").length, output }, null, 2)}\n`);
}

if (process.argv[1]?.endsWith("handcheck.ts")) {
  try { main(); }
  catch (error) { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; }
}
