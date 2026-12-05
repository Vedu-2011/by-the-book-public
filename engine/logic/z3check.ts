import type { HandbookRule } from "@/engine/logic/facts";
import type { LogicRule, WorldCond } from "@/engine/logic/rule";
import { relevantMeanings, unknownDims, usesFlag, type Context, type Student, type Verdict, type Witness } from "@/engine/logic/check";
import { BEHAVIORS, FORCES, GRADE_MAX, GRADE_MIN, type Consequence } from "@/engine/logic/vocab";

// The second checker: the same rule and facts given to the Z3 SMT solver (z3-solver, WebAssembly). It shares only the
// list of unknowns to try with engine/logic/check.ts (the question); the answer is found a different way:
//   P = "there is a case and a student in conflict"          (satisfiable?)
//   N = "there is a case where NO student is in conflict"    (satisfiable?)
// The made-up students are a small finite set, so N is written as one AND over every student (Z3 4.15.4's ForAll
// hit an internal assertion on these formulas). Questions go to Z3 as SMT-LIB text: building thousands of
// expression objects in JavaScript crashed the WebAssembly heap.
//   not P → none · P and not N → clear · P and N → possible.

type Z3 = Awaited<ReturnType<typeof import("z3-solver")["init"]>>;
/** The few solver calls used here (the Solver type is tied to the context name). */
type Solver = { set(key: string, value: unknown): void; reset(): void; fromString(s: string): void; check(): Promise<"sat" | "unsat" | "unknown"> };

let z3: Promise<{ api: Z3; solver: Solver }> | null = null;
let queue: Promise<unknown> = Promise.resolve();
/** Time limit for one Z3 question (a timeout comes back "unknown" and is an error, never a verdict). */
export const Z3_TIMEOUT_MS = 10_000;

/** Starts Z3 once per process (one solver, reset before each question). */
export function z3Ready(): Promise<{ api: Z3; solver: Solver }> {
  const ready = z3 ?? import("z3-solver").then(async ({ init }) => {
    const api = await init();
    const ctx = api.Context("logic");
    return { api, solver: new ctx.Solver() as Solver };
  });
  z3 = ready;
  return ready;
}

/** Stops Z3's worker threads so a script can exit. */
export async function closeZ3() {
  if (!z3) return;
  const { api } = await z3;
  api.em.PThread.terminateAllThreads();
  z3 = null;
}

/** Asks Z3 whether an SMT-LIB script's assertions can all hold. One question at a time. */
export function satisfiable(script: string): Promise<boolean> {
  const run = queue.then(async () => {
    const { solver } = await z3Ready();
    solver.reset();
    solver.set("timeout", Z3_TIMEOUT_MS);
    solver.fromString(script);
    const r = await solver.check();
    if (r === "unknown") throw new Error("Z3 returned unknown");
    return r === "sat";
  });
  queue = run.catch(() => undefined);
  return run;
}

const idx = <T>(list: readonly T[], value: T) => {
  const i = list.indexOf(value);
  if (i < 0) throw new Error(`Unknown value ${String(value)}`);
  return i;
};

// SMT-LIB text helpers.
const num = (n: number) => (n < 0 ? `(- ${-n})` : String(n));
const or = (xs: string[]) => (xs.length === 0 ? "false" : xs.length === 1 ? xs[0] : `(or ${xs.join(" ")})`);
const and = (xs: string[]) => (xs.length === 0 ? "true" : xs.length === 1 ? xs[0] : `(and ${xs.join(" ")})`);
const not = (x: string) => `(not ${x})`;
const eq = (a: string, b: string | number) => `(= ${a} ${typeof b === "number" ? num(b) : b})`;
const between = (v: string, r?: readonly [number, number]) => (r ? `(and (>= ${v} ${num(r[0])}) (<= ${v} ${num(r[1])}))` : "true");
const bool = (b: boolean) => (b ? "true" : "false");

const FLAGS = ["consent", "specialEd", "iep", "choice"] as const;
type StudentTerms = { grade: string; beh: string } & Record<(typeof FLAGS)[number], string>;

