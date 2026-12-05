import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import { decideLogic, decideRules, notStatedByRule, type LogicDecision } from "@/engine/decide/logic";
import { checkPassage, type Context } from "@/engine/logic/check";
import { toHandbookRule } from "@/engine/logic/facts";
import { defend, defenderPromptHash } from "@/engine/logic/defender";
import { LOGIC_RULE_IDS, loadLogicRule, sha256, type LogicRuleId } from "@/engine/logic/rule";
import { closeZ3, z3CheckPassage } from "@/engine/logic/z3check";
import { factPromptHash, readFacts } from "@/engine/reader/facts";
import { MODEL_PRICING, passageVersion, type MessageClient } from "@/engine/reader";
import { CheckSchema, type Check, type DefenderRecord, type Facts } from "@/lib/schema/logic";
import { DATA_DIR, readPages } from "@/scripts/baseline-data";
import { benchItems, LOGIC_SETS, liveItems, readDocs, type Item } from "@/scripts/logic-data";
import { report } from "@/scripts/logic-report";
import { needWords } from "@/engine/logic/v2";
import { consensus } from "@/scripts/logic-consensus";
import { censusItems } from "@/scripts/logic-census";
import { shortlist } from "@/engine/retrieve";
import { loadCard } from "@/engine/card-files";

// The logic check runner (docs/LOGIC.md).
//   npx tsx scripts/logic.ts freeze                         save the prompt fingerprints (commit before any paid run)
//   npx tsx scripts/logic.ts run --split dev|frozen|live [--live] [--sets a,b] [--allow-missing]   (replay unless --live; a replay with passages that have no saved facts exits 2 unless --allow-missing)
//   npx tsx scripts/logic.ts verify <finding id> | --all    re-read the text, check the words, rerun both checkers, no AI
//   npx tsx scripts/logic.ts report                         comparison tables → bench/logic/REPORT.md
//   npx tsx scripts/logic.ts consensus                      both paths voting → public-data/live/logic/consensus.json

loadEnvConfig(process.cwd());

export const LOGIC_DIR = join(process.cwd(), "bench/logic");
const CHECK_DIR = join(process.cwd(), "public-data/live/logic");
const REC_DIR = join(DATA_DIR, "logic");
export const CAP_USD = 1.5;
const FROZEN_FILE = join(LOGIC_DIR, "FROZEN.json");
const FROZEN_SOURCES = ["engine/reader/facts.ts", "engine/logic/defender.ts", "engine/logic/rules", "engine/logic/laws"];

export type ResultRow = {
  key: string; set: string; split: Item["split"]; rule: LogicRuleId; passageId: string; docId: string; page: number;
  today: Item["today"]; labels: Item["labels"]; ctx: Context; factsOk: boolean;
  readerOnly: LogicDecision["verdict"]; withWordCheck: LogicDecision["verdict"]; final: LogicDecision["verdict"];
  z3: LogicDecision["verdict"]; decidingSet: string[]; rejected: number; defender: DefenderRecord; costUsd: number;
  testCase: LogicDecision["testCase"];
  /** Version 2 only: the "possible" answer became none because no quoted words name the consequence. */
  notEnoughWords?: boolean;
};

const hashJson = (v: unknown) => sha256(JSON.stringify(v));

function frozenNow() {
  return Object.fromEntries(LOGIC_RULE_IDS.map((id) => {
    const { rule, lawHash } = loadLogicRule(id);
    return [id, { factPrompt: factPromptHash(rule), defenderPrompt: defenderPromptHash(rule), lawHash, ruleHash: hashJson(rule).slice(0, 16) }];
  }));
}

async function freeze() {
  await mkdir(LOGIC_DIR, { recursive: true });
  await writeFile(FROZEN_FILE, `${JSON.stringify({ frozenAt: new Date().toISOString(), model: MODEL_PRICING.model, rules: frozenNow() }, null, 2)}\n`);
  console.log(`Wrote ${FROZEN_FILE}. Commit it (and ${FROZEN_SOURCES.join(", ")}) before a paid run.`);
}

