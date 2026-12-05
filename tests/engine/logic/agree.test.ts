import { afterAll, describe, expect, it } from "vitest";
import { checkHandbookRule } from "@/engine/logic/check";
import { randomCase, rng } from "@/engine/logic/random";
import { LOGIC_RULE_IDS, loadLogicRule } from "@/engine/logic/rule";
import { closeZ3, z3CheckHandbookRule, z3WitnessHolds } from "@/engine/logic/z3check";

// The gate for the two checkers: on thousands of made-up handbook rules, the exhaustive TypeScript checker and the
// Z3 solver must give the same verdict, and every TypeScript test case must hold in Z3. Seeded, so it is repeatable.

export const AGREE_CASES_PER_RULE = 600;

afterAll(async () => { await closeZ3(); });

describe("the TypeScript checker and Z3 agree", () => {
  for (const [n, id] of LOGIC_RULE_IDS.entries()) {
    it(`${id}: ${AGREE_CASES_PER_RULE} random cases`, async () => {
      const { rule } = loadLogicRule(id);
      const r = rng(20261128 + n);
      const disagreements: string[] = [];
      const counts = { clear: 0, possible: 0, none: 0 };
      for (let i = 0; i < AGREE_CASES_PER_RULE; i += 1) {
        const { hr, ctx } = randomCase(r, rule);
        const ts = checkHandbookRule(rule, hr, ctx);
        const z = await z3CheckHandbookRule(rule, hr, ctx);
        counts[ts.verdict] += 1;
        if (ts.verdict !== z) disagreements.push(`${JSON.stringify({ hr, ctx })}: ts ${ts.verdict}, z3 ${z}`);
        if (ts.witness && !(await z3WitnessHolds(rule, hr, ctx, ts.witness))) disagreements.push(`witness rejected: ${JSON.stringify({ hr, ctx })}`);
      }
      expect(disagreements.slice(0, 3)).toEqual([]);
      // The random cases must reach every verdict, or the test proves little.
      expect(counts.clear).toBeGreaterThan(0);
      expect(counts.possible).toBeGreaterThan(0);
      expect(counts.none).toBeGreaterThan(0);
    }, 300_000);
  }
});
