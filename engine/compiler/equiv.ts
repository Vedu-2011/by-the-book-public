import { forbiddingClause, type Student, type Unknowns } from "@/engine/logic/check";
import type { LogicRule, WorldCond } from "@/engine/logic/rule";
import { satisfiable } from "@/engine/logic/z3check";
import { BEHAVIORS, CONSEQUENCES, GRADE_MAX, GRADE_MIN, gradeName, type Consequence } from "@/engine/logic/vocab";

// Do two rules give the same answer for every situation in the vocabulary? (docs/COMPILER.md B2 c, d; B5)
// A situation = one made-up student (grade, what they did, the yes/no facts), what a handbook does to them
// (a consequence) and the school year. For each rule the answer is one of three:
//   always   = the law does not allow it, however its open questions are answered
//   sometimes = it depends on an open question
//   never    = the law allows it
// Answers are compared, not open-question ids, so two rules may name their questions differently.
// Z3 answers "is there a situation where they differ?"; plain code lists those situations. The two must agree.

export type Status = "always" | "sometimes" | "never";
export type Situation = { consequence: Consequence; student: Student; year: number };
export type Difference = Situation & { a: Status; b: Status };

const FLAGS = ["consent", "specialEd", "iep", "choice"] as const;
export const YEAR_MIN = 2000;
export const YEAR_MAX = 2099;

/** Whether the law part of a rule (its exceptions, or an open question's "not when") looks at a yes/no pupil fact. */
export function lawUsesFlag(rule: LogicRule, flag: (typeof FLAGS)[number]): boolean {
  const conds: WorldCond[] = [...rule.forbids.flatMap((c) => c.unless.flatMap((x) => x.when)), ...rule.meanings.flatMap((m) => (m.action?.notWhen ? [m.action.notWhen] : []))];
  return conds.some((c) => c[flag] !== undefined);
}

/** The open questions that can change the law's answer (used in an exception, or turning one consequence into another). */
export function lawMeanings(rule: LogicRule): string[] {
  const inUnless = new Set(rule.forbids.flatMap((c) => c.unless.flatMap((u) => u.when.flatMap((w) => (w.meaning ? [w.meaning] : [])))));
  return rule.meanings.filter((m) => m.action || inUnless.has(m.id)).map((m) => m.id);
}

function* assignments(ids: string[]): Generator<Record<string, boolean>> {
  for (let mask = 0; mask < 1 << ids.length; mask += 1) yield Object.fromEntries(ids.map((id, i) => [id, Boolean(mask & (1 << i))]));
}

/** The law's answer for one situation (plain code, using the same forbiddingClause the logic check uses). */
export function status(rule: LogicRule, s: Situation): Status {
  let yes = 0;
  let n = 0;
  for (const meanings of assignments(lawMeanings(rule))) {
    const u: Unknowns = { force: "required", reasons: [], band: [GRADE_MIN, GRADE_MAX], year: s.year, meanings };
    if (forbiddingClause(rule, s.consequence, s.student, u)) yes += 1;
    n += 1;
  }
  return yes === 0 ? "never" : yes === n ? "always" : "sometimes";
}

/** The law's answer with every open question answered "no" (only the rule's plain words). */
export function coreForbids(rule: LogicRule, s: Situation): boolean {
  const u: Unknowns = { force: "required", reasons: [], band: [GRADE_MIN, GRADE_MAX], year: s.year, meanings: {} };
  return forbiddingClause(rule, s.consequence, s.student, u) !== null;
}

/** Years where either rule's answer can change, plus the ends. */
export function boundaryYears(rules: LogicRule[]): number[] {
  const out = new Set([YEAR_MIN, YEAR_MAX]);
  const add = (r?: readonly [number, number]) => { if (!r) return; for (const y of [r[0] - 1, r[0], r[1], r[1] + 1]) if (y >= YEAR_MIN && y <= YEAR_MAX) out.add(y); };
  for (const rule of rules) { add(rule.covered.years); for (const c of rule.forbids) add(c.years); }
  return [...out].sort((a, b) => a - b);
}

const GRADE_ORDER = [3, 2, 4, 1, 5, 0, -1, 6, 7, 8, 9, 10, 11, 12];