function encode(rule: LogicRule, hr: HandbookRule, context: Context) {
  const d = unknownDims(rule, hr, context);
  const meaningIds = relevantMeanings(rule, hr);
  const meaning = (id: string) => (meaningIds.includes(id) ? `m_${id}` : "false");
  const decls = ["force", "reasons", "band", "year"].map((v) => `(declare-const ${v} Int)`).concat(meaningIds.map((id) => `(declare-const m_${id} Bool)`));

  const caseDomain = and([
    or(d.force.map((f) => eq("force", idx(FORCES, f)))),
    `(>= reasons 0)`, `(< reasons ${d.reasons.length})`,
    `(>= band 0)`, `(< band ${d.band.length})`,
    or(d.year.map((y) => eq("year", y))),
  ]);
  const acting = or([eq("force", idx(FORCES, "required")), eq("force", idx(FORCES, "allowed"))]);

  const conflictFor = (st: StudentTerms): string => {
    const behIn = (list: readonly string[]) => or(list.map((b) => eq(st.beh, idx(BEHAVIORS, b as (typeof BEHAVIORS)[number]))));
    const cond = (c: WorldCond): string => and([
      ...(c.behavior ? [behIn(c.behavior)] : []),
      ...FLAGS.filter((k) => c[k] !== undefined).map((k) => eq(st[k], bool(c[k]!))),
      ...(c.meaning !== undefined ? [meaning(c.meaning)] : []),
    ]);
    const inBand = or(d.band.map((b, i) => and([eq("band", i), between(st.grade, b)])));
    const byReason = or(d.reasons.map((set, i) => and([eq("reasons", i), behIn([...new Set(set.flatMap((r) => rule.reasonMeans[r] ?? []))])])));
    const ownLimits = and(hr.conditions.map((k) => cond(rule.conditionMeans[k] ?? {})));
    const countsAs = (c: Consequence, target: Consequence) => or([
      ...(c === target ? ["true"] : []),
      ...rule.meanings.filter((m) => m.action && m.action.from === c && m.action.as === target && meaningIds.includes(m.id))
        .map((m) => and([meaning(m.id), m.action!.notWhen ? not(cond(m.action!.notWhen)) : "true"])),
    ]);
    const lawForbids = (c: Consequence) => and([
      between(st.grade, rule.covered.grades), between("year", rule.covered.years),
      or(rule.forbids.map((cl) => and([
        countsAs(c, cl.action), behIn(cl.behaviors), between(st.grade, cl.grades), between("year", cl.years),
        not(or(cl.unless.flatMap((ex) => ex.when.map(cond)))),
      ]))),
    ]);
    return and([acting, inBand, byReason, ownLimits, or(hr.consequences.map(lawForbids))]);
  };

  const fixed = (s: Student): StudentTerms => ({
    grade: num(s.grade), beh: num(idx(BEHAVIORS, s.behavior)),
    consent: bool(s.consent), specialEd: bool(s.specialEd), iep: bool(s.iep), choice: bool(s.choice),
  });
  const usedFlags = FLAGS.filter((f) => usesFlag(rule, f));
  const studentVars: StudentTerms = { grade: "grade", beh: "beh", consent: "consent", specialEd: "specialEd", iep: "iep", choice: "choice" };
  const studentDecls = ["(declare-const grade Int)", "(declare-const beh Int)", ...FLAGS.map((f) => `(declare-const ${f} Bool)`)];
  const studentDomain = and([
    between("grade", [GRADE_MIN, GRADE_MAX]), `(>= beh 0)`, `(< beh ${BEHAVIORS.length})`,
    ...FLAGS.filter((f) => !usedFlags.includes(f)).map((f) => not(f)),
  ]);
  /** Every student in the domain, as fixed values (unused yes/no facts stay "no"). */
  function* everyStudent(): Generator<Student> {
    for (let grade = GRADE_MIN; grade <= GRADE_MAX; grade += 1) for (const behavior of BEHAVIORS)
      for (let mask = 0; mask < 1 << usedFlags.length; mask += 1) {
        const on = (f: (typeof FLAGS)[number]) => usedFlags.includes(f) && Boolean(mask & (1 << usedFlags.indexOf(f)));
        yield { grade, behavior, consent: on("consent"), specialEd: on("specialEd"), iep: on("iep"), choice: on("choice") };
      }
  }
  return { decls, studentDecls, caseDomain, studentDomain, studentVars, conflictFor, fixed, everyStudent, meaningIds, dims: d };
}

const script = (decls: string[], asserts: string[]) => [...decls, ...asserts.map((a) => `(assert ${a})`)].join("\n");

/** The two SMT-LIB questions for one handbook rule (saved in check files so anyone can rerun them). */
export function z3Questions(rule: LogicRule, hr: HandbookRule, context: Context) {
  const e = encode(rule, hr, context);
  return {
    someConflict: script([...e.decls, ...e.studentDecls], [e.caseDomain, e.studentDomain, e.conflictFor(e.studentVars)]),
    someCaseWithout: script(e.decls, [e.caseDomain, ...[...e.everyStudent()].map((s) => not(e.conflictFor(e.fixed(s))))]),
  };
}

/** The verdict from Z3 for one handbook rule. */
export async function z3CheckHandbookRule(rule: LogicRule, hr: HandbookRule, context: Context): Promise<Verdict> {
  if (hr.consequences.length === 0) return "none";
  const q = z3Questions(rule, hr, context);
  if (!(await satisfiable(q.someConflict))) return "none";
  return (await satisfiable(q.someCaseWithout)) ? "possible" : "clear";
}

/** Z3 confirms that a test case from the TypeScript checker really is a conflict (an independent re-check). */
export async function z3WitnessHolds(rule: LogicRule, hr: HandbookRule, context: Context, w: Witness): Promise<boolean> {
  const e = encode(rule, hr, context);
  const bandAt = e.dims.band.findIndex((b) => b[0] === w.u.band[0] && b[1] === w.u.band[1]);
  const reasonsAt = e.dims.reasons.findIndex((r) => JSON.stringify(r) === JSON.stringify(w.u.reasons));
  return satisfiable(script(e.decls, [
    e.caseDomain, e.conflictFor(e.fixed(w.s)),
    eq("force", idx(FORCES, w.u.force)), eq("reasons", reasonsAt), eq("band", bandAt), eq("year", w.u.year),
    ...e.meaningIds.map((id) => eq(`m_${id}`, bool(w.u.meanings[id] === true))),
  ]));
}

/** A whole passage through Z3: the strongest verdict over its handbook rules. */
export async function z3CheckPassage(rule: LogicRule, rules: HandbookRule[], context: Context): Promise<Verdict> {
  let best: Verdict = "none";
  for (const hr of rules) {
    const v = await z3CheckHandbookRule(rule, hr, context);
    if (v === "clear") return "clear";
    if (v === "possible") best = "possible";
  }
  return best;
}