/** A paid run only with the frozen prompts, committed, unchanged. */
async function assertFrozen() {
  const saved = JSON.parse(await readFile(FROZEN_FILE, "utf8")) as { rules: unknown };
  if (JSON.stringify(saved.rules) !== JSON.stringify(frozenNow())) throw new Error("Prompts or rules changed since the freeze. Run freeze and commit first.");
  const dirty = execFileSync("git", ["status", "--porcelain", "--", ...FROZEN_SOURCES, "bench/logic/FROZEN.json"], { encoding: "utf8" }).trim();
  if (dirty) throw new Error(`Commit the frozen files before a paid run:\n${dirty}`);
}

// ---- the census run (step 2): frozen before it starts, no prompt or code change in between ----
const CENSUS_DIR = join(process.cwd(), "bench/census/live");
const CENSUS_FROZEN = join(CENSUS_DIR, "logic-FROZEN.json");
/** Code that decides a census answer. Version 2's own code must be the code frozen at c1bef1a86. */
const CENSUS_CODE = ["engine/reader/facts.ts", "engine/logic/check.ts", "engine/logic/facts.ts", "engine/logic/defender.ts", "engine/logic/v2.ts",
  "engine/logic/z3check.ts", "engine/logic/rule.ts", "engine/logic/vocab.ts", "engine/decide/logic.ts", "scripts/logic.ts", "scripts/logic-census.ts", "scripts/logic-data.ts"];
const V2_COMMIT = "c1bef1a86";

function censusFrozenNow() {
  const code = Object.fromEntries(CENSUS_CODE.map((f) => [f, sha256(readFileSync(join(process.cwd(), f), "utf8")).slice(0, 16)]));
  return { rules: frozenNow(), code, censusSet: sha256(readFileSync(join(CENSUS_DIR, "to-label.csv"), "utf8")).slice(0, 16) };
}

async function freezeCensus() {
  const v2Then = execFileSync("git", ["show", `${V2_COMMIT}:engine/logic/v2.ts`], { encoding: "utf8" });
  if (v2Then !== readFileSync(join(process.cwd(), "engine/logic/v2.ts"), "utf8")) throw new Error(`engine/logic/v2.ts is not the version frozen at ${V2_COMMIT}.`);
  await writeFile(CENSUS_FROZEN, `${JSON.stringify({ frozenAt: new Date().toISOString(), model: MODEL_PRICING.model, v2Commit: V2_COMMIT, ...censusFrozenNow() }, null, 2)}\n`);
  console.log(`Wrote ${CENSUS_FROZEN}. Commit it before the census run.`);
}

async function assertCensusFrozen() {
  const saved = JSON.parse(await readFile(CENSUS_FROZEN, "utf8")) as ReturnType<typeof censusFrozenNow>;
  const now = censusFrozenNow();
  if (JSON.stringify({ rules: saved.rules, code: saved.code, censusSet: saved.censusSet }) !== JSON.stringify(now)) throw new Error("Code, rules or the census set changed since the census freeze.");
  const dirty = execFileSync("git", ["status", "--porcelain", "--", ...CENSUS_CODE, "engine/logic/rules", "engine/logic/laws", "bench/census/live/logic-FROZEN.json", "bench/census/live/to-label.csv"], { encoding: "utf8" }).trim();
  if (dirty) throw new Error(`Commit the frozen files before the census run:\n${dirty}`);
}

/** A census output row: id, answer, deciding facts. */
const censusRow = (r: ResultRow) => ({ id: r.passageId, answer: r.final, deciding: r.decidingSet });

