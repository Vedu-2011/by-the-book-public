import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../lib/paths";
import { estimate, type Outcome, type ResultStatus } from "./estimate";
import { NATIONAL_SAMPLE_SEED } from "./seed";

type District = { leaid: string; stratum: string; weight: number; reserve: boolean };
type Crawl = { leaid: string; status: ResultStatus; documents?: Array<{ url: string; sha256?: string }> };
type Candidate = { leaid: string; key: string };
type Reading = { key: string; leaid: string; verdict: "yes" | "no" | "unclear" };
type Summary = { percent: number | null; lower95: number | null; upper95: number | null; labeled: number; readable: number; unlabeled: number; screenMiss: number; readerUnclear: number; readableWeight: number; knownYesWeight: number; allReadableNoPercent: number | null; allReadableYesPercent: number | null; allReadableLower95: number | null; allReadableUpper95: number | null; noHandbookFound: number; blocked: number; unreadable: number; weightedRead: number; weightedPopulation: number };
type NationalOutcome = Outcome & { screenHit: boolean };

function jsonl<T>(file: string): T[] {
  return fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T);
}

export function nationalOutcomes(sample: District[], crawl: Crawl[], candidates: Candidate[], readings: Reading[]): NationalOutcome[] {
  const crawlById = new Map(crawl.map((row) => [row.leaid, row.status]));
  const keysById = new Map<string, string[]>();
  for (const candidate of candidates) keysById.set(candidate.leaid, [...(keysById.get(candidate.leaid) ?? []), candidate.key]);
  const readByKey = new Map(readings.map((row) => [row.key, row]));
  const outcomes: NationalOutcome[] = [];
  for (const row of sample.filter((item) => !item.reserve)) {
    const status = crawlById.get(row.leaid);
    if (!status) continue;
    if (status !== "read") { outcomes.push({ ...row, status, screenHit: false }); continue; }
    const keys = keysById.get(row.leaid) ?? [];
    const answers = keys.map((key) => readByKey.get(key));
    const verdicts = answers.map((answer) => answer?.leaid === row.leaid ? answer.verdict : undefined);
    const yes = keys.length === 0 ? undefined : verdicts.includes("yes") ? true
      : verdicts.length === keys.length && verdicts.every((verdict) => verdict === "no") ? false : undefined;
    outcomes.push({ ...row, status, screenHit: keys.length > 0, ...(yes === undefined ? {} : { yes }) });
  }
  return outcomes;
}

export function assertCompleteCrawl(sample: District[], crawl: Crawl[]): void {
  const selected = new Set(sample.filter((row) => !row.reserve).map((row) => row.leaid));
  const found = new Set<string>();
  for (const row of crawl) {
    if (!selected.has(row.leaid)) continue;
    if (found.has(row.leaid)) throw new Error(`Duplicate national crawl result ${row.leaid}`);
    found.add(row.leaid);
  }
  const missing = [...selected].filter((leaid) => !found.has(leaid));
  if (missing.length) throw new Error(`${missing.length} selected districts have no crawl result; refusing to publish a partial national report.`);
}

export function assertCompleteReadings(candidates: Candidate[], readings: Reading[]): void {
  const keys = candidates.map((row) => row.key);
  if (new Set(keys).size !== keys.length) throw new Error("Duplicate national shortlist passage key.");
  const candidateSet = new Set(keys);
  const candidateByKey = new Map(candidates.map((row) => [row.key, row]));
  for (const row of readings) {
    const candidate = candidateByKey.get(row.key);
    if (candidate && candidate.leaid !== row.leaid) throw new Error(`National reader result ${row.key} belongs to ${row.leaid}, not current district ${candidate.leaid}.`);
  }
  const currentResults = readings.map((row) => row.key).filter((key) => candidateSet.has(key));
  if (new Set(currentResults).size !== currentResults.length) throw new Error("Duplicate national reader result key.");
  const completedSet = new Set(currentResults);
  const missing = keys.filter((key) => !completedSet.has(key));
  if (missing.length) throw new Error(`${missing.length} shortlisted passages still need a reader result; refusing to publish a partial estimate.`);
}