/** Every situation worth trying for these rules, simplest first. */
export function* situations(rules: LogicRule[]): Generator<Situation> {
  const used = FLAGS.filter((f) => rules.some((r) => lawUsesFlag(r, f)));
  const years = boundaryYears(rules);
  for (let mask = 0; mask < 1 << used.length; mask += 1) for (const grade of GRADE_ORDER) for (const behavior of BEHAVIORS)
    for (const consequence of CONSEQUENCES) for (const year of [...years].reverse()) {
      const on = (f: (typeof FLAGS)[number]) => used.includes(f) && Boolean(mask & (1 << used.indexOf(f)));
      yield { consequence, year, student: { grade, behavior, consent: on("consent"), specialEd: on("specialEd"), iep: on("iep"), choice: on("choice") } };
    }
}

/** Plain code: every situation where the two rules give different answers (simplest first). `core` = open questions all "no". */
export function differences(a: LogicRule, b: LogicRule, core = false): Difference[] {
  const out: Difference[] = [];
  const at = (r: LogicRule, s: Situation): Status => (core ? (coreForbids(r, s) ? "always" : "never") : status(r, s));
  for (const s of situations([a, b])) {
    const sa = at(a, s);
    const sb = at(b, s);
    if (sa !== sb) out.push({ ...s, a: sa, b: sb });
  }
  return out;
}

export type DiffGroup = { consequence: Consequence; a: Status; b: Status; flags: string; grades: number[]; behaviors: string[]; years: [number, number]; count: number };

/** Differences grouped into kinds: same consequence, same two answers, same yes/no facts. */
export function groupDifferences(diffs: Difference[]): DiffGroup[] {
  const groups = new Map<string, DiffGroup>();
  for (const d of diffs) {
    const flags = FLAGS.filter((f) => d.student[f]).join("+");
    const k = [d.consequence, d.a, d.b, flags].join("|");
    const g = groups.get(k) ?? { consequence: d.consequence, a: d.a, b: d.b, flags, grades: [], behaviors: [], years: [d.year, d.year], count: 0 };
    if (!g.grades.includes(d.student.grade)) g.grades.push(d.student.grade);
    if (!g.behaviors.includes(d.student.behavior)) g.behaviors.push(d.student.behavior);
    g.years = [Math.min(g.years[0], d.year), Math.max(g.years[1], d.year)];
    g.count += 1;
    groups.set(k, g);
  }
  return [...groups.values()].map((g) => ({ ...g, grades: [...g.grades].sort((x, y) => x - y) }));
}

const span = (gs: number[]) => {
  const parts: string[] = [];
  for (let i = 0; i < gs.length; i += 1) {
    let j = i;
    while (j + 1 < gs.length && gs[j + 1] === gs[j] + 1) j += 1;
    parts.push(i === j ? gradeName(gs[i]) : `${gradeName(gs[i])}–${gs[j] === 0 ? "K" : gs[j]}`);
    i = j;
  }
  return parts.join(", ");
};

/** One group in plain words. */
export function groupWords(g: DiffGroup): string {
  const beh = g.behaviors.length === BEHAVIORS.length ? "any behavior" : g.behaviors.join(", ");
  return `${g.consequence} · ${span(g.grades)} · ${beh}${g.flags ? ` · ${g.flags}` : ""} · years ${g.years[0]}–${g.years[1]}: ${g.a} vs ${g.b}`;
}

// ---- Z3 -------------------------------------------------------------------------------------------------------------
const num = (n: number) => (n < 0 ? `(- ${-n})` : String(n));
const or = (xs: string[]) => (xs.length === 0 ? "false" : xs.length === 1 ? xs[0] : `(or ${xs.join(" ")})`);
const and = (xs: string[]) => (xs.length === 0 ? "true" : xs.length === 1 ? xs[0] : `(and ${xs.join(" ")})`);
const not = (x: string) => `(not ${x})`;
const eq = (a: string, b: number) => `(= ${a} ${num(b)})`;
const between = (v: string, r?: readonly [number, number]) => (r ? `(and (>= ${v} ${num(r[0])}) (<= ${v} ${num(r[1])}))` : "true");
const behIn = (list: readonly string[]) => or(list.map((b) => eq("beh", BEHAVIORS.indexOf(b as (typeof BEHAVIORS)[number]))));
const isC = (c: Consequence) => eq("c", CONSEQUENCES.indexOf(c));

