import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { loadEnvConfig } from "@next/env";
import { RuleCardSchema, type RuleCard } from "@/lib/schema";
import { readPassage, MODEL_PRICING, type ReaderOptions } from "@/engine/reader";
import { dataDir } from "../lib/paths";
import { nationalShortlist, type NationalCandidate } from "./shortlist";

const MAX_BUDGET_USD = 0.8;
const PROJECT_BUDGET_USD = 20;
const PRUNED_DATA_DIRS = new Set(["raw", "text", "results", "cache", "recordings", "recess-recordings", "node_modules"]);
type Result = { key: string; leaid: string; document: number; page: number; verdict: "yes" | "no" | "unclear"; quote: string; why: string };

function readJsonl<T>(file: string): T[] {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T) : [];
}

function questionCard(): RuleCard {
  const source = JSON.parse(fs.readFileSync(path.join(process.cwd(), "engine/cards/drafts/ct-recess.json"), "utf8"));
  const base = RuleCardSchema.parse(source);
  return {
    ...base,
    id: "national-recess-text-survey",
    title: "National recess handbook text survey",
    jurisdiction: "US",
    question: "Does this passage say recess can be taken away, shortened, or used for detention as a consequence or punishment for something a student did or failed to do? Answer yes only when the passage itself connects the consequence to recess. Do not infer a legal violation or conflict. Do not count ordinary schedules, weather or safety arrangements, or behavior redirection while a student still participates. Quote only the shortest exact sentence that supports the answer; if unclear, use an empty quote.",
  };
}

function makeClient(): ReaderOptions["client"] {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is required for live reading.");
  const require = createRequire(import.meta.url);
  const imported = require("@anthropic-ai/sdk") as { default?: new (options?: { apiKey?: string }) => ReaderOptions["client"] } | (new (options?: { apiKey?: string }) => ReaderOptions["client"]);
  const Anthropic = typeof imported === "function" ? imported : imported.default;
  if (!Anthropic) throw new Error("Could not load the Anthropic SDK constructor.");
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) as ReaderOptions["client"];
}

export function estimateNationalReadCost(candidates: NationalCandidate[]): number {
  const inputTokens = candidates.reduce((sum, row) => sum + Math.ceil(row.text.length / 3) + 400, 0);
  const maxOutputTokens = candidates.length * 1_500;
  // The engine may retry once after an invalid answer. Reserve both full attempts before starting.
  return 2 * inputTokens * MODEL_PRICING.inputUsdPerMillion / 1_000_000
    + 2 * maxOutputTokens * MODEL_PRICING.outputUsdPerMillion / 1_000_000;
}

export async function readNational(candidates: NationalCandidate[], root: string, client = makeClient()): Promise<void> {
  const output = path.join(root, "recess-readings.jsonl");
  const candidateByKey = new Map(candidates.map((row) => [row.key, row]));
  const completed = new Map<string, Result>();
  for (const row of readJsonl<Result>(output)) {
    const candidate = candidateByKey.get(row.key);
    if (!candidate) continue;
    if (candidate.leaid !== row.leaid) throw new Error(`National reader result ${row.key} belongs to ${row.leaid}, not current district ${candidate.leaid}.`);
    if (completed.has(row.key)) throw new Error(`Duplicate national reader result ${row.key}.`);
    completed.set(row.key, row);
  }
  const card = questionCard();
  const options: ReaderOptions = { mode: "live", client, dataDir: root, recordingsDir: path.join(root, "recess-recordings"), budgetUsd: MAX_BUDGET_USD };
  for (const candidate of candidates) {
    if (completed.has(candidate.key)) continue;
    const reading = await readPassage(card, candidate.key, candidate.text, options);
    const row: Result = {
      key: candidate.key, leaid: candidate.leaid, document: candidate.document, page: candidate.page,
      verdict: reading.verdict === "conflict" ? "yes" : reading.verdict === "no_conflict" ? "no" : "unclear",
      quote: reading.quote, why: reading.why,
    };
    fs.appendFileSync(output, `${JSON.stringify(row)}\n`);
    completed.set(row.key, row);
    process.stdout.write(`National recess read ${completed.size}/${candidates.length}; $${(await readSpend(root)).toFixed(6)}\n`);
  }
}

async function readSpend(root: string): Promise<number> {
  const ledger = path.join(root, "ai-ledger.jsonl");
  if (!fs.existsSync(ledger)) return 0;
  return sumLedger(ledger);
}

function sumLedger(file: string): number {
  return readJsonl<{ costUsd: number }>(file).reduce((sum, row, index) => {
    if (!Number.isFinite(row.costUsd) || row.costUsd < 0) throw new Error(`Invalid cost in ${file} row ${index + 1}.`);
    return sum + row.costUsd;
  }, 0);
}

function findLedgerFiles(directory: string, depth = 0): string[] {
  if (depth > 5 || !fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isFile() && entry.name === "ai-ledger.jsonl") return [file];
    if (entry.isDirectory() && !PRUNED_DATA_DIRS.has(entry.name)) return findLedgerFiles(file, depth + 1);
    return [];
  });
}

async function readProjectSpend(root: string): Promise<number> {
  return findLedgerFiles(root).reduce((total, file) => total + sumLedger(file), 0);
}

async function main(): Promise<void> {
  if (!process.argv.includes("--live")) throw new Error("This script makes paid model calls; pass --live only after taking the shared PAID-API LOCK.");
  const root = path.join(dataDir(), "national");
  loadEnvConfig(path.resolve(dataDir(), ".."));
  const candidates = nationalShortlist(root);
  const readingsFile = path.join(root, "recess-readings.jsonl");
  const completed = new Set(readJsonl<Result>(readingsFile).map((row) => row.key));
  const pending = candidates.filter((row) => !completed.has(row.key));
  const reserve = estimateNationalReadCost(pending);
  const priorSpend = await readSpend(root);
  const projectSpend = await readProjectSpend(dataDir());
  process.stdout.write(`Shortlist: ${candidates.length} passages; pending ${pending.length}; national spend $${priorSpend.toFixed(6)}; project spend $${projectSpend.toFixed(6)}; estimated maximum reservation $${reserve.toFixed(6)} (national cap $${MAX_BUDGET_USD.toFixed(2)}; project cap $${PROJECT_BUDGET_USD.toFixed(2)}).\n`);
  if (priorSpend + reserve > MAX_BUDGET_USD) throw new Error("Stop: estimated retry-inclusive reservation plus prior spend exceeds the national cap.");
  if (projectSpend + reserve > PROJECT_BUDGET_USD) throw new Error("Stop: estimated reservation plus all project ledger spend exceeds the project budget.");
  await readNational(candidates, root);
  const actualProjectSpend = await readProjectSpend(dataDir());
  process.stdout.write(`Project-wide AI ledger total after national reading: $${actualProjectSpend.toFixed(6)}.\n`);
}

if (process.argv[1]?.endsWith("read.ts")) {
  main().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`); process.exitCode = 1; });
}
