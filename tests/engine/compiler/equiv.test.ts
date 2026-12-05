import { afterAll, describe, expect, it } from "vitest";
import { compareRules, differences } from "@/engine/compiler/equiv";
import { generateCases, mutationCheck, failingCases } from "@/engine/compiler/gen";
import { LOGIC_RULE_IDS, loadLogicRule } from "@/engine/logic/rule";
import { closeZ3 } from "@/engine/logic/z3check";

afterAll(async () => { await closeZ3(); });

describe("comparing two rules (Z3 and plain code)", () => {
  it("a rule gives the same answer as itself", async () => {
    for (const id of LOGIC_RULE_IDS) {
      const { rule } = loadLogicRule(id);
      const c = await compareRules(rule, rule);
      expect(c.same, id).toBe(true);
    }
  }, 60_000);

  it("two different laws differ, and Z3 agrees with plain code", async () => {
    const ca = loadLogicRule("ca-recess").rule;
    const il = loadLogicRule("il-recess").rule;
    const c = await compareRules(ca, il);
    expect(c.same).toBe(false);
    expect(c.count).toBe(differences(ca, il).length);
  }, 60_000);
});

describe("generated test cases on the hand-written rules", () => {
  for (const id of LOGIC_RULE_IDS) {
    it(`${id}: the cases pass on the rule and every meaning-changing mutation is caught`, () => {
      const { rule } = loadLogicRule(id);
      const cases = generateCases(rule);
      expect(cases.length).toBeGreaterThan(2);
      expect(failingCases(rule, cases)).toEqual([]);
      expect(cases.some((c) => c.expect === "always")).toBe(true);
      expect(cases.some((c) => c.expect === "never")).toBe(true);
      const missed = mutationCheck(rule, cases).filter((m) => !m.sameMeaning && !m.caught);
      expect(missed).toEqual([]);
    }, 60_000);
  }
});
