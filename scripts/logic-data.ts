import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { quoteInText } from "@/engine/bench/baseline";
import { readCurrentDocLinks } from "@/engine/current-picks";
import { linkedSchools } from "@/engine/doc-schools";
import type { Context } from "@/engine/logic/check";
import type { LogicRuleId } from "@/engine/logic/rule";
import { shortlist } from "@/engine/retrieve";
import { loadCard } from "@/engine/card-files";
import { readSchoolList } from "@/engine/schools";
import type { School } from "@/lib/schema";
import { DATA_DIR, readPages, readPublished, type Page } from "@/scripts/baseline-data";
import { parseKeyCsv, parseLabels, readLevels, type KeyLabel, type Level } from "@/scripts/bench";

// Inputs for the logic check (prompts/logic-check-claude.md step 6): bench passages (practice "dev" or hidden
// "frozen") and today's clear/possible published findings, each with the known facts (school year, grade span).

export type LogicSet = { set: string; rule: LogicRuleId; cardId: string; benchDir: string; dataDir: string; predictions: string };

export const LOGIC_SETS: LogicSet[] = [
  { set: "ca-recess-hidden-100", rule: "ca-recess", cardId: "recess-punishment", benchDir: "bench", dataDir: DATA_DIR, predictions: join(DATA_DIR, "bench-predictions.jsonl") },
  { set: "il", rule: "il-recess", cardId: "il-recess", benchDir: "bench/il", dataDir: join(DATA_DIR, "states/il"), predictions: join(DATA_DIR, "states/il/bench-predictions.jsonl") },
  { set: "defiance", rule: "ca-defiance", cardId: "defiance-suspension", benchDir: "bench/defiance", dataDir: DATA_DIR, predictions: join(DATA_DIR, "bench-predictions.jsonl") },
  { set: "defiance2", rule: "ca-defiance", cardId: "defiance-suspension", benchDir: "bench/defiance2", dataDir: DATA_DIR, predictions: join(DATA_DIR, "bench-predictions.jsonl") },
  { set: "mn2", rule: "mn-recess", cardId: "mn-recess", benchDir: "bench/mn2", dataDir: join(DATA_DIR, "states/mn"), predictions: join(DATA_DIR, "states/mn/bench-predictions.jsonl") },
];

const CARD_TO_RULE: Record<string, LogicRuleId> = { "recess-punishment": "ca-recess", "defiance-suspension": "ca-defiance", "il-recess": "il-recess", "mn-recess": "mn-recess", "ok-recess": "ok-recess" };

/** Which published findings each state's logic check covers: CA and IL every clear or possible finding; MN and OK (added
 * Dec 1, 2026, prompts/four-states-api-claude.md) only their clear findings, the ones both blind census readers confirmed. */
const LIVE_LEVELS: Record<"CA" | "IL" | "MN" | "OK", readonly string[]> = { CA: ["clear", "possible"], IL: ["clear", "possible"], MN: ["clear"], OK: ["clear"] };

export type Item = {
  key: string;
  kind: "bench" | "live" | "census";
  set: string;
  split: "dev" | "frozen" | "live" | "census";
  rule: LogicRuleId;
  cardId: string;
  dataDir: string;
  passageId: string;
  docId: string;
  page: number;
  text: string;
  today: Level | null;
  labels: Record<string, KeyLabel>;
  ctx: Context;
  findingIds: string[];
  quote?: string;
};

const GRADE_WORD: Record<string, number> = { PK: -1, EC: -1, P: -1, TK: -1, K: 0 };
const gradeNum = (g: string) => (g.toUpperCase() in GRADE_WORD ? GRADE_WORD[g.toUpperCase()] : Number.isFinite(Number(g)) ? Number(g) : null);

/** The grade span of a set of schools (null when unknown). */
export function gradeSpan(schools: School[]): [number, number] | null {
  const lows = schools.map((s) => gradeNum(s.gradeLow)).filter((n): n is number => n !== null);
  const highs = schools.map((s) => gradeNum(s.gradeHigh)).filter((n): n is number => n !== null);
  return lows.length && highs.length ? [Math.max(-1, Math.min(...lows)), Math.min(12, Math.max(...highs))] : null;
}

/** "2025-26" → 2025; null when unknown. */
export const startYear = (schoolYear: string | null | undefined) => (schoolYear && /^\d{4}/.test(schoolYear) ? Number(schoolYear.slice(0, 4)) : null);

type DocRow = { id: string; schoolYear?: string | null; title: string; url: string; cds?: string | null; districtCds?: string | null; scope?: string };

