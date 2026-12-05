import type { LogicRule } from "@/engine/logic/rule";
import { z3Ready } from "@/engine/logic/z3check";
import { BEHAVIORS, CONSEQUENCES, GRADE_MAX, GRADE_MIN } from "@/engine/logic/vocab";
import { boundaryYears, lawUsesFlag, situations, status, statusTermsOf, type Situation, type Status } from "@/engine/compiler/equiv";

// Compiler round two (prompts/logic-3-claude.md step 4; docs/COMPILER.md "Round two"). Three measures, all by code:
//   share     = of all situations in the vocabulary, the part where two drafts give the same answer
//   majority  = for each situation (one line of the truth table), the answer more than half the drafts give
//   split     = the situations where no answer has a majority. Z3 lists them one by one (each found one is blocked and
//               the question asked again), and plain code lists them too; the two lists must be the same.
// A situation is the same as in equiv.ts: one made-up student, one consequence, one school year.

const FLAGS = ["consent", "specialEd", "iep", "choice"] as const;
export const SPLIT_LIST_MAX = 200;

export const situationKey = (s: Situation) => [s.consequence, s.student.grade, s.student.behavior, s.year, ...FLAGS.map((f) => (s.student[f] ? 1 : 0))].join("|");

/** Every situation worth trying for these rules (the same set for every draft of one law). */
export const allSituations = (rules: LogicRule[]) => [...situations(rules)];

/** Share of situations where two rules give the same answer. */
export function share(a: LogicRule, b: LogicRule, space: Situation[]): number {
  if (!space.length) return 1;
  let same = 0;
  for (const s of space) if (status(a, s) === status(b, s)) same += 1;
  return same / space.length;
}

export type Vote = {
  drafts: number;
  situations: number;
  /** Mean share over every pair of drafts. */
  meanPairShare: number;
  /** Situations where every draft agrees · where more than half agree · where no answer has a majority. */
  unanimous: number;
  majority: number;
  split: Situation[];
  /** The majority answer per situation key (null where split). */
  answer: Map<string, Status | null>;
};

/** Plain code: the vote over every situation. */
export function vote(rules: LogicRule[], space = allSituations(rules)): Vote {
  const need = Math.floor(rules.length / 2) + 1;
  const answer = new Map<string, Status | null>();
  let unanimous = 0;
  let majority = 0;
  const split: Situation[] = [];
  for (const s of space) {
    const counts = new Map<Status, number>();
    for (const r of rules) { const st = status(r, s); counts.set(st, (counts.get(st) ?? 0) + 1); }
    const [top, n] = [...counts.entries()].sort((x, y) => y[1] - x[1])[0];
    if (n === rules.length) unanimous += 1;
    if (n >= need) { majority += 1; answer.set(situationKey(s), top); } else { split.push(s); answer.set(situationKey(s), null); }
  }
  let pairs = 0;
  let total = 0;
  for (let i = 0; i < rules.length; i += 1) for (let j = i + 1; j < rules.length; j += 1) { total += share(rules[i], rules[j], space); pairs += 1; }
  return { drafts: rules.length, situations: space.length, meanPairShare: pairs ? total / pairs : 1, unanimous, majority, split, answer };
}

/** Share of situations where the majority answer equals one rule's answer (split situations count as not equal). */
export function majorityShare(v: Vote, rule: LogicRule, space: Situation[]): number {
  if (!space.length) return 1;
  let same = 0;
  for (const s of space) if (v.answer.get(situationKey(s)) === status(rule, s)) same += 1;
  return same / space.length;
}

const num = (n: number) => (n < 0 ? `(- ${-n})` : String(n));
const or = (xs: string[]) => (xs.length === 0 ? "false" : xs.length === 1 ? xs[0] : `(or ${xs.join(" ")})`);

