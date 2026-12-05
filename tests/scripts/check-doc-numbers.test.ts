import { describe, expect, it } from "vitest";
import { buildChecks, scanText } from "@/scripts/check-doc-numbers";

describe("documentation number checker", () => {
  it("accepts current state and law-specific handbook counts", () => {
    const checks = buildChecks();
    expect(scanText("California has 1,294 handbooks read and 76 with a clear match.", "fixture", checks)).toEqual([]);
    expect(scanText("Rule counts: 59 California recess handbooks, 19 California defiance handbooks, 30 Illinois recess handbooks.", "fixture", checks)).toEqual([]);
  });

  it("checks combined four-state reads and findings", () => {
    const checks = buildChecks();
    expect(scanText("Across four states: 2,085 handbooks read across four states; 120 findings appear to conflict; 106 California and Illinois results are benchmark-supported.", "fixture", checks)).toEqual([]);
    expect(scanText("Together, 2,084 handbooks read across four states and 119 findings appear to conflict.", "fixture", checks)).toEqual(expect.arrayContaining([
      expect.objectContaining({ metric: "combined handbooks read", expected: 2085, found: 2084 }),
      expect.objectContaining({ metric: "combined findings that appear to conflict", expected: 120, found: 119 }),
    ]));
  });

  it("reports a stale headline with its metric and expected value", () => {
    const [mismatch] = scanText("California lists 1,293 handbooks read.", "README.md", buildChecks());
    expect(mismatch).toMatchObject({ metric: "California handbooks read", expected: 1294, found: 1293 });
  });

  it("checks round-specific baseline results from the published baseline", () => {
    const mismatch = scanText("Plain AI without the law found 1/10 known cases in round 1.", "docs/DEVPOST.md", buildChecks());
    expect(mismatch).toContainEqual(expect.objectContaining({ metric: "plain AI baseline known cases", expected: 0, found: 1 }));
  });
});
