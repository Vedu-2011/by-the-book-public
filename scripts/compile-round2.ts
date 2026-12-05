import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import { compileLaw, promptHash, type Compilation } from "@/engine/compiler/compile";
import { compareRules } from "@/engine/compiler/equiv";
import type { PromptVariant } from "@/engine/compiler/prompt";
import { allSituations, majorityShare, sameSplits, share, vote, z3Splits, SPLIT_LIST_MAX } from "@/engine/compiler/vote";
import { situationWords } from "@/engine/compiler/equiv";
import { loadLogicRule, type LogicRule, type LogicRuleId } from "@/engine/logic/rule";
import { closeZ3 } from "@/engine/logic/z3check";
import { DATA_DIR } from "@/scripts/baseline-data";
import { BENCH, LAWS, asker, liveClient, readLaw, runName, spentSoFar, type AskStore, type LawSpec } from "@/scripts/compile";

// Compiler round two (prompts/logic-3-claude.md step 4; docs/COMPILER.md "Round two").
//   npx tsx scripts/compile-round2.ts freeze             write bench/compiler/round2/FROZEN.json (before any paid call)
//   npx tsx scripts/compile-round2.ts compile [--live]   drafts 3–5 for the 11 round-one laws; drafts 1–5 for the fresh laws
//   npx tsx scripts/compile-round2.ts report             every measure by code from the saved answers ($0) → REPORT.md
// Five drafts per law: instructions A, B, A, B, A on claude-haiku-5-5. For the round-one laws drafts 1 and 2 ARE the
// round-one compilations (bench/compiler/answers); 3–5 are new. The fresh laws (bench/compiler/fresh/, never seen by
// the compiler before) get all five, compiled once with the setup frozen first.

loadEnvConfig(process.cwd());

const R2 = join(BENCH, "round2");
const STORE: AskStore = { answers: join(R2, "answers"), ledgerDir: join(DATA_DIR, "compiler-2"), capUsd: 0.3 };
const MODEL = "claude-haiku-5-5";
export const DRAFTS: PromptVariant[] = ["A", "B", "A", "B", "A"];
const FROZEN = join(R2, "FROZEN.json");
const CODE = ["engine/compiler/compile.ts", "engine/compiler/prompt.ts", "engine/compiler/schema.ts", "engine/compiler/checks.ts", "engine/compiler/equiv.ts", "engine/compiler/vote.ts", "scripts/compile.ts", "scripts/compile-round2.ts"];

const FRESH_READ = "2026-11-29";
export const FRESH: LawSpec[] = [
  { id: "oh-3313-668", file: "bench/compiler/fresh/oh-3313-668.md", url: "https://codes.ohio.gov/ohio-revised-code/section-3313.668", read: FRESH_READ },
  { id: "ri-16-22-4-2", file: "bench/compiler/fresh/ri-16-22-4-2.md", url: "http://webserver.rilegislature.gov/Statutes/TITLE16/16-22/16-22-4.2.htm", read: FRESH_READ },
  { id: "az-15-118", file: "bench/compiler/fresh/az-15-118.md", url: "https://www.azleg.gov/ars/15/00118.htm", read: FRESH_READ },
  { id: "wa-28a-600-015", file: "bench/compiler/fresh/wa-28a-600-015.md", url: "https://app.leg.wa.gov/RCW/default.aspx?cite=28A.600.015", read: FRESH_READ },
  { id: "ma-71-37h34", file: "bench/compiler/fresh/ma-71-37h34.md", url: "https://malegislature.gov/Laws/GeneralLaws/PartI/TitleXII/Chapter71/Section37H3~4", read: FRESH_READ },
  { id: "va-22-1-277-04", file: "bench/compiler/fresh/va-22-1-277-04.md", url: "https://law.lis.virginia.gov/vacode/title22.1/chapter14/section22.1-277.04/", read: FRESH_READ },
  { id: "fl-1003-455", file: "bench/compiler/fresh/fl-1003-455.md", url: "http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=1000-1099/1003/Sections/1003.455.html", read: FRESH_READ },
  { id: "ct-10-233c", file: "bench/compiler/fresh/ct-10-233c.md", url: "https://www.cga.ct.gov/2025/pub/chap_170.htm", read: FRESH_READ },
];

const sha = (t: string) => createHash("sha256").update(t).digest("hex").slice(0, 16);
const fileHash = async (f: string) => sha(await readFile(join(process.cwd(), f), "utf8"));
/** Draft n (1–5) of a law: round-one laws keep their round-one names for drafts 1 and 2. */
const draftName = (law: LawSpec, n: number, fresh: boolean) => (!fresh && n <= 2 ? runName(law.id, DRAFTS[n - 1], MODEL) : `${law.id}.${DRAFTS[n - 1]}.d${n}`);

