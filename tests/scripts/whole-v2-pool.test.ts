// The pool-weighted catch rate (job btbx1 500): the math, and the saved file against the saved answers.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { poolCatchRange, poolWeightedCatch, type Stratum } from "@/engine/bench/whole-v2";
import { computePoolFile, poolSentence, strataOf } from "@/scripts/whole-v2-pool";

const doc = (positive: boolean, caught = false) => ({ positive, caught });
const strata: Stratum[] = [
  { name: "known", pool: 2, docs: [doc(true, true), doc(true, false)] },
  { name: "clean", pool: 40, docs: [doc(true), doc(false), doc(false), doc(false)] },
];

describe("poolWeightedCatch", () => {
  it("lets each picked handbook stand for pool / picked handbooks", () => {
    // known: 2 conflicts, 1 caught (weight 1). clean: 1 of 4 conflicts, none caught (weight 10).
    expect(poolWeightedCatch(strata)).toEqual({ conflictHandbooks: 12, caught: 1, missed: 11, rate: 1 / 12 });
  });
  it("has no rate without a conflict, and refuses a group nobody sampled", () => {
    expect(poolWeightedCatch([{ name: "x", pool: 3, docs: [doc(false)] }]).rate).toBeNull();
    expect(() => poolWeightedCatch([{ name: "x", pool: 3, docs: [] }])).toThrow(/x/);
  });
});

describe("poolCatchRange", () => {
  it("repeats for the same seed and holds the estimate", () => {
    const a = poolCatchRange(strata, { draws: 2000, seed: 7 });
    expect(poolCatchRange(strata, { draws: 2000, seed: 7 })).toEqual(a);
    expect(a.low).toBeLessThanOrEqual(1 / 12);
    expect(a.high).toBeGreaterThanOrEqual(1 / 12);
  });
  it("has no width when every group was taken whole", () => {
    expect(poolCatchRange([strata[0]!], { draws: 50, seed: 1 })).toEqual({ low: 0.5, high: 0.5 });
  });
});

describe("the saved result", () => {
  it("matches a fresh run on the saved answers", async () => {
    const fresh = await computePoolFile();
    expect(fresh).toEqual(JSON.parse(readFileSync("data/bench/whole-handbook-v2/pool-rate.json", "utf8")));
    expect(fresh.groups.reduce((n, g) => n + g.picked, 0)).toBe(100);
    expect(fresh.byTheBook.low).toBeLessThan(fresh.byTheBook.rate);
    expect(fresh.byTheBook.high).toBeGreaterThan(fresh.byTheBook.rate);
    expect(poolSentence(fresh)).toContain(`${Math.round(fresh.byTheBook.rate * 100)}%`);
  });
  it("counts a handbook as caught only when a flag names a conflict sentence", () => {
    const quote = "Students who do not finish their homework will lose their lunch recess.";
    const other = "Snacks are eaten outside on the benches near the large playground gate.";
    const base = { docId: "a", state: "CA", stratum: "known" as const, agreedRecess: [{ quote, page: 1, status: "conflict" as const }] };
    const [known] = strataOf([{ ...base, "by-the-book": [{ page: 1, quote: other, call: "wrong" }], "plain-ai": [{ page: 1, quote, call: "right" }] }], { CA: { known: 1, clean: 0 } }, "by-the-book");
    expect(known!.docs).toEqual([{ positive: true, caught: false }]);
  });
});
