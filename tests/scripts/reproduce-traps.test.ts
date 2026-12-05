import { describe, expect, it } from "vitest";
import { runTrapCases } from "@/scripts/reproduce-traps";

describe("published trap cases", () => {
  it("runs every documented fixture against the production validators", async () => {
    const report = await runTrapCases();
    expect(report.total).toBe(32);
    expect(report.results.map((row) => row.id)).toContain("prompt-injection-in-handbook");
    expect(report.results.filter((row) => !row.passed).map((row) => row.id)).toEqual([
      "document-exception-later",
      "defiance-exception-later",
    ]);
  });
});