async function setup() {
  return {
    model: MODEL, drafts: DRAFTS, prompts: { A: promptHash("A"), B: promptHash("B") },
    code: Object.fromEntries(await Promise.all(CODE.map(async (f) => [f, await fileHash(f)] as const))),
    roundOneLaws: Object.fromEntries(await Promise.all(LAWS.map(async (l) => [l.id, (await readLaw(l)).hash.slice(0, 16)] as const))),
    freshLaws: Object.fromEntries(await Promise.all(FRESH.map(async (l) => [l.id, (await readLaw(l)).hash.slice(0, 16)] as const))),
  };
}

async function assertFrozen() {
  const frozen = JSON.parse(await readFile(FROZEN, "utf8")) as Awaited<ReturnType<typeof setup>> & { frozenAt: string };
  const now = await setup();
  const { frozenAt: _at, ...was } = frozen;
  void _at;
  if (JSON.stringify(was) !== JSON.stringify(now)) throw new Error(`The setup changed since ${frozen.frozenAt} (bench/compiler/round2/FROZEN.json). Paid runs use the frozen setup only.`);
}

type Draft = { law: LawSpec; fresh: boolean; n: number; c: Compilation };

async function compileDrafts(live: boolean): Promise<Draft[]> {
  if (live) await assertFrozen();
  const client = live ? liveClient() : null;
  const spent = { usd: 0 };
  const out: Draft[] = [];
  const roundOneAnswers = join(BENCH, "answers");
  for (const [fresh, laws] of [[false, LAWS], [true, FRESH]] as const) for (const law of laws) {
    const { text } = await readLaw(law);
    for (let n = 1; n <= DRAFTS.length; n += 1) {
      const variant = DRAFTS[n - 1];
      const roundOne = !fresh && n <= 2;
      // Round-one drafts are only ever read (never paid for again).
      const store = roundOne ? { answers: roundOneAnswers, ledgerDir: join(DATA_DIR, "compiler"), capUsd: 0 } : STORE;
      const name = draftName(law, n, fresh);
      const c = await compileLaw(law.id, text, law.file, variant, MODEL, asker(name, MODEL, variant, text, roundOne ? null : client, spent, store));
      out.push({ law, fresh, n, c });
      if (live && !roundOne) console.log(`${name}: ${c.final.parsed ? "parsed" : "NOT PARSED"} · rounds ${c.rounds} · $${spent.usd.toFixed(4)} this run`);
    }
  }
  if (live) console.log(`this run $${spent.usd.toFixed(4)} · round-two ledger $${(await spentSoFar(STORE.ledgerDir)).toFixed(4)} of $${STORE.capUsd}`);
  return out;
}

const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const passes = (c: Compilation) => c.final.parsed && !c.final.wordMisses.length && !c.final.shape.length;

type LawRow = {
  lawId: string; fresh: boolean; hand?: string; usable: number; situations: number;
  roundOneShare: number | null; roundOneSame: boolean | null; meanPairShare: number; unanimous: number; majority: number;
  split: number; z3Listed: number; z3Complete: boolean; handShareA: number | null; handShareMajority: number | null; splitExamples: string[];
};