export async function readDocs(dataDir: string): Promise<Map<string, DocRow>> {
  const out = new Map<string, DocRow>();
  for (const file of ["documents.jsonl", "manual/documents.jsonl"]) {
    try {
      for (const line of (await readFile(join(dataDir, file), "utf8")).split(/\r?\n/).filter(Boolean)) {
        const d = JSON.parse(line) as DocRow;
        out.set(d.id, d);
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  return out;
}

/** Known facts for one handbook: its school year and the grade span of the schools it is linked to. */
async function contextReader(dataDir: string) {
  const [docs, links, schools] = await Promise.all([readDocs(dataDir), readCurrentDocLinks(dataDir), readSchoolList(dataDir)]);
  const byCds = new Map((schools ?? []).map((s) => [s.cds, s] as const));
  return {
    docs,
    byCds,
    forDoc(docId: string, cds?: string): Context {
      const doc = docs.get(docId);
      let linked = cds && byCds.has(cds) ? [byCds.get(cds)!] : linkedSchools((links ?? []).filter((l) => l.docId === docId), byCds);
      // No saved link: the handbook's own school, else every school in its district.
      if (!linked.length && doc?.cds && byCds.has(doc.cds)) linked = [byCds.get(doc.cds)!];
      if (!linked.length && doc?.districtCds) linked = (schools ?? []).filter((s) => s.districtCds === doc.districtCds);
      return { schoolYear: startYear(doc?.schoolYear), schoolGrades: gradeSpan(linked) };
    },
  };
}

async function readKeys(benchDir: string): Promise<Array<{ name: string; key: Map<string, KeyLabel> }>> {
  const files = (await readdir(benchDir)).filter((name) => /^labels-[\w-]+\.csv$/.test(name)).sort();
  const keyId = (name: string) => name.slice("labels-".length, -".csv".length).replace(/^dev-/, "");
  return Promise.all([...new Set(files.map(keyId))].map(async (name) => {
    const csvs = await Promise.all(files.filter((f) => keyId(f) === name).map((f) => readFile(join(benchDir, f), "utf8")));
    return { name, key: new Map(csvs.flatMap((csv) => [...parseKeyCsv(csv)])) };
  }));
}

/** Bench passages of one split. "dev" = practice (tuning allowed); "frozen" = hidden (one frozen run only). */
export async function benchItems(spec: LogicSet, split: "dev" | "frozen"): Promise<Item[]> {
  const benchDir = join(process.cwd(), spec.benchDir);
  const [rows, splitIds, levels, keys, ctx] = await Promise.all([
    readFile(join(benchDir, "to-label.csv"), "utf8").then(parseLabels),
    readFile(join(benchDir, "split.json"), "utf8").then((t) => JSON.parse(t) as { dev: string[]; frozen: string[] }),
    readFile(spec.predictions, "utf8").then(readLevels),
    readKeys(benchDir),
    contextReader(spec.dataDir),
  ]);
  const byId = new Map(rows.map((r) => [r.passageId, r] as const));
  return splitIds[split].map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => Boolean(r)).map((r) => ({
    key: `${spec.set}:${r.passageId}`, kind: "bench", set: spec.set, split, rule: spec.rule, cardId: spec.cardId, dataDir: spec.dataDir,
    passageId: r.passageId, docId: r.docId, page: r.page, text: r.text, today: levels.get(r.passageId) ?? null,
    labels: Object.fromEntries(keys.flatMap(({ name, key }) => (key.has(r.passageId) ? [[name, key.get(r.passageId)!]] : []))),
    ctx: ctx.forDoc(r.docId), findingIds: [],
  }));
}

/** Today's clear/possible published findings (CA + IL), one item per handbook page and rule, with the engine's passage. */
export async function liveItems(): Promise<{ items: Item[]; missing: string[] }> {
  const items: Item[] = [];
  const missing: string[] = [];
  for (const state of ["CA", "IL", "MN", "OK"] as const) {
    const published = await readPublished(state);
    const dataDir = state === "CA" ? DATA_DIR : join(DATA_DIR, `states/${state.toLowerCase()}`);
    const ctx = await contextReader(dataDir);
    const groups = new Map<string, typeof published.findings>();
    for (const f of published.findings.filter((x) => LIVE_LEVELS[state].includes(x.level))) {
      const k = `${f.ruleId}:${f.docId}:p${f.page}`;
      groups.set(k, [...(groups.get(k) ?? []), f]);
    }
    const pagesCache = new Map<string, Page[] | null>();
    for (const [k, fs] of groups) {
      const f = fs[0];
      const rule = CARD_TO_RULE[f.ruleId];
      if (!rule) { missing.push(`${k}: no logic rule for card ${f.ruleId}`); continue; }
      if (!pagesCache.has(f.docId)) pagesCache.set(f.docId, await readPages(published.textDir, f.docId));
      const page = pagesCache.get(f.docId)?.find((p) => p.page === f.page);
      if (!page) { missing.push(`${k}: page text not saved`); continue; }
      const card = await loadCard(f.ruleId);
      const passage = shortlist({ docId: f.docId, page: f.page, text: page.text } as Parameters<typeof shortlist>[0], card).find((p) => quoteInText(f.quote, p.text));
      if (!passage) { missing.push(`${k}: no shortlisted passage holds the quote`); continue; }
      const level = fs.some((x) => x.level === "clear") ? "clear" : "possible";
      // The school's own grades when every finding is from one school; else the span of all schools named.
      const schools = [...new Set(fs.map((x) => x.cds))].map((c) => ctx.byCds.get(c)).filter((s): s is School => Boolean(s));
      const doc = published.docs.get(f.docId);
      items.push({
        key: `live:${k}`, kind: "live", set: `live-${state.toLowerCase()}`, split: "live", rule, cardId: f.ruleId, dataDir,
        passageId: k, docId: f.docId, page: f.page, text: passage.text, today: level, labels: {},
        ctx: { schoolYear: startYear(doc?.schoolYear), schoolGrades: gradeSpan(schools) },
        findingIds: [...new Set(fs.map((x) => `${x.cds}:${x.docId}:${x.ruleId}:p${x.page}`))].sort(), quote: f.quote,
      });
    }
  }
  return { items, missing };
}