function summarize(rows: Outcome[], population: Record<string, number>): Summary {
  const result = estimate(rows, population);
  const readable = rows.filter((row) => row.status === "read");
  const detailed = rows as NationalOutcome[];
  const labeledRows = readable.filter((row) => typeof row.yes === "boolean");
  const noUnknowns = rows.map((row) => row.status === "read" && typeof row.yes !== "boolean" ? { ...row, yes: false } : row);
  const yesUnknowns = rows.map((row) => row.status === "read" && typeof row.yes !== "boolean" ? { ...row, yes: true } : row);
  const noUnknownEstimate = estimate(noUnknowns, population);
  const yesUnknownEstimate = estimate(yesUnknowns, population);
  const readableWeight = readable.reduce((sum, row) => sum + row.weight, 0);
  const knownYesWeight = readable.reduce((sum, row) => sum + (row.yes === true ? row.weight : 0), 0);
  const unlabeledWeight = readable.reduce((sum, row) => sum + (typeof row.yes === "boolean" ? 0 : row.weight), 0);
  return {
    percent: result.percent, lower95: result.lower95, upper95: result.upper95,
    labeled: labeledRows.length,
    readable: result.read, unlabeled: result.unlabeled,
    screenMiss: detailed.filter((row) => row.status === "read" && !row.screenHit).length,
    readerUnclear: detailed.filter((row) => row.status === "read" && row.screenHit && typeof row.yes !== "boolean").length,
    noHandbookFound: result.noHandbookFound,
    readableWeight, knownYesWeight,
    allReadableNoPercent: readableWeight ? knownYesWeight / readableWeight * 100 : null,
    allReadableYesPercent: readableWeight ? (knownYesWeight + unlabeledWeight) / readableWeight * 100 : null,
    allReadableLower95: noUnknownEstimate.lower95,
    allReadableUpper95: yesUnknownEstimate.upper95,
    blocked: result.blocked, unreadable: result.unreadable, weightedRead: result.weightedRead,
    weightedPopulation: result.weightedPopulation,
  };
}

export function buildNationalReport(sample: District[], frame: District[], crawl: Crawl[], candidates: Candidate[], readings: Reading[]) {
  const outcomes = nationalOutcomes(sample, crawl, candidates, readings);
  const population: Record<string, number> = {};
  for (const row of frame) population[row.stratum] = (population[row.stratum] ?? 0) + 1;
  const groups = (values: string[], key: (stratum: string) => string) => Object.fromEntries([...new Set(values.map(key))].sort().map((group) => [group, summarize(outcomes.filter((row) => key(row.stratum) === group), populationFor(outcomes, population, key, group))]));
  const strata = [...new Set(frame.map((row) => row.stratum))].sort();
  return {
    schemaVersion: 1,
    sampleSeed: NATIONAL_SAMPLE_SEED,
    selectedDistricts: sample.filter((row) => !row.reserve).length,
    totalFrameDistricts: frame.length,
    readableDocuments: crawl.reduce((sum, row) => sum + (row.status === "read" ? row.documents?.length ?? 0 : 0), 0),
    overall: summarize(outcomes, population),
    byRegion: groups(strata, (stratum) => stratum.split("-")[0]),
    byLocale: groups(strata, (stratum) => stratum.split("-")[1]),
  };
}

function populationFor(rows: Outcome[], all: Record<string, number>, key: (stratum: string) => string, group: string): Record<string, number> {
  const strata = new Set(rows.filter((row) => key(row.stratum) === group).map((row) => row.stratum));
  return Object.fromEntries([...strata].map((stratum) => [stratum, all[stratum]]));
}

function main(): void {
  const root = path.join(dataDir(), "national");
  const sample = jsonl<District>(path.join(root, "sample.jsonl"));
  const frame = jsonl<District>(path.join(root, "frame.jsonl"));
  const crawl = fs.readdirSync(path.join(root, "results")).filter((name) => name.endsWith(".json")).map((name) => JSON.parse(fs.readFileSync(path.join(root, "results", name), "utf8")) as Crawl);
  const candidates = jsonl<Candidate>(path.join(root, "recess-shortlist.jsonl"));
  const readings = jsonl<Reading>(path.join(root, "recess-readings.jsonl"));
  assertCompleteCrawl(sample, crawl);
  const report = buildNationalReport(sample, frame, crawl, candidates, readings);
  assertCompleteReadings(candidates, readings);
  const output = path.join(process.cwd(), "public-data/live/national.json");
  const serialized = `${JSON.stringify(report, null, 2)}\n`;
  if (Buffer.byteLength(serialized) >= 200 * 1024) throw new Error("National public data must remain under 200 KB.");
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, serialized);
  process.stdout.write(`Wrote ${output} (${Buffer.byteLength(serialized)} bytes).\n`);
}

if (process.argv[1]?.endsWith("publish.ts")) {
  try { main(); }
  catch (error) { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; }
}
