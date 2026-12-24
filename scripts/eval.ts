// npm run eval — re-checks 15 real hidden-test passages with no API key.
// Inputs are all saved in the repo: the passage text (to-label.csv), the engine's
// saved call for that passage (bench/reproduce/engine-answers.json) and two AI
// answer keys (labels-*.csv). Nothing is fetched and no AI is called.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseKeyCsv, parseLabels, type KeyLabel, type Level } from "@/scripts/bench";

export type EvalSet = { id: string; law: string; dir: string; keys: readonly [string, string] };
export type Outcome = "right" | "missed" | "false alarm" | "worth a look";
export type EvalCase = { law: string; passageId: string; page: number; text: string; answer: KeyLabel; engine: Level; outcome: Outcome };
export type Tally = Record<Outcome, number>;

export const EVAL_SETS: readonly EvalSet[] = [
  { id: "ca-recess-hidden-100", law: "CA recess (Ed. Code 49056)", dir: "bench", keys: ["planner", "codex"] },
  { id: "defiance2", law: "CA defiance (48900(k))", dir: "bench/defiance2", keys: ["claude", "codex"] },
  { id: "il", law: "IL recess (27-715(e))", dir: "bench/il", keys: ["claude", "codex"] },
];
/** Per law: this many passages both keys call a conflict, and this many both call fine. */
export const CONFLICTS_PER_LAW = 3;
export const CLEAN_PER_LAW = 2;
const EXCERPT_LENGTH = 90;

export function classify(answer: KeyLabel, engine: Level): Outcome {
  if (engine === "possible") return "worth a look";
  if (answer === "conflict") return engine === "clear" ? "right" : "missed";
  return engine === "clear" ? "false alarm" : "right";
}

export function tally(cases: readonly EvalCase[]): Tally {
  const empty: Tally = { right: 0, missed: 0, "false alarm": 0, "worth a look": 0 };
  return cases.reduce((acc, row) => ({ ...acc, [row.outcome]: acc[row.outcome] + 1 }), empty);
}

/**
 * Picks cases without looking at the engine's answer: frozen (hidden) passages
 * where both AI keys give the same decided label, sorted by passage ID (a hash),
 * then the first N conflicts and the first M clean ones.
 */
export function pickCases(input: {
  law: string;
  frozen: readonly string[];
  rows: ReadonlyArray<{ passageId: string; page: number; text: string }>;
  keyA: ReadonlyMap<string, KeyLabel>;
  keyB: ReadonlyMap<string, KeyLabel>;
  decisions: Readonly<Record<string, Level>>;
}): { sample: EvalCase[]; all: EvalCase[] } {
  const rowById = new Map(input.rows.map((row) => [row.passageId, row]));
  const all = [...input.frozen].sort().flatMap((passageId): EvalCase[] => {
    const answer = input.keyA.get(passageId);
    const engine = input.decisions[passageId];
    const row = rowById.get(passageId);
    if (!row || !engine || (answer !== "conflict" && answer !== "not") || input.keyB.get(passageId) !== answer) return [];
    return [{ law: input.law, passageId, page: row.page, text: row.text, answer, engine, outcome: classify(answer, engine) }];
  });
  const conflicts = all.filter((row) => row.answer === "conflict").slice(0, CONFLICTS_PER_LAW);
  const clean = all.filter((row) => row.answer === "not").slice(0, CLEAN_PER_LAW);
  return { sample: [...conflicts, ...clean], all };
}

const excerpt = (text: string) => {
  const flat = text.replace(/&rsquo;/g, "'").replace(/\s+/g, " ").replace(/\|/g, "/").trim();
  return flat.length > EXCERPT_LENGTH ? `${flat.slice(0, EXCERPT_LENGTH - 1)}…` : flat;
};
const describe = (t: Tally) => `${t.right} right · ${t.missed} missed · ${t["false alarm"]} false alarm · ${t["worth a look"]} worth a look`;

async function main() {
  const root = process.cwd();
  const text = (path: string) => readFile(join(root, path), "utf8");
  const fixture = JSON.parse(await text("bench/reproduce/engine-answers.json")) as { sets: Record<string, { decisions: Record<string, Level> }> };
  const samples: EvalCase[] = [];
  const everyAgreed: EvalCase[] = [];
  for (const set of EVAL_SETS) {
    const decisions = fixture.sets[set.id]?.decisions;
    if (!decisions) throw new Error(`No saved engine answers for ${set.id}`);
    const split = JSON.parse(await text(`${set.dir}/split.json`)) as { frozen: string[] };
    const [keyA, keyB] = await Promise.all(set.keys.map(async (key) => parseKeyCsv(await text(`${set.dir}/labels-${key}.csv`))));
    const rows = parseLabels(await text(`${set.dir}/to-label.csv`));
    const { sample, all } = pickCases({ law: set.law, frozen: split.frozen, rows, keyA, keyB, decisions });
    samples.push(...sample);
    everyAgreed.push(...all);
  }
  console.log(`\nBy the Book eval: ${samples.length} real hidden-test passages, saved engine calls, two AI answer keys (no API key, no network).\n`);
  console.log("| # | Law | Passage (page) | Handbook text (start) | Both keys say | Engine said | Result |");
  console.log("|---:|---|---|---|---|---|---|");
  samples.forEach((row, index) => console.log(`| ${index + 1} | ${row.law} | ${row.passageId} (p. ${row.page}) | ${excerpt(row.text)} | ${row.answer} | ${row.engine} | ${row.outcome} |`));
  console.log(`\nThese ${samples.length}: ${describe(tally(samples))}.`);
  console.log(`All ${everyAgreed.length} hidden passages where both keys agree: ${describe(tally(everyAgreed))}.`);
  console.log("“Worth a look” is never published as a clear finding. The keys are AI (Claude, Codex), not lawyers.");
}

if (process.argv[1]?.endsWith("eval.ts")) {
  main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
