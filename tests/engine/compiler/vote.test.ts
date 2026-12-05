import { afterAll, describe, expect, it } from "vitest";
import { loadLogicRule, type LogicRuleId } from "@/engine/logic/rule";
import { closeZ3 } from "@/engine/logic/z3check";
import { allSituations, majorityShare, sameSplits, share, splitQuestion, vote, z3Splits } from "@/engine/compiler/vote";

// Compiler round two's measures (engine/compiler/vote.ts), on the hand-written rules, no AI.
const rule = (id: LogicRuleId) => loadLogicRule(id).rule;
afterAll(async () => { await closeZ3(); });

describe("share and majority", () => {
  it("a rule agrees with itself everywhere", () => {
    const r = rule("ca-recess");
    const space = allSituations([r]);
    expect(share(r, r, space)).toBe(1);
    const v = vote([r, r, r], space);
    expect(v).toMatchObject({ unanimous: space.length, majority: space.length, meanPairShare: 1 });
    expect(v.split).toEqual([]);
    expect(majorityShare(v, r, space)).toBe(1);
  });
  it("two copies outvote a third, different rule", () => {
    const [a, b] = [rule("ca-recess"), rule("il-recess")];
    const space = allSituations([a, b]);
    const v = vote([a, a, b], space);
    expect(v.split).toEqual([]);
    expect(majorityShare(v, a, space)).toBe(1);
    expect(share(a, b, space)).toBeLessThan(1);
  });
});

describe("Z3 lists the split situations, and plain code agrees", () => {
  it("three different recess laws leave some situations split", async () => {
    const rules = [rule("ca-recess"), rule("il-recess"), rule("mn-recess")];
    const v = vote(rules);
    expect(v.split.length).toBeGreaterThan(0);
    const z = await z3Splits(rules, 500);
    expect(z.complete).toBe(true);
    expect(sameSplits(v.split, z)).toBe(true);
  }, 60_000);
  it("no split → Z3 finds none", async () => {
    const r = rule("ca-recess");
    expect(await z3Splits([r, r, rule("il-recess")])).toEqual({ listed: [], complete: true });
  }, 30_000);
  it("the question is plain SMT-LIB anyone can rerun", () => {
    const q = splitQuestion([rule("ca-recess"), rule("il-recess"), rule("mn-recess")]);
    expect(q).toContain("(declare-const grade Int)");
    expect(q.match(/define-fun al\d/g)).toHaveLength(3);
  });
});
