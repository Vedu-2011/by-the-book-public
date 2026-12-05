import type { HandbookRule } from "@/engine/logic/facts";
import type { LogicRule, WorldCond } from "@/engine/logic/rule";
import { BEHAVIORS, GRADE_BANDS, GRADE_MAX, GRADE_MIN, type Behavior, type Consequence, type Force, type Reason } from "@/engine/logic/vocab";

// The exhaustive checker (plain TypeScript, no AI). For every way the facts the handbook leaves open could be filled
// (the "unknowns"), it asks: is there a made-up student the handbook rule reaches for whom the law does not allow
// what the handbook says happens? Yes in every case = clear; in some = possible; in none = none.
// engine/logic/z3check.ts answers the same question with an SMT solver; the two must agree.

export type Verdict = "clear" | "possible" | "none";

/** One way to fill what the handbook leaves open. */
export type Unknowns = { force: Force; reasons: Reason[]; band: readonly [number, number]; year: number; meanings: Record<string, boolean> };
/** One made-up student. */
export type Student = { grade: number; behavior: Behavior; consent: boolean; specialEd: boolean; iep: boolean; choice: boolean };
/** Known facts about the school, from the school list and the handbook file (never from the AI). */
export type Context = { schoolYear: number | null; schoolGrades?: readonly [number, number] | null };

export const FORCE_UNKNOWN: Force[] = ["allowed", "defines_only"];
/** When no reason is stated, the rule could be for ordinary misbehavior, a safety threat, or a medical reason. */
export const REASON_UNKNOWN: Reason[][] = [["misbehavior"], ["safety_threat"], ["medical"]];
const ACTING: ReadonlySet<Force> = new Set(["required", "allowed"]);

/** The unknown dimensions of one handbook rule, each with the values the checker tries. */
export function unknownDims(rule: LogicRule, hr: HandbookRule, ctx: Context) {
  const [ylo, yhi] = rule.covered.unknownYears;
  const relevant = relevantMeanings(rule, hr);
  return {
    force: hr.forces.length ? hr.forces : FORCE_UNKNOWN,
    reasons: hr.reasons.length ? [hr.reasons] : REASON_UNKNOWN,
    // Grades the handbook rule names; else the school's own grade span; else every band is tried.
    band: (hr.grades ? [hr.grades] : ctx.schoolGrades ? [ctx.schoolGrades] : [...GRADE_BANDS]) as Array<readonly [number, number]>,
    year: ctx.schoolYear !== null ? [ctx.schoolYear] : Array.from({ length: yhi - ylo + 1 }, (_, i) => ylo + i),
    meanings: relevant,
    stated: { force: hr.forces.length > 0, reasons: hr.reasons.length > 0, band: hr.grades !== null, year: ctx.schoolYear !== null },
  };
}

/** Open questions of meaning that can change this handbook rule's answer (action ones only if the consequence is named). */
export function relevantMeanings(rule: LogicRule, hr: HandbookRule): string[] {
  return rule.meanings.filter((m) => {
    if (m.action) return hr.consequences.includes(m.action.from);
    if (hr.conditions.some((k) => rule.conditionMeans[k]?.meaning === m.id)) return true;
    return rule.forbids.some((c) => c.unless.some((u) => u.when.some((w) => w.meaning === m.id)));
  }).map((m) => m.id);
}

export function* allUnknowns(rule: LogicRule, hr: HandbookRule, ctx: Context): Generator<Unknowns> {
  const d = unknownDims(rule, hr, ctx);
  const n = d.meanings.length;
  for (const force of d.force) for (const reasons of d.reasons) for (const band of d.band) for (const year of d.year) {
    for (let mask = 0; mask < 1 << n; mask += 1) {
      yield { force, reasons, band, year, meanings: Object.fromEntries(d.meanings.map((id, i) => [id, Boolean(mask & (1 << i))])) };
    }
  }
}

