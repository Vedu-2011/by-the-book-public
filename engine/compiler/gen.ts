import type { LogicRule, WorldCond } from "@/engine/logic/rule";
import { BEHAVIOR_WORDS, CONSEQUENCE_WORDS, GRADE_MAX, GRADE_MIN, CONSEQUENCES, gradeName, type Behavior } from "@/engine/logic/vocab";
import type { Student } from "@/engine/logic/check";
import { boundaryYears, differences, status, type Situation, type Status } from "@/engine/compiler/equiv";

// Generated test cases for a compiled rule (docs/COMPILER.md B3) and the mutation check (B2 e).
// The cases reach every rule line and every exception, with the answer allowed and not allowed. The expected answer
// comes from the rule itself, so the cases are what a person reads against the law, and what a changed rule fails.

export type TestCase = Situation & { target: string; expect: Status; sentence: string };

const noFlags = { consent: false, specialEd: false, iep: false, choice: false };
const student = (grade: number, behavior: Behavior, flags: Partial<Student> = {}): Student => ({ ...noFlags, grade, behavior, ...flags });

const pickGrade = (...ranges: Array<readonly [number, number] | undefined>) => {
  const lo = Math.max(GRADE_MIN, ...ranges.map((r) => r?.[0] ?? GRADE_MIN));
  const hi = Math.min(GRADE_MAX, ...ranges.map((r) => r?.[1] ?? GRADE_MAX));
  if (lo > hi) return null;
  return lo <= 3 && hi >= 3 ? 3 : lo;
};
const pickYear = (...ranges: Array<readonly [number, number] | undefined>) => {
  const lo = Math.max(2000, ...ranges.map((r) => r?.[0] ?? 2000));
  const hi = Math.min(2099, ...ranges.map((r) => r?.[1] ?? 2099));
  return lo > hi ? null : Math.min(hi, Math.max(lo, 2026));
};

const EXPECT_WORDS: Record<Status, string> = {
  always: "The law does not allow this.",
  sometimes: "It depends on an open question of the law's meaning.",
  never: "The law allows this.",
};

export function caseSentence(rule: LogicRule, s: Situation, expect: Status): string {
  const extra = [s.student.consent && "a parent agreed", s.student.iep && "the student's IEP calls for it", s.student.choice && "the student chose it"].filter(Boolean);
  return `A ${gradeName(s.student.grade)} student ${BEHAVIOR_WORDS[s.student.behavior]}${extra.length ? ` (${extra.join(", ")})` : ""}, in the ${s.year}-${String((s.year + 1) % 100).padStart(2, "0")} school year, and ${CONSEQUENCE_WORDS[s.consequence].replace(/^is /, "is ")}. ${EXPECT_WORDS[expect]}`;
}

const key = (s: Situation) => JSON.stringify([s.consequence, s.year, s.student]);

