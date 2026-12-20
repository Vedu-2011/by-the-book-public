import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildValidation, handCheckRow } from "@/research/validation/validate";
import { kappa, wilson } from "@/research/validation/stats";

const published = JSON.parse(readFileSync(path.join(process.cwd(), "public-data", "research", "validation.json"), "utf8")) as ReturnType<typeof buildValidation>;

describe("validation statistics", () => {
  it("Wilson interval matches textbook values", () => {
    const none = wilson(0, 10)!;
    expect(none.low).toBe(0);
    expect(none.high).toBeCloseTo(0.2775, 3);
    const all = wilson(8, 8)!;
    expect(all.low).toBeCloseTo(0.6756, 3);
    expect(all.high).toBeCloseTo(1, 6);
    const mid = wilson(20, 21)!;
    expect(mid.low).toBeCloseTo(0.7733, 3);
    expect(mid.high).toBeCloseTo(0.9915, 3);
    expect(wilson(0, 0)).toBeNull();
  });

  it("Cohen's kappa matches the classic 2x2 example (20/5/10/15 → 0.4) and perfect/chance cases", () => {
    const pairs: [string, string][] = [
      ...Array(20).fill(["yes", "yes"]), ...Array(5).fill(["yes", "no"]), ...Array(10).fill(["no", "yes"]), ...Array(15).fill(["no", "no"]),
    ];
    expect(kappa(pairs)).toBeCloseTo(0.4, 6);
    expect(kappa([["a", "a"], ["b", "b"]])).toBe(1);
    expect(kappa([])).toBeNull();
  });
});

describe("hand-check parser", () => {
  it("counts bold and plain verdicts in the first table with numbered rows, and ignores later tables", () => {
    const md = "## Result\n| a | b |\n|---|---|\n| real | 5 |\n\n## Table\n| # | q | verdict |\n|---|---|---|\n| 1 | yes | **real** (weak) |\n| 2 | yes | **not real** · mismatch |\n| 3 | yes | **unclear** (leans real) |\n\n## More\n| 9 | x | **real** |\n";
    const r = handCheckRow("x.md", "x", md);
    expect([r.rows, r.real, r.notReal, r.unclear]).toEqual([3, 1, 1, 1]);
    expect(r.realOfDecided).toBe(0.5);
  });
});

describe("validation table (recomputed from the repository files)", () => {
  const fresh = buildValidation();

  it("is the same as the published public-data/research/validation.json (rerun research/validation/validate.ts if not)", () => {
    expect(published).toEqual(JSON.parse(JSON.stringify(fresh)));
  });

  it("hand-check counts equal the totals each hand-check document states", () => {
    const by = Object.fromEntries(fresh.handChecks.map((h) => [h.doc.replace("docs/HANDCHECK-", "").replace(".md", ""), [h.real, h.notReal, h.unclear]]));
    expect(by.il).toEqual([9, 1, 1]); // "9 real, 1 not real" of the 10 strongest + Dunlap unclear
    expect(by.defiance).toEqual([12, 4, 3]); // "Real: 12 · not real: 4 · unclear: 3"
    expect(by.fees).toEqual([5, 2, 9]); // "5 real · 2 not real · 9 unclear"
    expect(by.mn).toEqual([6, 2, 5]); // "real 6, not real 2, unclear 5" handbooks
    expect(by.deadlaw).toEqual([14, 0, 0]); // "Score: 14 / 14 real"
  });

  it("census readers agree on 452 of 550 rows with kappa 0.69, as docs/CENSUS.md says", () => {
    const row = fresh.censusReaders[0];
    expect([row.rows, row.agree]).toEqual([550, 452]);
    expect(row.kappa).toBeCloseTo(0.69, 2);
    expect([row.readerOneCannotTell, row.readerTwoCannotTell]).toEqual([63, 72]);
  });

  it("clear precision rows match the engine's own published accuracy files", () => {
    const row = (rule: string, key: string) => fresh.engineVsKeys.find((r) => r.rule === rule && r.key === key)!;
    expect([row("recess-punishment", "planner").clearCorrect, row("recess-punishment", "planner").clearDecided]).toEqual([20, 21]);
    expect([row("il-recess", "claude").clearCorrect, row("il-recess", "claude").clearDecided]).toEqual([22, 22]);
    for (const r of fresh.engineVsKeys) {
      expect(r.clearCorrect).toBeLessThanOrEqual(r.clearDecided);
      expect(r.clearPrecisionCi!.low!).toBeLessThanOrEqual(r.clearPrecision!);
      expect(r.clearPrecisionCi!.high!).toBeGreaterThanOrEqual(r.clearPrecision!);
    }
  });

  it("trap cases: 30 of 32 pass and the two failures are listed, not hidden", () => {
    expect([fresh.traps.passed, fresh.traps.total]).toEqual([30, 32]);
    expect(fresh.traps.failed.map((f) => f.id).sort()).toEqual(["defiance-exception-later", "document-exception-later"]);
  });
});