/** Does the student fact hold? (`meaning` needs that open question answered yes in this case.) */
export function holds(cond: WorldCond, s: Student, u: Unknowns): boolean {
  if (cond.behavior && !cond.behavior.includes(s.behavior)) return false;
  if (cond.consent !== undefined && s.consent !== cond.consent) return false;
  if (cond.specialEd !== undefined && s.specialEd !== cond.specialEd) return false;
  if (cond.iep !== undefined && s.iep !== cond.iep) return false;
  if (cond.choice !== undefined && s.choice !== cond.choice) return false;
  if (cond.meaning !== undefined && u.meanings[cond.meaning] !== true) return false;
  return true;
}

const inRange = (n: number, r?: readonly [number, number]) => !r || (n >= r[0] && n <= r[1]);

/** What the handbook's consequence counts as under the law in this case (itself, plus any open meaning answered yes). */
export function effectiveActions(rule: LogicRule, c: Consequence, s: Student, u: Unknowns): Consequence[] {
  const out: Consequence[] = [c];
  for (const m of rule.meanings) {
    if (!m.action || m.action.from !== c || u.meanings[m.id] !== true) continue;
    if (m.action.notWhen && holds(m.action.notWhen, s, u)) continue;
    out.push(m.action.as);
  }
  return out;
}

/** The handbook rule reaches this student (its reasons, grades and its own stated limits). */
export function reaches(rule: LogicRule, hr: HandbookRule, s: Student, u: Unknowns): boolean {
  if (!inRange(s.grade, u.band)) return false;
  const behaviors = new Set(u.reasons.flatMap((r) => rule.reasonMeans[r] ?? []));
  if (!behaviors.has(s.behavior)) return false;
  return hr.conditions.every((k) => holds(rule.conditionMeans[k] ?? {}, s, u));
}

/** The law clause that does not allow this (first match), or null. */
export function forbiddingClause(rule: LogicRule, c: Consequence, s: Student, u: Unknowns) {
  if (!inRange(s.grade, rule.covered.grades) || !inRange(u.year, rule.covered.years)) return null;
  const actions = effectiveActions(rule, c, s, u);
  for (const clause of rule.forbids) {
    if (!actions.includes(clause.action) || !clause.behaviors.includes(s.behavior)) continue;
    if (!inRange(s.grade, clause.grades) || !inRange(u.year, clause.years)) continue;
    if (clause.unless.some((ex) => ex.when.some((w) => holds(w, s, u)))) continue;
    return clause;
  }
  return null;
}

/** Grades in the order a test case prefers them (a young elementary student first). */
const GRADE_ORDER = [3, 2, 4, 1, 5, 0, -1, 6, 7, 8, 9, 10, 11, 12].filter((g) => g >= GRADE_MIN && g <= GRADE_MAX);

/** Whether a yes/no student fact is ever looked at by this rule (if not, only "no" is tried). */
export function usesFlag(rule: LogicRule, flag: "consent" | "specialEd" | "iep" | "choice") {
  const conds: WorldCond[] = [...Object.values(rule.conditionMeans), ...rule.forbids.flatMap((c) => c.unless.flatMap((x) => x.when)), ...rule.meanings.flatMap((m) => (m.action?.notWhen ? [m.action.notWhen] : []))];
  return conds.some((c) => c[flag] !== undefined);
}

export function* students(rule: LogicRule): Generator<Student> {
  const flags = (f: "consent" | "specialEd" | "iep" | "choice") => (usesFlag(rule, f) ? [false, true] : [false]);
  for (const grade of GRADE_ORDER) for (const behavior of BEHAVIORS) for (const consent of flags("consent"))
    for (const specialEd of flags("specialEd")) for (const iep of flags("iep")) for (const choice of flags("choice")) {
      yield { grade, behavior, consent, specialEd, iep, choice };
    }
}

export type Witness = { u: Unknowns; s: Student; consequence: Consequence; clauseId: string };

/** The first (simplest) student and consequence in conflict for this way of filling the unknowns, or null. */
export function witnessFor(rule: LogicRule, hr: HandbookRule, u: Unknowns): Witness | null {
  if (!ACTING.has(u.force)) return null;
  for (const s of students(rule)) {
    if (!reaches(rule, hr, s, u)) continue;
    for (const c of hr.consequences) {
      const clause = forbiddingClause(rule, c, s, u);
      if (clause) return { u, s, consequence: c, clauseId: clause.id };
    }
  }
  return null;
}

