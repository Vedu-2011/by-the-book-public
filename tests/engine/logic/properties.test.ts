import { describe, expect, it } from "vitest";
import { checkHandbookRule, FORCE_UNKNOWN, REASON_UNKNOWN, type Verdict } from "@/engine/logic/check";
import { toHandbookRule, type HandbookRule } from "@/engine/logic/facts";
import { randomCase, rng } from "@/engine/logic/random";
import { LOGIC_RULE_IDS, loadLogicRule, type LogicRule } from "@/engine/logic/rule";
import { BEHAVIORS, GRADE_BANDS } from "@/engine/logic/vocab";
import { CASES, DEFAULT_CTX } from "./cases";

// Properties the logic must keep on seeded made-up cases (TypeScript checker).
const RANK: Record<Verdict, number> = { none: 0, possible: 1, clear: 2 };
const N = 300;
// The California recess rule alone needs about two minutes of processor time, so a slower or busy computer would pass the old 120 s limit only by luck.
const PROPERTY_TIMEOUT_MS = 600_000;
const rules = Object.fromEntries(LOGIC_RULE_IDS.map((id) => [id, loadLogicRule(id).rule])) as Record<string, LogicRule>;

describe("filling in an unknown never moves a clear", () => {
  for (const [n, id] of LOGIC_RULE_IDS.entries()) {
    it(id, () => {
      const r = rng(7000 + n);
      let checked = 0;
      // Narrow rules (Oklahoma: K-5 from 2026-27) need more random tries to reach enough clear cases; the bar stays the same.
      for (let i = 0; i < N * 12 && checked < N; i += 1) {
        const { hr, ctx } = randomCase(r, rules[id]);
        if (checkHandbookRule(rules[id], hr, ctx).verdict !== "clear") continue;
        const pick = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
        const filled: Array<[HandbookRule, typeof ctx]> = [];
        if (!hr.forces.length) filled.push([{ ...hr, forces: [pick(FORCE_UNKNOWN)] }, ctx]);
        if (!hr.reasons.length) filled.push([{ ...hr, reasons: pick(REASON_UNKNOWN) }, ctx]);
        if (!hr.grades && !ctx.schoolGrades) { const b = pick(GRADE_BANDS); filled.push([{ ...hr, grades: [b[0], b[1]] }, ctx]); }
        if (ctx.schoolYear === null) filled.push([hr, { ...ctx, schoolYear: rules[id].covered.unknownYears[0] }]);
        for (const [h, c] of filled) expect(checkHandbookRule(rules[id], h, c).verdict).toBe("clear");
        checked += 1;
      }
      expect(checked).toBeGreaterThan(10);
    }, PROPERTY_TIMEOUT_MS);
  }
});

describe("adding an exception to the law never raises the answer", () => {
  for (const [n, id] of LOGIC_RULE_IDS.entries()) {
    it(id, () => {
      const r = rng(9000 + n);
      for (let i = 0; i < N; i += 1) {
        const { hr, ctx } = randomCase(r, rules[id]);
        const before = checkHandbookRule(rules[id], hr, ctx).verdict;
        const behavior = BEHAVIORS[Math.floor(r() * BEHAVIORS.length)];
        const k = Math.floor(r() * rules[id].forbids.length);
        const loosened: LogicRule = { ...rules[id], forbids: rules[id].forbids.map((c, j) => (j === k ? { ...c, unless: [...c.unless, { id: "extra", when: [{ behavior: [behavior] }], words: "x" }] } : c)) };
        expect(RANK[checkHandbookRule(loosened, hr, ctx).verdict]).toBeLessThanOrEqual(RANK[before]);
      }
    }, PROPERTY_TIMEOUT_MS);
  }
});

/** One small change to a rule each; the hand cases must notice every one. */
function mutations(rule: LogicRule): Array<[string, LogicRule]> {
  const out: Array<[string, LogicRule]> = [];
  rule.forbids.forEach((c, i) => {
    const swap = (patch: Partial<typeof c>) => ({ ...rule, forbids: rule.forbids.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
    if (c.unless.length) out.push([`${c.id}: drop exception ${c.unless[0].id}`, swap({ unless: c.unless.slice(1) })]);
    out.push([`${c.id}: forbid nothing`, swap({ behaviors: [c.behaviors.includes("other") ? "medical" : "other"] })]);
    if (c.grades) out.push([`${c.id}: grades shifted up by one`, swap({ grades: [c.grades[0] + 1, c.grades[1] + 1] })]);
  });
  out.push(["covered grades shrink to 9-12", { ...rule, covered: { ...rule.covered, grades: [9, 12] } }]);
  out.push(["starts 3 years later", { ...rule, covered: { ...rule.covered, years: [rule.covered.years[0] + 3, rule.covered.years[1]] } }]);
  return out;
}

describe("change one part of a rule and some hand case fails", () => {
  for (const id of LOGIC_RULE_IDS) {
    it(id, () => {
      const mine = CASES.filter((c) => c.rule === id);
      const hr = (facts: (typeof CASES)[number]["facts"]): HandbookRule => toHandbookRule(facts.map(([slot, value]) => ({ slot, value, words: "w" })));
      const survived = mutations(rules[id]).filter(([, m]) => mine.every((c) => checkHandbookRule(m, hr(c.facts), c.ctx ?? DEFAULT_CTX).verdict === c.want)).map(([name]) => name);
      expect(survived).toEqual([]);
    }, 60_000);
  }
});