/** The SMT-LIB question "is there a situation (in the same finite set plain code tries) where no answer has a majority?" */
export function splitQuestion(rules: LogicRule[], blocked: Situation[] = [], spaceRules: LogicRule[] = rules): string {
  // spaceRules: the rules whose years and yes/no facts make the situation set (allSituations(spaceRules) in plain code).
  const used = FLAGS.filter((f) => spaceRules.some((r) => lawUsesFlag(r, f)));
  const years = boundaryYears(spaceRules);
  const need = Math.floor(rules.length / 2) + 1;
  const lines = [
    "(declare-const c Int)", "(declare-const grade Int)", "(declare-const beh Int)", "(declare-const year Int)",
    ...FLAGS.map((f) => `(declare-const ${f} Bool)`),
    `(assert (and (>= c 0) (< c ${CONSEQUENCES.length}) (>= grade ${num(GRADE_MIN)}) (<= grade ${GRADE_MAX}) (>= beh 0) (< beh ${BEHAVIORS.length}) ${or(years.map((y) => `(= year ${y})`))} ${FLAGS.filter((f) => !used.includes(f)).map((f) => `(not ${f})`).join(" ")} true))`,
  ];
  rules.forEach((r, i) => {
    const t = statusTermsOf(r);
    lines.push(`(define-fun al${i} () Bool ${t.always})`, `(define-fun so${i} () Bool ${t.some})`);
  });
  const count = (term: (i: number) => string) => `(+ ${rules.map((_, i) => `(ite ${term(i)} 1 0)`).join(" ")} 0)`;
  lines.push(
    `(assert (< ${count((i) => `al${i}`)} ${need}))`,
    `(assert (< ${count((i) => `(and so${i} (not al${i}))`)} ${need}))`,
    `(assert (< ${count((i) => `(not so${i})`)} ${need}))`,
  );
  for (const s of blocked) {
    lines.push(`(assert (not (and (= c ${CONSEQUENCES.indexOf(s.consequence)}) (= grade ${num(s.student.grade)}) (= beh ${BEHAVIORS.indexOf(s.student.behavior)}) (= year ${s.year}) ${FLAGS.map((f) => (s.student[f] ? f : `(not ${f})`)).join(" ")})))`);
  }
  return lines.join("\n");
}

type Z3Api = Awaited<ReturnType<typeof z3Ready>>["api"];
const makeVote = (api: Z3Api) => { const ctx = api.Context("vote"); return { api, ctx, solver: new ctx.Solver() }; };
let voteZ3: ReturnType<typeof makeVote> | null = null;
async function voteSolver() {
  const { api } = await z3Ready();
  // z3Ready starts a new Z3 after closeZ3, so the context is made again when the api changes.
  const ready = voteZ3 && voteZ3.api === api ? voteZ3 : makeVote(api);
  voteZ3 = ready;
  return ready;
}

/** Z3 lists the split situations one at a time (at most `max`), then says whether any are left. */
export async function z3Splits(rules: LogicRule[], max = SPLIT_LIST_MAX, spaceRules: LogicRule[] = rules): Promise<{ listed: Situation[]; complete: boolean }> {
  const { ctx, solver } = await voteSolver();
  const listed: Situation[] = [];
  for (;;) {
    // One solver for the whole process, reset before each question (a new solver per question runs Z3 out of memory).
    solver.reset();
    solver.set("timeout", 20_000);
    solver.fromString(splitQuestion(rules, listed, spaceRules));
    const r = await solver.check();
    if (r === "unknown") throw new Error("Z3 returned unknown on the split question");
    if (r === "unsat") return { listed, complete: true };
    if (listed.length >= max) return { listed, complete: false };
    const m = solver.model();
    // Z3 prints a negative number as "(- 1)".
    const val = (n: string) => {
      const raw = m.eval(ctx.Int.const(n), true).toString();
      const neg = /\(-\s*(\d+)\)/.exec(raw);
      return neg ? -Number(neg[1]) : Number(raw);
    };
    const bool = (n: string) => m.eval(ctx.Bool.const(n), true).toString() === "true";
    listed.push({
      consequence: CONSEQUENCES[val("c")], year: val("year"),
      student: { grade: val("grade"), behavior: BEHAVIORS[val("beh")], consent: bool("consent"), specialEd: bool("specialEd"), iep: bool("iep"), choice: bool("choice") },
    });
  }
}

/** Z3's list and plain code's list must hold the same situations (throws if not). */
export function sameSplits(plain: Situation[], z3: { listed: Situation[]; complete: boolean }): true {
  const p = new Set(plain.map(situationKey));
  const z = new Set(z3.listed.map(situationKey));
  for (const k of z) if (!p.has(k)) throw new Error(`Z3 found a split situation plain code did not: ${k}`);
  if (z3.complete && z.size !== p.size) throw new Error(`Z3 says the list is complete at ${z.size}, plain code has ${p.size}`);
  return true;
}