export type RuleResult = { verdict: Verdict; cases: number; conflictCases: number; witness: Witness | null; deciding: string[]; decidingSet: string[] };

/** One handbook rule: try every way to fill its unknowns. */
export function checkHandbookRule(rule: LogicRule, hr: HandbookRule, ctx: Context): RuleResult {
  if (hr.consequences.length === 0) return { verdict: "none", cases: 0, conflictCases: 0, witness: null, deciding: [], decidingSet: [] };
  const results: Array<{ u: Unknowns; w: Witness | null }> = [];
  for (const u of allUnknowns(rule, hr, ctx)) results.push({ u, w: witnessFor(rule, hr, u) });
  const conflictCases = results.filter((r) => r.w).length;
  const verdict: Verdict = conflictCases === 0 ? "none" : conflictCases === results.length ? "clear" : "possible";
  return { verdict, cases: results.length, conflictCases, witness: results.find((r) => r.w)?.w ?? null, deciding: verdict === "possible" ? decidingDims(results) : [], decidingSet: verdict === "possible" ? smallestDecidingSet(results) : [] };
}

const DIMS = ["force", "reasons", "band", "year"] as const;
const keyOf = (u: Unknowns, skip: string) => JSON.stringify([...DIMS.filter((d) => d !== skip).map((d) => u[d]), Object.entries(u.meanings).filter(([k]) => k !== skip)]);

/** The unknowns whose answer alone changes the verdict somewhere (the missing facts that decide it). */
export function decidingDims(results: Array<{ u: Unknowns; w: Witness | null }>): string[] {
  const names = [...DIMS, ...Object.keys(results[0]?.u.meanings ?? {})];
  return names.filter((name) => {
    const groups = new Map<string, Set<boolean>>();
    for (const r of results) {
      const k = keyOf(r.u, name);
      groups.set(k, (groups.get(k) ?? new Set()).add(Boolean(r.w)));
    }
    return [...groups.values()].some((set) => set.size === 2);
  });
}

const dimValue = (u: Unknowns, name: string) => JSON.stringify((DIMS as readonly string[]).includes(name) ? u[name as (typeof DIMS)[number]] : u.meanings[name]);

/**
 * The smallest set of unknown facts that, once known, settles the answer: for every way those facts could turn out,
 * the rest no longer matters (all conflict or none). Ties keep the first set in a fixed order.
 */
export function smallestDecidingSet(results: Array<{ u: Unknowns; w: Witness | null }>): string[] {
  const names = [...DIMS, ...Object.keys(results[0]?.u.meanings ?? {})].filter((n) => new Set(results.map((r) => dimValue(r.u, n))).size > 1);
  for (let size = 1; size <= names.length; size += 1) {
    for (const set of subsets(names, size)) {
      const groups = new Map<string, Set<boolean>>();
      for (const r of results) {
        const k = set.map((n) => dimValue(r.u, n)).join("|");
        groups.set(k, (groups.get(k) ?? new Set()).add(Boolean(r.w)));
      }
      if ([...groups.values()].every((g) => g.size === 1)) return set;
    }
  }
  return names;
}

function* subsets<T>(items: T[], size: number, start = 0): Generator<T[]> {
  if (size === 0) { yield []; return; }
  for (let i = start; i <= items.length - size; i += 1) for (const rest of subsets(items, size - 1, i + 1)) yield [items[i], ...rest];
}

const RANK: Record<Verdict, number> = { none: 0, possible: 1, clear: 2 };

/** A whole passage: the strongest verdict over its handbook rules. */
export function checkPassage(rule: LogicRule, rules: HandbookRule[], ctx: Context): { verdict: Verdict; best: number; results: RuleResult[] } {
  const results = rules.map((hr) => checkHandbookRule(rule, hr, ctx));
  let best = -1;
  results.forEach((r, i) => { if (best < 0 || RANK[r.verdict] > RANK[results[best].verdict]) best = i; });
  return { verdict: best < 0 ? "none" : results[best].verdict, best, results };
}

export const strongest = (a: Verdict, b: Verdict): Verdict => (RANK[a] >= RANK[b] ? a : b);