function liveClient(): MessageClient {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is required for --live.");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const imported = require("@anthropic-ai/sdk") as { default?: new (o: { apiKey: string }) => MessageClient };
  const Anthropic = (imported.default ?? imported) as unknown as new (o: { apiKey: string }) => MessageClient;
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

/** Replay found no saved reading for this passage: it gets no check file until a paid run reads it. */
class NoSavedFacts extends Error {}

/** Where a paid run's spend is counted, and its cap (a job can bring its own: --ledger <name> --cap <usd>). */
type Paid = { client: MessageClient; ledgerDir: string; capUsd: number };

async function processItem(item: Item, paid: Paid | null, spent: { usd: number }, version: 1 | 2 = 1): Promise<{ row: ResultRow; check: Check | null }> {
  const { rule, lawHash, lawText } = loadLogicRule(item.rule);
  const live = paid?.client ?? null;
  let cost = 0;
  const options = paid
    ? { mode: "live" as const, client: paid.client, dataDir: paid.ledgerDir, budgetUsd: paid.capUsd, onUsage: (u: { costUsd: number }) => { cost += u.costUsd; spent.usd += u.costUsd; } }
    : { mode: "replay" as const };
  const facts = await readFacts(rule, item.key, item.text, join(REC_DIR, "facts"), options);
  if (!live && !facts.reused && item.kind !== "bench") throw new NoSavedFacts(item.key);
  const readerOnly = checkPassage(rule, facts.facts.rules.map((r) => toHandbookRule(r.facts.filter((f) => f.value !== "not_stated"))), item.ctx).verdict;
  const first = decideLogic(rule, facts.facts, item.text, item.ctx);
  const pages = (await readPages(join(item.dataDir, "text"), item.docId)) ?? [];
  const finding = { page: item.page, passage: item.text };
  const defense = await defend(rule, first, pages, finding, item.ctx, item.key, join(REC_DIR, "defender"), options, version === 2 ? { lawText, pages, finding } : undefined);
  let final = defense.decision;
  let notEnoughWords = false;
  if (version === 2) {
    const v2 = needWords(rule, final.rules, item.ctx);
    if (v2.notEnoughWords.length) {
      const again = decideRules(rule, v2.rules, final.kept, final.rejected, item.ctx);
      notEnoughWords = again.verdict !== final.verdict;
      final = again;
    }
  }
  const z3 = await z3CheckPassage(rule, final.rules, item.ctx);
  const best = final.best >= 0 ? final.results[final.best] : null;
  const row: ResultRow = {
    key: item.key, set: item.set, split: item.split, rule: item.rule, passageId: item.passageId, docId: item.docId, page: item.page,
    today: item.today, labels: item.labels, ctx: item.ctx, factsOk: facts.ok,
    readerOnly, withWordCheck: first.verdict, final: final.verdict, z3, decidingSet: best?.decidingSet ?? [],
    rejected: final.rejected.length, defender: defense.record, costUsd: cost, testCase: final.testCase,
    ...(version === 2 ? { notEnoughWords } : {}),
  };
  const check = item.kind === "live" && version === 1 ? await checkFile(item, rule.cardId, lawHash, rule.lawFile, facts.facts, final, defense.record, z3 === final.verdict) : null;
  return { row, check };
}

async function checkFile(item: Item, cardId: string, lawHash: string, lawFile: string, facts: Facts, d: LogicDecision, defender: DefenderRecord, solverAgrees: boolean): Promise<Check> {
  const { rule } = loadLogicRule(item.rule);
  const docs = await readDocs(item.dataDir);
  const doc = docs.get(item.docId);
  const textFile = join(item.dataDir, "text", `${item.docId}.jsonl`);
  const fileHash = sha256(await readFile(textFile, "utf8"));
  const page = (await readPages(join(item.dataDir, "text"), item.docId))!.find((p) => p.page === item.page)!;
  const start = page.text.indexOf(item.text);
  const best = d.best >= 0 ? d.results[d.best] : null;
  const checkerInput = { rules: d.rules, context: { schoolYear: item.ctx.schoolYear, schoolGrades: item.ctx.schoolGrades ? [item.ctx.schoolGrades[0], item.ctx.schoolGrades[1]] as [number, number] : null } };
  const checkerOutput = { verdict: d.verdict, decidingSet: best?.decidingSet ?? [], cases: best?.cases ?? 0, conflictCases: best?.conflictCases ?? 0 };
  return CheckSchema.parse({
    schemaVersion: 1, findingId: item.findingIds[0], findingIds: item.findingIds, ruleId: item.rule, cardId, lawFile, lawHash,
    doc: { id: item.docId, title: doc?.title ?? "", url: doc?.url ?? "", fileHash, schoolYear: doc?.schoolYear ?? null, textFile: textFile.replace(`${DATA_DIR}/`, "$DATA_DIR/") },
    page: item.page, passage: { start, end: start < 0 ? -1 : start + item.text.length, hash: passageVersion(item.text) },
    facts: d.kept.map((f) => {
      const fromDefender = defender.returned.find((r) => r.words === f.words && r.slot === f.slot && r.value === f.value);
      return fromDefender ? { ...f, page: fromDefender.page, from: "defender" as const } : { ...f, page: item.page, from: "reader" as const };
    }),
    rejected: d.rejected.map((f) => ({ slot: f.slot, value: f.value, words: f.words, why: f.why, from: defender.returned.some((r) => r.words === f.words) ? "defender" as const : "reader" as const })),
    notStated: notStatedByRule(d), verdict: d.verdict,
    decidingFacts: (best?.decidingSet ?? []).map((id) => ({ id, question: rule.meanings.find((m) => m.id === id)?.question ?? DIM_QUESTIONS[id] ?? id })),
    testCase: d.testCase, todaysDecision: item.today ?? "none", defender, solverAgrees, model: MODEL_PRICING.model,
    factPromptHash: factPromptHash(rule), defenderPromptHash: defenderPromptHash(rule), checkedAt: new Date().toISOString(),
    checkerInput, checkerInputHash: hashJson(checkerInput), checkerOutput, checkerOutputHash: hashJson(checkerOutput),
  });
}

const DIM_QUESTIONS: Record<string, string> = {
  force: "whether the handbook says this must happen, may happen, or only defines a word",
  reasons: "what the consequence is for (ordinary misbehavior, a safety threat, or a medical reason)",
  band: "which grades the rule is for",
  year: "which school year the handbook is for",
};

/** The ledger lock refuses instead of waiting; with several workers, wait a moment and try again (saved answers are reused). */
async function withLockRetry<T>(work: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await work();
    } catch (error) {
      if (attempt >= 100 || !/holds the ledger lock/.test((error as Error).message)) throw error;
      await new Promise((r) => setTimeout(r, 150 + Math.random() * 350));
    }
  }
}

