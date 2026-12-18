import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SuspensionFileSchema, SuspensionSummarySchema } from "../../../research/suspension/site-schema";
import { buildSuspensionSummary } from "../../../research/suspension/summary";

const source = { url: "https://example.org/s.txt", downloadedOn: "2026-12-05" };
const row = (cds: string, defianceOnlySuspensions: number | null) => ({
  cds, year: "2025-26", enrollment: 100, totalSuspensions: 5, defianceOnlySuspensions,
  defianceOnlySuspensionsPer100: defianceOnlySuspensions === null ? null : defianceOnlySuspensions,
});
const finding = (ruleId: string, level: "clear" | "possible", status: "open" | "fixed" | "hidden" = "open") =>
  ({ ruleId, level, status });

describe("written vs. real summary", () => {
  it("counts only schools with an open, clear defiance finding, split by what they reported", () => {
    const file = { source, rows: [row("11111111111111", 3), row("22222222222222", 0), row("33333333333333", null), row("44444444444444", 9), row("55555555555555", 7)] };
    const summary = buildSuspensionSummary(file, [
      { cds: "11111111111111", findings: [finding("defiance-suspension", "clear"), finding("defiance-suspension", "clear")] },
      { cds: "22222222222222", findings: [finding("defiance-suspension", "clear")] },
      { cds: "33333333333333", findings: [finding("defiance-suspension", "clear")] },
      { cds: "66666666666666", findings: [finding("defiance-suspension", "clear")] }, // no state row at all
      { cds: "44444444444444", findings: [finding("defiance-suspension", "possible")] },
      { cds: "55555555555555", findings: [finding("defiance-suspension", "clear", "fixed"), finding("other-law", "clear")] },
    ]);
    expect(summary).toEqual({ year: "2025-26", source, flaggedSchools: 4, reportedAny: 1, reportedNone: 1, noStateNumber: 2 });
  });

  it("refuses a file that mixes school years", () => {
    const file = { source, rows: [row("11111111111111", 1), { ...row("22222222222222", 1), year: "2024-25" }] };
    expect(() => buildSuspensionSummary(file, [])).toThrow("one school year");
  });

  it("matches the shipped summary.json (rerun research/suspension/build-summary.ts after new results)", () => {
    const dir = "public-data/live/results";
    const results = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as unknown);
    const file = SuspensionFileSchema.parse(JSON.parse(readFileSync("public-data/live/suspension/ca.json", "utf8")));
    const shipped = SuspensionSummarySchema.parse(JSON.parse(readFileSync("public-data/live/suspension/summary.json", "utf8")));
    expect(buildSuspensionSummary(file, results)).toEqual(shipped);
    expect(shipped.reportedAny + shipped.reportedNone + shipped.noStateNumber).toBe(shipped.flaggedSchools);
  });
});
