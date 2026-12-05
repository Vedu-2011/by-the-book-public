import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDefianceData, collectTargets, parseCdeTsv } from "../../../pipeline/practice/defiance";

const fixtureDir = join(process.cwd(), "tests/pipeline/practice/fixtures");
const newestText = readFileSync(join(fixtureDir, "newest.tsv"), "utf8");
const beforeText = readFileSync(join(fixtureDir, "before-change.tsv"), "utf8");
const schoolCds = "19647330121079";
const districtFallbackSchool = "07617966005045";
const districtCds = "07617960000000";

const results = [
  {
    docs: [{ cds: schoolCds, districtCds: "19647330000000", scope: "school", title: "Sample School" }],
    findings: [{ cds: schoolCds, ruleId: "defiance-suspension", level: "clear" }],
  },
  {
    docs: [{ cds: districtFallbackSchool, districtCds, scope: "school", title: "Sample School" }],
    findings: [{ cds: districtFallbackSchool, ruleId: "defiance-suspension", level: "clear" }],
  },
  {
    docs: [{ cds: "07617960000000", districtCds, scope: "district", title: "Sample District" }],
    findings: [{ cds: "07617960000000", ruleId: "defiance-suspension", level: "clear" }],
  },
];

describe("CDE defiance suspension data", () => {
  it("uses the all-students statewide totals from both years", () => {
    const data = buildDefianceData({ newest: "2025-26", beforeChange: "2021-22", newestText, beforeText, results, generatedAt: "2026-11-28T00:00:00.000Z", dateRead: "2026-11-28" });
    expect(data.statewide).toEqual([
      { year: "2025-26", defianceOnlySuspensions: 8574 },
      { year: "2021-22", defianceOnlySuspensions: 21465 },
    ]);
  });

  it("prefers the school row and falls back to a district row when school data is absent", () => {
    const data = buildDefianceData({ newest: "2025-26", beforeChange: "2021-22", newestText, beforeText, results, generatedAt: "2026-11-28T00:00:00.000Z", dateRead: "2026-11-28" });
    const newest = data.rows.filter((row) => row.year === "2025-26");
    expect(newest.find((row) => row.cds === schoolCds)).toMatchObject({ level: "school", name: "Sample School", defianceOnlySuspensions: 1, studentsDefianceOnly: 1 });
    expect(newest.find((row) => row.cds === districtCds)).toMatchObject({ level: "district", name: "Sample District", defianceOnlySuspensions: 104, studentsDefianceOnly: 98 });
    expect(newest.filter((row) => row.cds === districtCds)).toHaveLength(1);
  });

  it("preserves asterisks as null and marks the row suppressed", () => {
    const suppressed = newestText.replace("\t0\t0\t0\t0\t1\t0", "\t0\t0\t0\t0\t*\t0");
    const targets = new Map([[schoolCds, { districtCds: "19647330000000", name: "Ararat Charter" }]]);
    const row = (awaitableBuild(suppressed, targets)).rows.find((item) => item.year === "2025-26");
    expect(row).toMatchObject({ defianceOnlySuspensions: null, suppressed: true });
  });

  it("parses actual tab-delimited records and ignores subgroup rows", () => {
    const records = parseCdeTsv(newestText);
    expect(records).toHaveLength(3);
    expect(records[1]?.ReportingCategory).toBe("TA");
    expect(collectTargets(results).size).toBe(3);
  });
});

function awaitableBuild(newest: string, targets: Map<string, { districtCds: string; name: string }>) {
  const chosen = [...targets.entries()].map(([cds, target]) => ({
    docs: [{ cds, districtCds: target.districtCds, scope: "school", title: target.name }],
    findings: [{ cds, ruleId: "defiance-suspension", level: "clear" }],
  }));
  return buildDefianceData({ newest: "2025-26", beforeChange: "2021-22", newestText: newest, beforeText, results: chosen, generatedAt: "2026-11-28T00:00:00.000Z", dateRead: "2026-11-28" });
}