/** The smallest list of situations that reaches every line and exception of the rule, each with its expected answer. */
export function generateCases(rule: LogicRule): TestCase[] {
  const out = new Map<string, TestCase>();
  const add = (target: string, s: Situation | null) => {
    if (!s || out.has(key(s))) return;
    const expect = status(rule, s);
    out.set(key(s), { ...s, target, expect, sentence: caseSentence(rule, s, expect) });
  };
  const excepted = (cl: LogicRule["forbids"][number], b: Behavior) => cl.unless.some((u) => u.when.some((w) => w.behavior?.includes(b) && w.meaning === undefined && Object.keys(w).length === 1));
  for (const cl of rule.forbids) {
    const grade = pickGrade(rule.covered.grades, cl.grades);
    const year = pickYear(rule.covered.years, cl.years);
    if (grade === null || year === null) continue;
    const plain = cl.behaviors.find((b) => !excepted(cl, b)) ?? cl.behaviors[0];
    add(`${cl.id}: not allowed`, { consequence: cl.action, year, student: student(grade, plain) });
    for (const ex of cl.unless) for (const [i, w] of ex.when.entries()) {
      const b = (w.behavior ?? [plain]).find((x) => cl.behaviors.includes(x)) ?? w.behavior?.[0] ?? plain;
      add(`${cl.id}.unless.${ex.id}[${i}]: exception`, { consequence: cl.action, year, student: student(grade, b, flagsOf(w)) });
    }
    // Edges: just outside the line's own grades and years, and a behavior it does not name.
    const g = cl.grades ?? rule.covered.grades;
    const gIn = [Math.max(g[0], rule.covered.grades[0]), Math.min(g[1], rule.covered.grades[1])];
    const yIn = [Math.max((cl.years ?? rule.covered.years)[0], rule.covered.years[0]), Math.min((cl.years ?? rule.covered.years)[1], rule.covered.years[1])];
    if (gIn[0] <= gIn[1]) {
      add(`${cl.id}: top grade`, { consequence: cl.action, year, student: student(gIn[1], plain) });
      add(`${cl.id}: lowest grade`, { consequence: cl.action, year, student: student(gIn[0], plain) });
    }
    if (yIn[0] <= yIn[1]) {
      add(`${cl.id}: first year`, { consequence: cl.action, year: yIn[0], student: student(grade, plain) });
      add(`${cl.id}: last year`, { consequence: cl.action, year: yIn[1], student: student(grade, plain) });
    }
    if (g[1] + 1 <= GRADE_MAX) add(`${cl.id}: grade above`, { consequence: cl.action, year, student: student(g[1] + 1, plain) });
    if (g[0] - 1 >= GRADE_MIN) add(`${cl.id}: grade below`, { consequence: cl.action, year, student: student(g[0] - 1, plain) });
    const y = cl.years ?? rule.covered.years;
    if (y[0] - 1 >= 2000) add(`${cl.id}: year before`, { consequence: cl.action, year: y[0] - 1, student: student(grade, plain) });
    if (y[1] + 1 <= 2099) add(`${cl.id}: year after`, { consequence: cl.action, year: y[1] + 1, student: student(grade, plain) });
    const missing = (["misbehavior", "defiance", "incomplete_work", "safety_threat", "serious_harm", "medical", "other"] as Behavior[]).find((b) => !cl.behaviors.includes(b));
    if (missing) add(`${cl.id}: behavior not named`, { consequence: cl.action, year, student: student(grade, missing) });
    const otherAction = CONSEQUENCES.find((c) => c !== cl.action && !rule.forbids.some((x) => x.action === c) && !rule.meanings.some((m) => m.action?.from === c));
    if (otherAction) add(`${cl.id}: another consequence`, { consequence: otherAction, year, student: student(grade, plain) });
  }
  // A case that only this line decides: removing the line changes the answer (lines can overlap, e.g. Minnesota (c) and (d)).
  rule.forbids.forEach((cl, i) => {
    if (rule.forbids.length < 2) return;
    const without: LogicRule = { ...rule, forbids: rule.forbids.filter((_, j) => j !== i) };
    const grade = pickGrade(rule.covered.grades, cl.grades);
    const year = pickYear(rule.covered.years, cl.years);
    if (grade === null || year === null) return;
    const flagSets: Array<Partial<Student>> = [{}, ...rule.forbids.flatMap((x) => x.unless.flatMap((u) => u.when.map(flagsOf)))];
    for (const flags of flagSets) for (const b of cl.behaviors) {
      const s: Situation = { consequence: cl.action, year, student: student(grade, b, flags) };
      if (status(without, s) !== status(rule, s)) { add(`${cl.id}: decided by this line alone`, s); return; }
    }
  });
  for (const m of rule.meanings.filter((x) => x.action)) {
    const target = rule.forbids.find((c) => c.action === m.action!.as);
    if (!target) continue;
    const grade = pickGrade(rule.covered.grades, target.grades);
    const year = pickYear(rule.covered.years, target.years);
    if (grade === null || year === null) continue;
    add(`meaning ${m.id}`, { consequence: m.action!.from, year, student: student(grade, target.behaviors.find((b) => !excepted(target, b)) ?? target.behaviors[0]) });
    if (m.action!.notWhen) add(`meaning ${m.id}: not when`, { consequence: m.action!.from, year, student: student(grade, target.behaviors[0], flagsOf(m.action!.notWhen)) });
  }
  return [...out.values()];
}

