import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Verdict } from "@/engine/logic/check";
import { bothVote } from "@/engine/logic/consensus";
import { passageVersion } from "@/engine/reader";
import type { Check } from "@/lib/schema/logic";
import { readPublished } from "@/scripts/baseline-data";
import { liveItems } from "@/scripts/logic-data";

// `npx tsx scripts/logic.ts consensus` → public-data/live/logic/consensus.json (prompts/compiler-claude.md A2).
// Every published finding group (one handbook page and rule) with today's answer, the logic check's answer and the
// rule's answer (engine/logic/consensus.ts). It reads the findings as they are published right now, so it is safe to
// run again after they change: a group whose passage no longer matches its check file counts as "not read".
// It changes nothing on the site.

const CHECK_DIR = join(process.cwd(), "public-data/live/logic");
export const CONSENSUS_FILE = join(CHECK_DIR, "consensus.json");

export type ConsensusGroup = {
  state: "CA" | "IL"; ruleId: string; docId: string; page: number; findingIds: string[];
  today: Verdict; logic: Verdict | null; both: Verdict | null; why?: string;
};

async function readChecks(): Promise<Map<string, Check>> {
  const out = new Map<string, Check>();
  for (const name of (await readdir(CHECK_DIR)).filter((n) => n.endsWith(".json") && n !== "consensus.json")) {
    const c = JSON.parse(await readFile(join(CHECK_DIR, name), "utf8")) as Check;
    out.set(`${c.cardId}:${c.doc.id}:p${c.page}`, c);
  }
  return out;
}

export async function consensus() {
  const checks = await readChecks();
  const live = await liveItems();
  const passageHash = new Map(live.items.map((i) => [i.passageId, passageVersion(i.text)] as const));
  const groups: ConsensusGroup[] = [];
  for (const state of ["CA", "IL"] as const) {
    const published = await readPublished(state);
    const byKey = new Map<string, typeof published.findings>();
    for (const f of published.findings.filter((x) => x.level === "clear" || x.level === "possible")) {
      const k = `${f.ruleId}:${f.docId}:p${f.page}`;
      byKey.set(k, [...(byKey.get(k) ?? []), f]);
    }
    for (const [k, fs] of [...byKey].sort(([a], [b]) => a.localeCompare(b))) {
      const today: Verdict = fs.some((x) => x.level === "clear") ? "clear" : "possible";
      const check = checks.get(k);
      const hash = passageHash.get(k);
      let logic: Verdict | null = null;
      let why: string | undefined;
      if (!check) why = "no check file for this page and rule";
      else if (!hash) why = "the passage could not be rebuilt from the saved text";
      else if (hash !== check.passage.hash) why = "the published passage changed since the logic check read it";
      else logic = check.verdict;
      groups.push({
        state, ruleId: fs[0].ruleId, docId: fs[0].docId, page: fs[0].page,
        findingIds: [...new Set(fs.map((x) => `${x.cds}:${x.docId}:${x.ruleId}:p${x.page}`))].sort(),
        today, logic, both: logic ? bothVote(today, logic) : null, ...(why ? { why } : {}),
      });
    }
  }
  const totals = [...new Set(groups.map((g) => `${g.state}|${g.ruleId}`))].sort().map((sr) => {
    const [state, ruleId] = sr.split("|");
    const mine = groups.filter((g) => g.state === state && g.ruleId === ruleId);
    const handbooks = (pick: (g: ConsensusGroup) => boolean) => new Set(mine.filter(pick).map((g) => g.docId)).size;
    const count = (pick: (g: ConsensusGroup) => boolean) => mine.filter(pick).length;
    return {
      state, ruleId, groups: mine.length, notRead: count((g) => g.logic === null),
      handbooksClearToday: handbooks((g) => g.today === "clear"),
      handbooksClearBoth: handbooks((g) => g.both === "clear"),
      handbooksClearOrPossibleBoth: handbooks((g) => g.both === "clear" || g.both === "possible"),
      today: { clear: count((g) => g.today === "clear"), possible: count((g) => g.today === "possible") },
      logic: { clear: count((g) => g.logic === "clear"), possible: count((g) => g.logic === "possible"), none: count((g) => g.logic === "none") },
      both: { clear: count((g) => g.both === "clear"), possible: count((g) => g.both === "possible"), none: count((g) => g.both === "none") },
    };
  });
  const out = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    rule: "clear = both paths say clear; possible = at least one path says clear, or both say possible; none = everything else (one possible and one none is none)",
    note: "Measured beside the site, not shown on it. Fixed after the per-path results were known; confirmed or thrown out on the census set.",
    totals,
    groups,
  };
  await writeFile(CONSENSUS_FILE, `${JSON.stringify(out, null, 2)}\n`);
  for (const t of totals) {
    console.log(`${t.state} ${t.ruleId}: ${t.groups} groups (${t.notRead} not read) · handbooks with a clear finding: today ${t.handbooksClearToday}, both ${t.handbooksClearBoth} · both: clear ${t.both.clear} possible ${t.both.possible} none ${t.both.none}`);
  }
  console.log(`→ ${CONSENSUS_FILE}`);
  return out;
}
