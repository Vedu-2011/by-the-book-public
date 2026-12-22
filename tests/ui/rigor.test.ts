import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { baselinePairs, rangesOverlap } from "@/components/rigor-tables";
import { BaselineFileSchema } from "@/lib/ui/baseline";

describe("rigor tables", () => {
  it("says two close scores overlap", () => {
    expect(rangesOverlap({ right: 24, of: 25 }, { right: 20, of: 24 })).toBe(true);
  });

  it("says far-apart scores do not overlap", () => {
    expect(rangesOverlap({ right: 100, of: 100 }, { right: 10, of: 100 })).toBe(false);
  });

  it("pairs every By the Book baseline row with a plain-AI-with-law row from the published file", () => {
    const file = BaselineFileSchema.parse(JSON.parse(readFileSync("public-data/live/baseline.json", "utf8")));
    const pairs = baselinePairs(file);
    expect(pairs.length).toBeGreaterThan(0);
    for (const p of pairs) {
      expect(p.btb.right).toBeLessThanOrEqual(p.btb.of);
      expect(p.plain.right).toBeLessThanOrEqual(p.plain.of);
    }
  });
});
