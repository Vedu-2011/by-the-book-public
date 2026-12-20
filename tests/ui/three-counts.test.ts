import { describe, expect, it } from "vitest";
import { threeCountsFrom } from "@/lib/ui/three-counts";

describe("threeCountsFrom", () => {
  it("splits school-level rows into the California + Illinois part and the rest", () => {
    // Arrange: the Dec 17 published counts (docs/JUDGE-SWEEP.md).
    const rowsByState = { CA: 293, IL: 89, MN: 14, OK: 6 };

    // Act
    const counts = threeCountsFrom(120, rowsByState);

    // Assert
    expect(counts).toEqual({ handbooks: 120, rows: 402, caIlRows: 382, otherRows: 20 });
  });

  it("treats a missing state as zero rows", () => {
    expect(threeCountsFrom(5, { CA: 7 })).toEqual({ handbooks: 5, rows: 7, caIlRows: 7, otherRows: 0 });
  });
});