/** "The law does not allow it" for one rule, with its open questions fixed to one set of answers. */
function forbidsTerm(rule: LogicRule, m: Record<string, boolean>): string {
  const cond = (w: WorldCond) => and([
    ...(w.behavior ? [behIn(w.behavior)] : []),
    ...FLAGS.filter((k) => w[k] !== undefined).map((k) => (w[k] ? k : not(k))),
    ...(w.meaning !== undefined ? [m[w.meaning] ? "true" : "false"] : []),
  ]);
  const countsAs = (target: Consequence) => or([
    isC(target),
    ...rule.meanings.filter((x) => x.action && x.action.as === target && m[x.id]).map((x) => and([isC(x.action!.from), x.action!.notWhen ? not(cond(x.action!.notWhen)) : "true"])),
  ]);
  return and([
    between("grade", rule.covered.grades), between("year", rule.covered.years),
    or(rule.forbids.map((cl) => and([countsAs(cl.action), behIn(cl.behaviors), between("grade", cl.grades), between("year", cl.years), not(or(cl.unless.flatMap((ex) => ex.when.map(cond))))]))),
  ]);
}

function statusTerms(rule: LogicRule, core: boolean) {
  if (core) { const t = forbidsTerm(rule, {}); return { always: t, some: t }; }
  const terms = [...assignments(lawMeanings(rule))].map((m) => forbidsTerm(rule, m));
  return { always: and(terms), some: or(terms) };
}

/** One rule's two answers as SMT-LIB terms: "always" (forbidden whatever the open questions) and "some" (forbidden for some). */
export const statusTermsOf = (rule: LogicRule) => statusTerms(rule, false);

/** The SMT-LIB question "is there a situation where the two rules differ?" (saved so anyone can rerun it). */
export function differenceQuestion(a: LogicRule, b: LogicRule, core = false): string {
  const used = FLAGS.filter((f) => [a, b].some((r) => lawUsesFlag(r, f)));
  const ta = statusTerms(a, core);
  const tb = statusTerms(b, core);
  return [
    "(declare-const c Int)", "(declare-const grade Int)", "(declare-const beh Int)", "(declare-const year Int)",
    ...FLAGS.map((f) => `(declare-const ${f} Bool)`),
    `(assert ${and([`(>= c 0)`, `(< c ${CONSEQUENCES.length})`, between("grade", [GRADE_MIN, GRADE_MAX]), `(>= beh 0)`, `(< beh ${BEHAVIORS.length})`, between("year", [YEAR_MIN, YEAR_MAX]), ...FLAGS.filter((f) => !used.includes(f)).map(not)])})`,
    `(assert (or (not (= ${ta.always} ${tb.always})) (not (= ${ta.some} ${tb.some}))))`,
  ].join("\n");
}

export type Comparison = {
  same: boolean; z3Same: boolean; count: number; groups: DiffGroup[]; smallest: Difference[]; question: string;
  /** The looser comparison: every open question answered "no" in both rules. */
  core: { same: boolean; z3Same: boolean; count: number; groups: DiffGroup[] };
};

async function oneWay(a: LogicRule, b: LogicRule, core: boolean) {
  const diffs = differences(a, b, core);
  const question = differenceQuestion(a, b, core);
  const z3Same = !(await satisfiable(question));
  if (z3Same !== (diffs.length === 0)) throw new Error(`Z3 (${z3Same ? "same" : "differ"}) and plain code (${diffs.length} differences) disagree on ${a.id} vs ${b.id}${core ? " (core)" : ""}`);
  return { diffs, question, z3Same };
}

/** Compare two rules both ways (Z3 and plain code); throws if they disagree. */
export async function compareRules(a: LogicRule, b: LogicRule, show = 5): Promise<Comparison> {
  const strict = await oneWay(a, b, false);
  const core = await oneWay(a, b, true);
  return {
    same: strict.diffs.length === 0, z3Same: strict.z3Same, count: strict.diffs.length, groups: groupDifferences(strict.diffs),
    smallest: strict.diffs.slice(0, show), question: strict.question,
    core: { same: core.diffs.length === 0, z3Same: core.z3Same, count: core.diffs.length, groups: groupDifferences(core.diffs) },
  };
}

const FLAG_WORDS = { consent: "a parent agreed", specialEd: "has special education", iep: "has an IEP that calls for it", choice: "chose it" } as const;

/** A situation in plain words. */
export function situationWords(s: Situation): string {
  const flags = FLAGS.filter((f) => s.student[f]).map((f) => FLAG_WORDS[f]);
  return `${gradeName(s.student.grade)}, ${s.student.behavior}${flags.length ? ` (${flags.join(", ")})` : ""}, ${s.consequence}, school year ${s.year}-${String((s.year + 1) % 100).padStart(2, "0")}`;
}
