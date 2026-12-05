import type { RuleResult } from "@/engine/logic/check";
import type { HandbookRule } from "@/engine/logic/facts";
import type { LogicRule } from "@/engine/logic/rule";
import { BEHAVIOR_WORDS, CONSEQUENCE_WORDS, gradeName } from "@/engine/logic/vocab";
import type { TestCase } from "@/lib/schema/logic";

// A test case for a clear or possible answer, built only from slot values and the rule file (no AI text):
// one made-up student, what they did, what the handbook says happens next, and the law words that do not allow it.

const FORCE_WORDS = { required: "says this happens", allowed: "says this may happen", forbidden: "says this will not happen", defines_only: "only defines it" } as const;

export function buildTestCase(rule: LogicRule, hr: HandbookRule, result: RuleResult): TestCase | null {
  const w = result.witness;
  if (!w || result.verdict === "none") return null;
  const clause = rule.forbids.find((c) => c.id === w.clauseId);
  if (!clause) return null;
  const meaningText = (id: string) => rule.meanings.find((m) => m.id === id)?.question ?? id;
  const assumptions = [
    ...(!hr.forces.length ? [`The handbook does not say whether this must or may happen; this case takes "${w.u.force === "allowed" ? "may happen" : w.u.force}".`] : []),
    ...(!hr.reasons.length ? ["The handbook does not say what the consequence is for; this case takes ordinary misbehavior."] : []),
    ...(!hr.grades ? [`The handbook rule does not name grades; this case takes ${gradeName(w.s.grade)}.`] : []),
    ...Object.entries(w.u.meanings).filter(([, yes]) => yes).map(([id]) => `This case takes "yes" on an open question: ${meaningText(id)}.`),
    ...(w.s.consent ? ["The parent consented."] : []),
  ];
  const exceptions = clause.unless.map((ex) => ex.words);
  return {
    grade: gradeName(w.s.grade),
    whatHappened: `A student in ${gradeName(w.s.grade)} ${BEHAVIOR_WORDS[w.s.behavior]}.`,
    handbookSays: `The handbook ${FORCE_WORDS[w.u.force]}: the student ${CONSEQUENCE_WORDS[w.consequence]}.`,
    handbookWords: hr.words.consequence?.[0] ?? "",
    lawSays: exceptions.length
      ? `${rule.lawCite} does not allow this, and none of its exceptions fits this student.`
      : `${rule.lawCite} does not allow this, and it has no exception for it.`,
    lawWords: [clause.words, ...exceptions],
    assumptions,
  };
}
