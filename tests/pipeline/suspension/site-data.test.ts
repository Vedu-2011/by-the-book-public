import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assertSavedDownload, buildSuspensionData, readableSchools } from "../../../research/suspension/site-data";
import { parseCdeTsv } from "../../../pipeline/practice/defiance";
import { SuspensionFileSchema } from "../../../research/suspension/site-schema";

const header = [
  "AcademicYear", "AggregateLevel", "CountyCode", "DistrictCode", "SchoolCode",
  "CountyName", "DistrictName", "SchoolName", "CharterYN", "ReportingCategory",
  "CumulativeEnrollment", "Total Suspensions", "Unduplicated Count of Students Suspended (Defiance-Only)",
  "Suspension Count Defiance-Only",
].join("\t");

function cdeRow(school: string, edits: { year?: string; level?: string; group?: string; counts?: string[] } = {}) {
  return [
    edits.year ?? "2025-26", edits.level ?? "S", "01", "12345", school,
    "Example County", "Example District", "Example School", "No", edits.group ?? "TA",
    ...(edits.counts ?? ["200", "8", "2", "3"]),
  ].join("\t");
}

function result(school: string, textStatus = "ok") {
  return { cds: `0112345${school}`, docs: [{ textStatus }] };
}

const tsv = (...lines: string[]) => [header, ...lines].join("\n");

describe("California school suspension data", () => {
  it("covers all readable results once and uses only the exact CDE school-year total", () => {
    const first = result("0000001");
    const second = result("0000002");
    const { rows } = buildSuspensionData(tsv(
      cdeRow("0000001", { group: "RE_A" }),
      cdeRow("0000000", { level: "D" }),
      cdeRow("0000002", { year: "2024-25" }),
      cdeRow("0000001"),
      cdeRow("0000003"),
    ), [second, first, first, result("0000003", "scanned")]);

    expect(rows).toEqual([
      { cds: first.cds, year: "2025-26", enrollment: 200, totalSuspensions: 8, defianceOnlySuspensions: 3, defianceOnlySuspensionsPer100: 1.5 },
      { cds: second.cds, year: "2025-26", enrollment: null, totalSuspensions: null, defianceOnlySuspensions: null, defianceOnlySuspensionsPer100: null },
    ]);
  });

  it("preserves suppression and zero independently and requires positive enrollment for a rate", () => {
    const { rows } = buildSuspensionData(tsv(
      cdeRow("0000001", { counts: ["200", "8", "*", "*"] }),
      cdeRow("0000002", { counts: ["*", "0", "0", "0"] }),
      cdeRow("0000003", { counts: ["0", "*", "0", "0"] }),
      cdeRow("0000004", { counts: ["200", "0", "0", "0"] }),
    ), [result("0000001"), result("0000002"), result("0000003"), result("0000004")]);

    expect(rows).toMatchObject([
      { enrollment: 200, totalSuspensions: 8, defianceOnlySuspensions: null, defianceOnlySuspensionsPer100: null },
      { enrollment: null, totalSuspensions: 0, defianceOnlySuspensions: 0, defianceOnlySuspensionsPer100: null },
      { enrollment: 0, totalSuspensions: null, defianceOnlySuspensions: 0, defianceOnlySuspensionsPer100: null },
      { enrollment: 200, totalSuspensions: 0, defianceOnlySuspensions: 0, defianceOnlySuspensionsPer100: 0 },
    ]);
  });

  it("rejects duplicate totals and malformed counts", () => {
    const target = result("0000001");
    const row = cdeRow("0000001");
    expect(() => buildSuspensionData(tsv(row, row), [target])).toThrow("Duplicate CDE school total");
    expect(() => buildSuspensionData(tsv(cdeRow("0000001", { counts: ["200", "8", "2", "-3"] })), [target]))
      .toThrow("Invalid CDE count");
  });

  it("validates the shipped file and rejects any extra analytical fields", () => {
    const data = SuspensionFileSchema.parse(JSON.parse(readFileSync("public-data/live/suspension/ca.json", "utf8")));
    expect(data.source).toEqual({
      url: "https://www3.cde.ca.gov/demo-downloads/discipline/suspension26.txt",
      downloadedOn: "2026-12-05",
    });
    expect(data.rows.length).toBeGreaterThan(0);
    const codes = data.rows.map((row) => row.cds);
    expect(codes).toEqual([...new Set(codes)].sort());
    expect(SuspensionFileSchema.safeParse({ ...data, rows: [{ ...data.rows[0], regression: 1 }] }).success).toBe(false);
  });

  it("ships exactly one row for every published school with a readable handbook", () => {
    const dir = "public-data/live/results";
    const results = readdirSync(dir)
      .filter((file) => file.endsWith(".json"))
      .map((file) => JSON.parse(readFileSync(join(dir, file), "utf8")) as unknown);
    const data = SuspensionFileSchema.parse(JSON.parse(readFileSync("public-data/live/suspension/ca.json", "utf8")));
    expect(data.rows.map((row) => row.cds)).toEqual([...readableSchools(results)].sort());
  });

  it("keeps an empty last cell in the last row (trailing tab) instead of trimming it away", () => {
    const text = tsv(cdeRow("0000001"), cdeRow("0000002", { counts: ["200", "8", "2", ""] })) + "\r\n";
    const rows = parseCdeTsv(text);
    expect(rows).toHaveLength(2);
    expect(rows[1]["Suspension Count Defiance-Only"]).toBe("");
    const { rows: out } = buildSuspensionData(text, [result("0000002")]);
    expect(out[0]).toMatchObject({ enrollment: 200, defianceOnlySuspensions: null, defianceOnlySuspensionsPer100: null });
  });

  it("only accepts the exact saved download before stamping its date", () => {
    expect(() => assertSavedDownload(new TextEncoder().encode("not the CDE file"))).toThrow("suspension26.txt changed");
  });
});
