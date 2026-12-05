import { checkPassage, type Context, type RuleResult, type Verdict } from "@/engine/logic/check";
import { checkFacts, notStatedSlots, type HandbookRule, type KeptFact, type Rejected } from "@/engine/logic/facts";
import type { LogicRule } from "@/engine/logic/rule";
import { buildTestCase } from "@/engine/logic/testcase";
import type { Facts, TestCase } from "@/lib/schema/logic";

// The second decision path (logic check). It does not replace engine/decide/index.ts, which stays live.
// Facts in → code keeps only facts whose words are in the passage → the checker decides → a test case is built.
// No AI text is ever used as a verdict.

export type LogicDecision = {
  verdict: Verdict;
  rules: HandbookRule[];
  kept: KeptFact[];
  rejected: Rejected[];
  results: RuleResult[];
  best: number;
  testCase: TestCase | null;
};

export function decideLogic(rule: LogicRule, facts: Facts, passage: string, ctx: Context): LogicDecision {
  const { rules, kept, rejected } = checkFacts(facts, passage);
  return decideRules(rule, rules, kept, rejected, ctx);
}

/** Decide already-checked handbook rules (also used after the defender adds facts). */
export function decideRules(rule: LogicRule, rules: HandbookRule[], kept: KeptFact[], rejected: Rejected[], ctx: Context): LogicDecision {
  const { verdict, best, results } = checkPassage(rule, rules, ctx);
  const testCase = best >= 0 ? buildTestCase(rule, rules[best], results[best]) : null;
  return { verdict, rules, kept, rejected, results, best, testCase };
}

export const notStatedByRule = (d: LogicDecision) => d.rules.map((r, rule) => ({ rule, slots: notStatedSlots(r) }));
