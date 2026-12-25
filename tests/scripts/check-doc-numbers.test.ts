import { describe, expect, it } from "vitest";
import { buildChecks, scanText } from "@/scripts/check-doc-numbers";

describe("documentation number checker", () => {
  it("accepts current state and law-specific handbook counts", () => {
    const checks = buildChecks();
    expect(scanText("California has 1,291 handbooks read and 76 with a clear match.", "fixture", checks)).toEqual([]);
    expect(scanText("Rule counts: 59 California recess handbooks, 19 California defiance handbooks, 30 Illinois recess handbooks.", "fixture", checks)).toEqual([]);
  });

  it("checks combined four-state reads and findings", () => {
    const checks = buildChecks();
    expect(scanText("Across four states: 2,082 handbooks read across four states; 120 findings appear to conflict; 106 California and Illinois results are benchmark-supported.", "fixture", checks)).toEqual([]);
    expect(scanText("Together, 2,084 handbooks read across four states and 119 findings appear to conflict.", "fixture", checks)).toEqual(expect.arrayContaining([
      expect.objectContaining({ metric: "combined handbooks read", expected: 2082, found: 2084 }),
      expect.objectContaining({ metric: "combined findings that appear to conflict", expected: 120, found: 119 }),
    ]));
  });

  it("reports a stale headline with its metric and expected value", () => {
    const [mismatch] = scanText("California lists 1,293 handbooks read.", "README.md", buildChecks());
    expect(mismatch).toMatchObject({ metric: "California handbooks read", expected: 1291, found: 1293 });
  });

  it("checks the sentences that say documents instead of handbooks", () => {
    const checks = buildChecks();
    const right = [
      "I pulled the text from 2,082 documents linked from school and district websites, most of them student or family handbooks.",
      "- California: text from 1,291 documents, 76 with a clear finding",
      "California lists 7,680 schools, and I pulled the text from 1,291 California documents.",
      "| Documents I pulled text from | 1,291 | 388 | 296 | 107 | 2,082 |",
    ];
    expect(right.flatMap((line) => scanText(line, "fixture", checks))).toEqual([]);
    const wrong = (line: string) => scanText(line, "fixture", checks).map((m) => [m.metric, m.expected, m.found]);
    expect(wrong("I pulled the text from 2,085 documents linked from school websites.")).toEqual([["combined handbooks read", 2082, 2085]]);
    expect(wrong("- California: text from 1,294 documents")).toEqual([["California handbooks read", 1291, 1294]]);
    expect(wrong("| Documents I pulled text from | 1,291 | 388 | 296 | 107 | 2,085 |")).toEqual([["combined handbooks read", 2082, 2085]]);
  });

  it("checks how many documents have a clear finding, however the sentence says it", () => {
    const checks = buildChecks();
    const right = [
      "- California: text from 1,291 documents, 76 with a clear finding",
      "120 of those documents print a rule that appears to conflict with state law.",
      "120 school documents print a rule that appears to conflict with state law.",
      "The 120 documents are 111 different handbooks.",
      "| Documents with a clear finding | 76 | 30 | 9 | 5 | 120 |",
    ];
    expect(right.flatMap((line) => scanText(line, "fixture", checks))).toEqual([]);
    const wrong = (line: string) => scanText(line, "fixture", checks).map((m) => [m.expected, m.found]);
    expect(wrong("- California: text from 1,291 documents, 99 with a clear finding")).toEqual([[76, 99]]);
    expect(wrong("- Illinois: text from 388 documents, 99 with a clear finding")).toEqual([[30, 99]]);
    expect(wrong("- Minnesota: text from 296 documents, 99 with a clear finding")).toEqual([[9, 99]]);
    expect(wrong("- Oklahoma: text from 107 documents, 99 with a clear finding")).toEqual([[5, 99]]);
    expect(wrong("999 of those documents print a rule that appears to conflict with state law.")).toEqual([[120, 999]]);
    expect(wrong("999 school documents print a rule that appears to conflict with state law.")).toEqual([[120, 999]]);
    expect(wrong("The 120 documents are 999 different handbooks.")).toEqual([[111, 999]]);
    expect(wrong("| Documents with a clear finding | 71 | 31 | 8 | 6 | 121 |")).toEqual([[76, 71], [30, 31], [9, 8], [5, 6], [120, 121]]);
  });

  it("checks round-specific baseline results from the published baseline", () => {
    const mismatch = scanText("Plain AI without the law found 1/10 known cases in round 1.", "docs/DEVPOST.md", buildChecks());
    expect(mismatch).toContainEqual(expect.objectContaining({ metric: "plain AI baseline known cases", expected: 0, found: 1 }));
  });
});
