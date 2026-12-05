import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { decideRules } from "@/engine/decide/logic";
import type { Context, Verdict } from "@/engine/logic/check";
import { compareRules, groupWords } from "@/engine/compiler/equiv";
import type { LogicRule } from "@/engine/logic/rule";
import { closeZ3, z3CheckPassage } from "@/engine/logic/z3check";
import type { Check } from "@/lib/schema/logic";
import { BENCH } from "@/scripts/compile";

// `npx tsx scripts/compile.ts replay` — the law changed: a real replay (docs/COMPILER.md).
// Our saved copy of Education Code 49056 was an older text. Both texts were compiled. Here, with no AI:
//   1. Z3 lists the situations where the older and the current rule give different answers.
//   2. Both checkers (TypeScript and Z3) rerun over the saved facts of every published recess page, under each rule.
// The law's words changed; the reading was already saved as facts; only the logic runs again.

const CHECK_DIR = join(process.cwd(), "public-data/live/logic");

async function compiledRule(name: string): Promise<LogicRule> {
  const j = JSON.parse(await readFile(join(BENCH, "rules", `${name}.json`), "utf8")) as { rule: LogicRule | null };
  if (!j.rule) throw new Error(`${name} did not compile`);
  return j.rule;
}

type Row = { findingId: string; docId: string; page: number; older: Verdict; current: Verdict; olderZ3: Verdict; currentZ3: Verdict; published: Verdict };

async function rerun(older: LogicRule, current: LogicRule, checks: Check[]) {
  const input = (c: Check) => ({ rules: c.checkerInput.rules as Parameters<typeof decideRules>[1], ctx: c.checkerInput.context as Context });
  const t0 = performance.now();
  const ts = checks.map((c) => { const { rules, ctx } = input(c); return { older: decideRules(older, rules, [], [], ctx).verdict, current: decideRules(current, rules, [], [], ctx).verdict }; });
  const t1 = performance.now();
  const rows: Row[] = [];
  for (const [i, c] of checks.entries()) {
    const { rules, ctx } = input(c);
    rows.push({ findingId: c.findingId, docId: c.doc.id, page: c.page, published: c.verdict, ...ts[i], olderZ3: await z3CheckPassage(older, rules, ctx), currentZ3: await z3CheckPassage(current, rules, ctx) });
  }
  const t2 = performance.now();
  return { rows, msTs: Math.round(t1 - t0), msZ3: Math.round(t2 - t1), ms: Math.round(t2 - t0) };
}

export async function lawChangeReplay() {
  const checks: Check[] = [];
  for (const name of (await readdir(CHECK_DIR)).filter((n) => n.endsWith(".json") && n !== "consensus.json")) {
    const c = JSON.parse(await readFile(join(CHECK_DIR, name), "utf8")) as Check;
    if (c.ruleId === "ca-recess") checks.push(c);
  }
  checks.sort((a, b) => a.findingId.localeCompare(b.findingId));
  const out: { pages: number; runs: unknown[] } = { pages: checks.length, runs: [] };
  try {
    for (const variant of ["A", "B"] as const) {
      const older = await compiledRule(`ca-49056-older.${variant}`);
      const current = await compiledRule(`ca-49056.${variant}`);
      const cmp = await compareRules(older, current);
      const { rows, ms, msTs, msZ3 } = await rerun(older, current, checks);
      const agree = rows.filter((r) => r.older === r.olderZ3 && r.current === r.currentZ3).length;
      const changed = rows.filter((r) => r.older !== r.current);
      const moves = [...new Set(changed.map((r) => `${r.older} → ${r.current}`))].map((m) => `${m}: ${changed.filter((r) => `${r.older} → ${r.current}` === m).length}`);
      console.log(`instructions ${variant}: older vs current rule: ${cmp.same ? "the same answer everywhere" : `${cmp.groups.length} kinds of difference`}`);
      for (const g of cmp.groups) console.log(`  - ${groupWords(g)}`);
      console.log(`  rerun over ${rows.length} published recess pages, both checkers, no AI: ${ms} ms (TypeScript ${msTs} ms, Z3 ${msZ3} ms) · checkers agree on ${agree} of ${rows.length} · answers that change: ${changed.length} (${moves.join(", ") || "none"})`);
      for (const r of changed) console.log(`    ${r.findingId}: ${r.older} → ${r.current} (published: ${r.published})`);
      out.runs.push({ variant, differences: cmp.groups.map(groupWords), differenceCount: cmp.count, ms, msTs, msZ3, checkersAgree: agree, changed: changed.map(({ findingId, older: o, current: n, published }) => ({ findingId, older: o, current: n, published })) });
    }
  } finally {
    await closeZ3();
  }
  await writeFile(join(BENCH, "replay.json"), `${JSON.stringify(out, null, 2)}\n`);
  return out;
}
