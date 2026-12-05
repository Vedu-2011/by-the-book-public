import { afterAll, describe, expect, it } from "vitest";
import { checkHandbookRule } from "@/engine/logic/check";
import { checkFacts, parseGrades, toHandbookRule, type HandbookRule } from "@/engine/logic/facts";
import { LOGIC_RULE_IDS, loadLogicRule, ruleProblems, type LogicRuleId } from "@/engine/logic/rule";
import { closeZ3, z3CheckHandbookRule, z3WitnessHolds } from "@/engine/logic/z3check";
import type { Fact } from "@/lib/schema/logic";
import { CASES, DEFAULT_CTX } from "./cases";

// Made-up handbook rules (no real school text). Each case names the slot values the reader would return.
const rules = Object.fromEntries(LOGIC_RULE_IDS.map((id) => [id, loadLogicRule(id).rule])) as Record<LogicRuleId, ReturnType<typeof loadLogicRule>["rule"]>;
const hr = (facts: Array<[Fact["slot"], string]>): HandbookRule => toHandbookRule(facts.map(([slot, value]) => ({ slot, value, words: "w" })));

afterAll(async () => { await closeZ3(); });

describe("the four rules", () => {
  it("load, and every line's words are in the saved law text", () => {
    for (const id of LOGIC_RULE_IDS) expect(() => loadLogicRule(id)).not.toThrow();
  });
  it("refuse words that are not in the law", () => {
    const { rule, lawText } = loadLogicRule("ca-recess");
    const bad = { ...rule, forbids: [{ ...rule.forbids[0], words: "A pupil may always be denied recess for any reason" }] };
    expect(ruleProblems(bad, lawText).join(" ")).toMatch(/words not in/);
  });
});


describe("hand-made cases: both checkers", () => {
  for (const c of CASES) {
    it(c.name, async () => {
      const ctx = c.ctx ?? DEFAULT_CTX;
      const h = hr(c.facts);
      const ts = checkHandbookRule(rules[c.rule], h, ctx);
      expect(ts.verdict).toBe(c.want);
      expect(await z3CheckHandbookRule(rules[c.rule], h, ctx)).toBe(c.want);
      if (c.deciding) {
        expect(ts.deciding).toEqual(expect.arrayContaining(c.deciding));
        expect(ts.decidingSet).toEqual(c.deciding);
      }
      if (ts.witness) expect(await z3WitnessHolds(rules[c.rule], h, ctx, ts.witness)).toBe(true);
    });
  }
});

describe("facts are checked by code", () => {
  const passage = "Students who misbehave may lose recess for one day.";
  it("keeps a fact whose words are in the passage and rejects one whose words are not", () => {
    const out = checkFacts({ rules: [{ facts: [
      { slot: "consequence", value: "recess_lost", words: "may lose recess" },
      { slot: "reason", value: "misbehavior", words: "students who misbehave" },
      { slot: "condition", value: "parent_consent", words: "with a parent's written consent" },
      { slot: "force", value: "maybe", words: "may" },
    ] }] }, passage);
    expect(out.kept.map((f) => f.slot)).toEqual(["consequence", "reason"]);
    expect(out.rejected.map((f) => f.why)).toEqual(["words are not in the passage", 'value "maybe" is not allowed for force']);
    expect(out.rules[0].conditions).toEqual([]);
  });
  it("reads grade ranges", () => {
    expect(parseGrades("K-5")).toEqual([0, 5]);
    expect(parseGrades("6–8")).toEqual([6, 8]);
    expect(parseGrades("TK")).toEqual([-1, -1]);
    expect(parseGrades("grades 9 through 12")).toEqual([9, 12]);
    expect(parseGrades("high school")).toBeNull();
  });
});