async function report(only?: string[]) {
  const drafts = await compileDrafts(false);
  const rows: LawRow[] = [];
  try {
    for (const law of [...LAWS, ...FRESH].filter((l) => !only || only.includes(l.id))) {
      const mine = drafts.filter((d) => d.law.id === law.id);
      const fresh = mine[0].fresh;
      const rules = mine.filter((d) => passes(d.c) && d.c.rule).map((d) => d.c.rule as LogicRule);
      const hand = law.hand ? loadLogicRule(law.hand as LogicRuleId).rule : null;
      const spaceRules = hand ? [...rules, hand] : rules;
      const space = allSituations(spaceRules);
      const v = vote(rules, space);
      const z = rules.length ? await z3Splits(rules, SPLIT_LIST_MAX, spaceRules) : { listed: [], complete: true };
      if (rules.length) sameSplits(v.split, z);
      const [d1, d2] = [mine[0]?.c.rule, mine[1]?.c.rule];
      const ab = !fresh && d1 && d2 ? await compareRules(d1, d2) : null;
      rows.push({
        lawId: law.id, fresh, hand: law.hand, usable: rules.length, situations: space.length,
        roundOneShare: !fresh && d1 && d2 ? share(d1, d2, space) : null, roundOneSame: ab ? ab.same : null,
        meanPairShare: v.meanPairShare, unanimous: v.unanimous, majority: v.majority, split: v.split.length,
        z3Listed: z.listed.length, z3Complete: z.complete,
        handShareA: hand && d1 ? share(d1, hand, space) : null, handShareMajority: hand ? majorityShare(v, hand, space) : null,
        splitExamples: v.split.slice(0, 3).map(situationWords),
      });
      console.log(`${law.id}: ${rules.length} usable drafts · ${space.length} situations · pair share ${pct(v.meanPairShare)} · majority ${v.majority} · split ${v.split.length} (Z3 listed ${z.listed.length}${z.complete ? ", none left" : ""})`);
    }
  } finally {
    await closeZ3();
  }
  const spent = await spentSoFar(STORE.ledgerDir);
  await writeFile(join(R2, "results.json"), `${JSON.stringify({ spentUsd: Number(spent.toFixed(6)), rows }, null, 2)}\n`);
  await writeFile(join(R2, "REPORT.md"), reportText(rows, spent));
  console.log(reportText(rows, spent).split("\n## ")[0]);
}

function reportText(rows: LawRow[], spent: number): string {
  const L = ["# Law compiler, round two — results (generated by `npx tsx scripts/compile-round2.ts report`, $0 from saved answers)", ""];
  L.push(`Five drafts per law (instructions A, B, A, B, A on ${MODEL}). A draft is usable when it parsed and passed the word and shape checks. A situation is one made-up student, one consequence and one school year (all the vocabulary allows). "Share" = the part of all situations where two drafts give the same answer. "Majority" = situations where at least 3 of the usable drafts give the same answer. "Split" = no answer has a majority; Z3 listed each split situation one by one and plain code listed them too (the two lists must match, or the report is not written).`, "");
  L.push(`Round-two spend: $${spent.toFixed(4)} of $0.30 (own ledger $DATA_DIR/compiler-2).`, "");
  L.push("## Round one and round two side by side (the 11 round-one laws)", "", "| law | round one: A = B everywhere? | round one: share A vs B | round two: usable drafts | mean share over all pairs | majority | split (Z3 listed) | hand rule: share with draft A → with the majority |", "|---|---|---|---|---|---|---|---|");
  for (const r of rows.filter((x) => !x.fresh)) L.push(`| ${r.lawId} | ${r.roundOneSame ? "yes" : "no"} | ${r.roundOneShare === null ? "—" : pct(r.roundOneShare)} | ${r.usable} of 5 | ${pct(r.meanPairShare)} | ${pct(r.majority / r.situations)} | ${r.split} (${r.z3Listed}${r.z3Complete ? "" : "+"}) | ${r.handShareA === null ? "no hand rule" : `${pct(r.handShareA)} → ${pct(r.handShareMajority!)}`} |`);
  L.push("", "## The fresh set (8 laws the compiler had never seen; read on the official sites on Nov 29, 2026; compiled once)", "", "| law | usable drafts | situations | mean share over all pairs | all five agree | majority | split (Z3 listed) |", "|---|---|---|---|---|---|---|");
  for (const r of rows.filter((x) => x.fresh)) L.push(`| ${r.lawId} | ${r.usable} of 5 | ${r.situations} | ${pct(r.meanPairShare)} | ${pct(r.unanimous / r.situations)} | ${pct(r.majority / r.situations)} | ${r.split} (${r.z3Listed}${r.z3Complete ? "" : "+"}) |`);
  L.push("", "## Split situations (first three per law)", "");
  for (const r of rows) if (r.splitExamples.length) L.push(`- ${r.lawId}: ${r.splitExamples.join(" · ")}`);
  return `${L.join("\n")}\n`;
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  await mkdir(R2, { recursive: true });
  if (command === "freeze") { await writeFile(FROZEN, `${JSON.stringify({ frozenAt: new Date().toISOString(), ...(await setup()) }, null, 2)}\n`); console.log("frozen"); return; }
  if (command === "compile") { await compileDrafts(args.includes("--live")); return; }
  if (command === "report") { await report(args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : undefined); return; }
  console.log("usage: compile-round2.ts freeze | compile [--live] | report");
}

if (process.argv[1]?.endsWith("scripts/compile-round2.ts")) main().catch(async (e) => {
  console.error(e);
  await closeZ3();
  process.exitCode = 1;
});

export { draftName };