const checkName = (findingId: string) => `${findingId.replace(/[^\w.-]+/g, "_")}.json`;

async function run(args: string[]) {
  const split = (args[args.indexOf("--split") + 1] ?? "dev") as Item["split"];
  const sets = args.includes("--sets") ? args[args.indexOf("--sets") + 1].split(",") : null;
  const paid = args.includes("--live");
  const version = args.includes("--v2") ? 2 : 1;
  if (version === 2 && paid) throw new Error("Version 2 is code only: replay the saved answers (no --live).");
  if (version === 2 && split !== "dev" && split !== "census") throw new Error("Version 2 runs on practice and census passages only (the hidden ones have been seen).");
  const keys = args.includes("--keys") ? new Set(args[args.indexOf("--keys") + 1].split(",")) : null;
  if (paid) await assertFrozen();
  if (split === "census") await assertCensusFrozen();
  const items: Item[] = [];
  if (split === "live" || split === "census") {
    const got = split === "live" ? await liveItems() : await censusItems();
    if (got.missing.length) console.log(`not checked: ${got.missing.length}`, got.missing.slice(0, 5));
    items.push(...got.items.filter((i) => !keys || keys.has(i.key)));
  } else {
    for (const s of LOGIC_SETS.filter((x) => !sets || sets.includes(x.set))) items.push(...await benchItems(s, split));
  }
  const ledger = args.includes("--ledger") ? args[args.indexOf("--ledger") + 1] : null;
  const cap = args.includes("--cap") ? Number(args[args.indexOf("--cap") + 1]) : CAP_USD;
  if (!(cap > 0)) throw new Error("--cap must be a positive number of dollars.");
  const client: Paid | null = paid ? { client: liveClient(), ledgerDir: ledger ? join(DATA_DIR, ledger) : REC_DIR, capUsd: cap } : null;
  const spent = { usd: 0 };
  const rows: ResultRow[] = [];
  const noSavedFacts: string[] = [];
  let stopped = "";
  const queue = [...items];
  const worker = async () => {
    while (queue.length && !stopped) {
      const item = queue.shift()!;
      try {
        const { row, check } = await withLockRetry(() => processItem(item, client, spent, version));
        rows.push(row);
        if (check) {
          await mkdir(CHECK_DIR, { recursive: true });
          await writeFile(join(CHECK_DIR, checkName(check.findingId)), `${JSON.stringify(check, null, 2)}\n`);
        }
      } catch (error) {
        if (error instanceof NoSavedFacts) noSavedFacts.push(item.key);
        else stopped = `${item.key}: ${(error as Error).message}`;
      }
      if (rows.length % 50 === 0) console.log(`${rows.length}/${items.length} · $${spent.usd.toFixed(4)}`);
    }
  };
  try {
    await Promise.all(Array.from({ length: 1 }, worker));
  } finally {
    await closeZ3();
  }
  rows.sort((a, b) => a.key.localeCompare(b.key));
  if (split === "census") {
    // Only the id, the answer and the deciding facts go into git (prompts/logic-3-claude.md step 2); nothing is scored here.
    const out = join(CENSUS_DIR, `logic-v${version}.jsonl`);
    await writeFile(out, rows.map((r) => JSON.stringify(censusRow(r))).join("\n") + "\n");
    console.log(`${rows.length}/${items.length} rows → ${out} · this run $${spent.usd.toFixed(4)}${stopped ? ` · STOPPED: ${stopped}` : ""}${noSavedFacts.length ? ` · INCOMPLETE: no saved facts for ${noSavedFacts.length}` : ""}`);
    if (stopped || noSavedFacts.length) process.exitCode = stopped ? 1 : 2;
    return;
  }
  await mkdir(LOGIC_DIR, { recursive: true });
  const out = join(LOGIC_DIR, `results-${split}${sets ? `-${sets.join("+")}` : ""}${version === 2 ? "-v2" : ""}.jsonl`);
  await writeFile(out, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const missingFile = join(LOGIC_DIR, `no-saved-facts-${split}.json`);
  if (noSavedFacts.length) {
    await writeFile(missingFile, `${JSON.stringify(noSavedFacts.sort(), null, 2)}\n`);
    console.log(`INCOMPLETE: no saved facts for ${noSavedFacts.length} passage(s) (no check file until a paid run): ${noSavedFacts.join(", ")}`);
    // An incomplete replay is not a success unless the caller says it knows (--allow-missing).
    if (!args.includes("--allow-missing")) process.exitCode = 2;
  } else {
    await rm(missingFile, { force: true });
  }
  console.log(`${rows.length}/${items.length} rows → ${out} · this run $${spent.usd.toFixed(4)}${stopped ? ` · STOPPED: ${stopped}` : ""}`);
  if (stopped) process.exitCode = 1;
}

/** Replays one check file with no AI: re-reads the handbook text, checks every word, reruns both checkers. */
export async function verify(findingId: string): Promise<{ ok: boolean; lines: string[] }> {
  const lines: string[] = [];
  const check = CheckSchema.parse(JSON.parse(await readFile(join(CHECK_DIR, checkName(findingId)), "utf8").catch(async () => {
    const { readdir } = await import("node:fs/promises");
    for (const name of (await readdir(CHECK_DIR)).filter((n) => n.endsWith(".json") && n !== "consensus.json")) {
      const c = JSON.parse(await readFile(join(CHECK_DIR, name), "utf8")) as Check;
      if (c.findingIds.includes(findingId)) return JSON.stringify(c);
    }
    throw new Error(`No check file covers ${findingId}.`);
  })));
  let ok = true;
  const say = (pass: boolean, text: string) => { lines.push(`${pass ? "OK  " : "FAIL"} ${text}`); ok &&= pass; };
  const { rule, lawHash } = loadLogicRule(check.ruleId as LogicRuleId);
  say(lawHash === check.lawHash, `law text unchanged (${check.lawFile})`);
  const textFile = check.doc.textFile.replace("$DATA_DIR", DATA_DIR);
  const source = await readFile(textFile, "utf8");
  say(sha256(source) === check.doc.fileHash, "handbook text file unchanged");
  const page = source.split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l) as { page: number; text: string }).find((p) => p.page === check.page);
  const raw = check.passage.start >= 0 ? page?.text.slice(check.passage.start, check.passage.end) ?? "" : "";
  const passage = passageVersion(raw) === check.passage.hash ? raw : page
    ? shortlist({ docId: check.doc.id, page: check.page, text: page.text } as Parameters<typeof shortlist>[0], await loadCard(check.cardId)).map((p) => p.text).find((t) => passageVersion(t) === check.passage.hash) ?? ""
    : "";
  say(passageVersion(passage) === check.passage.hash, `passage on page ${check.page} matches`);
  const { quoteInText } = await import("@/engine/bench/baseline");
  const pages = new Map(source.split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l) as { page: number; text: string }).map((p) => [p.page, p.text]));
  for (const f of check.facts) say(quoteInText(f.words, f.from === "reader" ? passage : pages.get(f.page) ?? ""), `${f.slot}=${f.value}: "${f.words.slice(0, 70)}"`);
  say(hashJson(check.checkerInput) === check.checkerInputHash, "checker input unchanged");
  const rules = check.checkerInput.rules as Parameters<typeof decideRules>[1];
  const ctx: Context = check.checkerInput.context;
  const ts = decideRules(rule, rules, [], [], ctx);
  say(ts.verdict === check.verdict, `TypeScript checker: ${ts.verdict}`);
  const z = await z3CheckPassage(rule, rules, ctx);
  await closeZ3();
  say(z === check.verdict, `Z3: ${z}`);
  return { ok, lines };
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === "freeze") return args[0] === "--census" ? freezeCensus() : freeze();
  if (command === "run") return run(args);
  if (command === "report") return report();
  if (command === "consensus") return consensus();
  if (command === "verify" && args[0] === "--all") {
    const { readdir } = await import("node:fs/promises");
    const bad: string[] = [];
    const names = (await readdir(CHECK_DIR)).filter((n) => n.endsWith(".json") && n !== "consensus.json");
    for (const name of names) {
      const id = (JSON.parse(await readFile(join(CHECK_DIR, name), "utf8")) as Check).findingId;
      const { ok, lines } = await verify(id);
      if (!ok) bad.push(`${id}: ${lines.filter((l) => l.startsWith("FAIL")).join(" | ")}`);
    }
    console.log(`verified ${names.length - bad.length} of ${names.length} check files (no AI)`);
    if (bad.length) { console.log(bad.join("\n")); process.exitCode = 1; }
    return;
  }
  if (command === "verify") {
    const { ok, lines } = await verify(args[0]);
    console.log(lines.join("\n"));
    console.log(ok ? "verified: same answer, no AI used" : "NOT verified");
    if (!ok) process.exitCode = 1;
    return;
  }
  console.log("usage: logic.ts freeze | run --split dev|frozen|live [--live] [--sets a,b] | verify <finding id> | report | consensus");
}

if (process.argv[1]?.endsWith("scripts/logic.ts")) main().catch(async (e) => { console.error(e); await closeZ3(); process.exitCode = 1; });

export { hashJson };