function flagsOf(w: WorldCond): Partial<Student> {
  return { ...(w.consent !== undefined ? { consent: w.consent } : {}), ...(w.specialEd !== undefined ? { specialEd: w.specialEd } : {}), ...(w.iep !== undefined ? { iep: w.iep } : {}), ...(w.choice !== undefined ? { choice: w.choice } : {}) };
}

/** Cases whose answer under `rule` is not the expected one. */
export const failingCases = (rule: LogicRule, cases: TestCase[]) => cases.filter((c) => status(rule, c) !== c.expect);

export type Mutant = { what: string; rule: LogicRule };

/** One-change copies of a rule: drop an exception, change an operator (action, a range edge), drop a behavior. */
export function mutants(rule: LogicRule): Mutant[] {
  const out: Mutant[] = [];
  const clone = () => JSON.parse(JSON.stringify(rule)) as LogicRule;
  rule.forbids.forEach((cl, i) => {
    cl.unless.forEach((ex, j) => { const r = clone(); r.forbids[i].unless.splice(j, 1); out.push({ what: `${cl.id}: drop exception ${ex.id}`, rule: r }); });
    { const r = clone(); r.forbids[i].action = cl.action === "recess_lost" ? "suspension" : "recess_lost"; out.push({ what: `${cl.id}: action ${cl.action} → ${r.forbids[i].action}`, rule: r }); }
    if (cl.behaviors.length > 1) { const r = clone(); r.forbids[i].behaviors = cl.behaviors.slice(1); out.push({ what: `${cl.id}: drop behavior ${cl.behaviors[0]}`, rule: r }); }
    if (cl.grades) { const r = clone(); r.forbids[i].grades = [cl.grades[0], cl.grades[1] - 1]; if (r.forbids[i].grades![0] <= r.forbids[i].grades![1]) out.push({ what: `${cl.id}: grades ≤ ${cl.grades[1]} → ≤ ${cl.grades[1] - 1}`, rule: r }); }
    if (cl.years) { const r = clone(); r.forbids[i].years = [cl.years[0] + 1, cl.years[1]]; if (r.forbids[i].years![0] <= r.forbids[i].years![1]) out.push({ what: `${cl.id}: first year ${cl.years[0]} → ${cl.years[0] + 1}`, rule: r }); }
  });
  { const r = clone(); r.covered.grades = [rule.covered.grades[0], rule.covered.grades[1] - 1]; out.push({ what: `covered grades ≤ ${rule.covered.grades[1]} → ≤ ${rule.covered.grades[1] - 1}`, rule: r }); }
  { const r = clone(); r.covered.years = [rule.covered.years[0] + 1, rule.covered.years[1]]; out.push({ what: `covered first year ${rule.covered.years[0]} → ${rule.covered.years[0] + 1}`, rule: r }); }
  return out;
}

export type MutationResult = { what: string; caught: boolean; sameMeaning: boolean };

/** For each mutant: do the generated cases catch it? (A mutant with the same answers everywhere cannot be caught.) */
export function mutationCheck(rule: LogicRule, cases: TestCase[]): MutationResult[] {
  return mutants(rule).map((m) => {
    const sameMeaning = differences(rule, m.rule).length === 0;
    return { what: m.what, caught: failingCases(m.rule, cases).length > 0, sameMeaning };
  });
}

export { boundaryYears };
