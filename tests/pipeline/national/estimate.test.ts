import { describe, expect, it } from "vitest";
import { estimate, type Outcome } from "@/pipeline/national/estimate";

const make = (leaid: string, status: Outcome["status"], yes?: boolean): Outcome => ({
  leaid, stratum: "West-city", weight: 25, status, ...(yes === undefined ? {} : { yes }),
});

describe("national weighted estimate", () => {
  it("estimates a readable yes/no result and keeps missing statuses separate", () => {
    const result = estimate([
      make("a", "read", true), make("b", "read", false),
      make("c", "no handbook found"), make("d", "blocked"), make("e", "couldn't read"),
    ], { "West-city": 100 });
    expect(result.percent).toBe(50);
    expect(result.lower95).toBeLessThan(50);
    expect(result.upper95).toBeGreaterThan(50);
    expect(result).toMatchObject({ read: 2, noHandbookFound: 1, blocked: 1, unreadable: 1, weightedRead: 50 });
  });

  it("returns no estimate when no readable districts have outcomes", () => {
    const result = estimate([make("a", "no handbook found")], {});
    expect(result.percent).toBeNull();
    expect(result.lower95).toBeNull();
    expect(result).toMatchObject({ noHandbookFound: 1, weightedRead: 0 });
  });

  it("keeps uncertainty when every readable sample has the same outcome", () => {
    const result = estimate([make("a", "read", true)], { "West-city": 100 });
    expect(result.percent).toBe(100);
    expect(result.lower95).toBeLessThan(100);
    expect(result.upper95).toBe(100);
  });

  it("counts readable but unlabeled results without guessing an outcome", () => {
    expect(estimate([make("a", "read")], { "West-city": 1 })).toMatchObject({
      percent: null, read: 1, unlabeled: 1, weightedRead: 0,
    });
  });

  it("combines stratum-specific estimates using frame weights", () => {
    const result = estimate([
      ...Array.from({ length: 10 }, (_, i) => ({ ...make(`west-${i}`, "read", true), weight: 10 })),
      ...Array.from({ length: 10 }, (_, i) => ({ ...make(`south-${i}`, "read", false), stratum: "South-rural", weight: 90 })),
    ], { "West-city": 100, "South-rural": 900 });
    expect(result.percent).toBe(10);
    expect(result.lower95).toBeLessThan(10);
    expect(result.upper95).toBeGreaterThan(10);
  });
});
