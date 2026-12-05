import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../lib/paths";

export type ResultStatus = "read" | "no handbook found" | "blocked" | "couldn't read";
export type Outcome = { leaid: string; stratum: string; weight: number; status: ResultStatus; yes?: boolean };
export type Estimate = {
  percent: number | null; lower95: number | null; upper95: number | null;
  read: number; unlabeled: number; noHandbookFound: number; blocked: number; unreadable: number;
  weightedRead: number; weightedPopulation: number;
};

/** Stratified finite-population estimate among districts with a readable handbook. Missingness is reported separately. */
export function estimate(outcomes: Outcome[], populationByStratum: Record<string, number>): Estimate {
  const statusCounts = { read: 0, unlabeled: 0, noHandbookFound: 0, blocked: 0, unreadable: 0 };
  const rows = new Map<string, Outcome[]>();
  const seen = new Set<string>();
  for (const row of outcomes) {
    if (seen.has(row.leaid)) throw new Error(`Duplicate national result ${row.leaid}`);
    seen.add(row.leaid);
    if (!Number.isFinite(row.weight) || row.weight <= 0) throw new Error(`Invalid sample weight for ${row.leaid}`);
    if (row.status === "read") {
      statusCounts.read += 1;
      if (typeof row.yes !== "boolean") { statusCounts.unlabeled += 1; continue; }
      rows.set(row.stratum, [...(rows.get(row.stratum) ?? []), row]);
    } else if (row.status === "no handbook found") statusCounts.noHandbookFound += 1;
    else if (row.status === "blocked") statusCounts.blocked += 1;
    else statusCounts.unreadable += 1;
  }
  let weightedRead = 0, weightedYes = 0, weightedPopulation = 0;
  const stratumIntervals: Array<{ weight: number; lower: number; upper: number }> = [];
  for (const [stratum, sample] of rows) {
    const N = populationByStratum[stratum];
    if (!Number.isFinite(N) || N <= 0) throw new Error(`Missing population size for ${stratum}`);
    const readWeight = sample.reduce((sum, row) => sum + row.weight, 0);
    const yes = sample.filter((row) => row.yes).length;
    const n = sample.length;
    const p = yes / n;
    const z = Math.sqrt(2 * Math.log(2 * rows.size / 0.05));
    const denominator = 1 + z ** 2 / n;
    const center = (p + z ** 2 / (2 * n)) / denominator;
    const fpc = Math.sqrt(Math.max(0, 1 - Math.min(n, N) / N));
    const half = z * Math.sqrt(p * (1 - p) / n + z ** 2 / (4 * n ** 2)) / denominator * fpc;
    weightedRead += readWeight;
    weightedYes += sample.reduce((sum, row) => sum + (row.yes ? row.weight : 0), 0);
    weightedPopulation += N;
    stratumIntervals.push({
      weight: readWeight,
      lower: Math.min(p, Math.max(0, center - half)),
      upper: Math.max(p, Math.min(1, center + half)),
    });
  }
  if (weightedRead === 0) return { ...statusCounts, percent: null, lower95: null, upper95: null, weightedRead, weightedPopulation };
  const p = weightedYes / weightedRead;
  const lower = stratumIntervals.reduce((sum, interval) => sum + interval.weight * interval.lower, 0) / weightedRead;
  const upper = stratumIntervals.reduce((sum, interval) => sum + interval.weight * interval.upper, 0) / weightedRead;
  return {
    ...statusCounts,
    percent: p * 100,
    lower95: Math.min(p, lower) * 100,
    upper95: Math.max(p, upper) * 100,
    weightedRead,
    weightedPopulation,
  };
}

type CrawlRecord = { leaid: string; status: ResultStatus };
type LabelRecord = { leaid: string; yes: boolean };
type SampleRecord = { leaid: string; stratum: string; weight: number; reserve: boolean };
function readJsonl<T>(file: string): T[] {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T) : [];
}

/** Reads crawl statuses plus human labels from DATA_DIR/national and prints the current weighted estimate. */
export function estimateNational(root = path.join(dataDir(), "national")): void {
  const sample = readJsonl<SampleRecord>(path.join(root, "sample.jsonl")).filter((row) => !row.reserve);
  const frame = readJsonl<SampleRecord>(path.join(root, "frame.jsonl"));
  if (!sample.length || !frame.length) throw new Error("Import the NCES frame and draw the sample before estimating.");
  const populationByStratum = Object.fromEntries([...new Set(frame.map((row) => row.stratum))].map((stratum) => [stratum, frame.filter((row) => row.stratum === stratum).length]));
  const labels = new Map(readJsonl<LabelRecord>(path.join(root, "labels.jsonl")).map((row) => [row.leaid, row.yes]));
  const resultsDir = path.join(root, "results");
  const results = new Map<string, CrawlRecord>();
  if (fs.existsSync(resultsDir)) for (const name of fs.readdirSync(resultsDir).filter((file) => file.endsWith(".json"))) {
    const record = JSON.parse(fs.readFileSync(path.join(resultsDir, name), "utf8")) as CrawlRecord;
    results.set(record.leaid, record);
  }
  const outcomes = sample.flatMap((row) => {
    const result = results.get(row.leaid);
    return result ? [{ ...row, status: result.status, yes: labels.get(row.leaid) }] : [];
  });
  const result = estimate(outcomes, populationByStratum);
  process.stdout.write(`${JSON.stringify({ processed: outcomes.length, notProcessed: sample.length - outcomes.length, ...result }, null, 2)}\n`);
}

if (process.argv[1]?.endsWith("estimate.ts")) {
  try { estimateNational(); }
  catch (error) { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; }
}
