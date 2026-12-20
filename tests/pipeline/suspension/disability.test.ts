import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDisabilitySummary } from "../../../research/suspension/disability-summary";
import { buildDisabilityData, SUSPENSION_FILE_SHA256 } from "../../../research/suspension/site-data";
import {
  DisabilityFileSchema,
  DisabilitySummarySchema,
  SuspensionFileSchema,
} from "../../../research/suspension/site-schema";

const header = [
  "AcademicYear", "AggregateLevel", "CountyCode", "DistrictCode", "SchoolCode",
  "CountyName", "DistrictName", "SchoolName", "CharterYN", "ReportingCategory",
  "CumulativeEnrollment", "Total Suspensions", "Unduplicated Count of Students Suspended (Defiance-Only)",
  "Suspension Count Defiance-Only",
].join("\t");

function cdeRow(school: string, group: string, counts: string[]) {
  return ["2025-26", "S", "01", "12345", school, "County", "District", "School", "No", group, ...counts].join("\t");
}
const result = (school: string) => ({ cds: `0112345${school}`, docs: [{ textStatus: "ok" }] });
const tsv = (...lines: string[]) => [header, ...lines].join("\n");

const loadResults = () => {
  const dir = "public-data/live/results";
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as unknown);
};
const readJson = (name: string) => JSON.parse(readFileSync(`public-data/live/suspension/${name}`, "utf8")) as unknown;

describe("students-with-disabilities suspension data", () => {
  it("uses only the SD rows, never the all-students row, and keeps hidden cells null", () => {
    const { rows, studentGroup } = buildDisabilityData(tsv(
      cdeRow("0000001", "TA", ["500", "40", "9", "9"]),
      cdeRow("0000001", "SD", ["60", "12", "3", "4"]),
      cdeRow("0000002", "TA", ["500", "40", "9", "9"]),
      cdeRow("0000002", "SD", ["20", "*", "*", "*"]),
      cdeRow("0000003", "TA", ["300", "5", "0", "0"]),
      cdeRow("0000004", "SD", ["50", "0", "0", "0"]),
    ), [result("0000001"), result("0000002"), result("0000003"), result("0000004")]);

    expect(studentGroup).toBe("SD");
    expect(rows).toEqual([
      { cds: "01123450000001", year: "2025-26", enrollment: 60, totalSuspensions: 12, defianceOnlySuspensions: 4, defianceOnlySuspensionsPer100: 4 * 100 / 60 },
      { cds: "01123450000002", year: "2025-26", enrollment: 20, totalSuspensions: null, defianceOnlySuspensions: null, defianceOnlySuspensionsPer100: null },
      { cds: "01123450000003", year: "2025-26", enrollment: null, totalSuspensions: null, defianceOnlySuspensions: null, defianceOnlySuspensionsPer100: null },
      { cds: "01123450000004", year: "2025-26", enrollment: 50, totalSuspensions: 0, defianceOnlySuspensions: 0, defianceOnlySuspensionsPer100: 0 },
    ]);
  });

  it("rejects a second SD row for the same school", () => {
    const row = cdeRow("0000001", "SD", ["60", "12", "3", "4"]);
    expect(() => buildDisabilityData(tsv(row, row), [result("0000001")])).toThrow("Duplicate CDE school");
  });

  it("validates the shipped file: same schools as ca.json, cited source, no extra fields", () => {
    const swd = DisabilityFileSchema.parse(readJson("ca-disability.json"));
    const all = SuspensionFileSchema.parse(readJson("ca.json"));
    expect(swd.studentGroup).toBe("SD");
    expect(swd.source.layoutUrl).toBe("https://www.cde.ca.gov/ds/ad/fssd.asp");
    expect(swd.source.downloadedOn).toBe(all.source.downloadedOn);
    expect(swd.rows.map((r) => r.cds)).toEqual(all.rows.map((r) => r.cds));
    for (const row of swd.rows) {
      const base = all.rows.find((r) => r.cds === row.cds);
      // A subgroup can never have more students or suspensions than the whole school.
      if (row.enrollment !== null && base?.enrollment != null) expect(row.enrollment).toBeLessThanOrEqual(base.enrollment);
      if (row.defianceOnlySuspensions !== null && base?.defianceOnlySuspensions != null) {
        expect(row.defianceOnlySuspensions).toBeLessThanOrEqual(base.defianceOnlySuspensions);
      }
    }
    expect(DisabilityFileSchema.safeParse({ ...swd, rows: [{ ...swd.rows[0], causes: 1 }] }).success).toBe(false);
  });

  it("recomputes every shipped row from the raw CDE file when it is saved on this machine", () => {
    const rawPath = join(process.env.DATA_DIR ?? join(homedir(), "Hackathons/GenHacks/data"), "suspension-study", "suspension26.txt");
    if (!existsSync(rawPath)) return; // CI has no raw download; the other tests still check the shipped file.
    const raw = readFileSync(rawPath);
    expect(createHash("sha256").update(raw).digest("hex")).toBe(SUSPENSION_FILE_SHA256);
    // Independent reader: plain split on tabs by column NAME, no shared parser.
    const lines = new TextDecoder("windows-1252").decode(raw).split(/\r?\n/).filter((l) => l.length > 0);
    const cols = lines[0].split("\t");
    const at = (name: string) => cols.indexOf(name);
    const swdByCds = new Map<string, string[]>();
    for (const line of lines.slice(1)) {
      const c = line.split("\t");
      if (c[at("AcademicYear")] !== "2025-26" || c[at("AggregateLevel")] !== "S" || c[at("ReportingCategory")] !== "SD") continue;
      swdByCds.set(c[at("CountyCode")] + c[at("DistrictCode")] + c[at("SchoolCode")], c);
    }
    const num = (cell: string | undefined) => (cell === undefined || cell.trim() === "*" || cell.trim() === "" ? null : Number(cell.trim()));
    const shipped = DisabilityFileSchema.parse(readJson("ca-disability.json"));
    for (const row of shipped.rows) {
      const c = swdByCds.get(row.cds);
      expect(row.enrollment, row.cds).toBe(c ? num(c[at("CumulativeEnrollment")]) : null);
      expect(row.totalSuspensions, row.cds).toBe(c ? num(c[at("Total Suspensions")]) : null);
      expect(row.defianceOnlySuspensions, row.cds).toBe(c ? num(c[at("Suspension Count Defiance-Only")]) : null);
    }
  });
});

describe("students-with-disabilities summary", () => {
  const source = { url: "https://example.org/s.txt", downloadedOn: "2026-12-05", layoutUrl: "https://example.org/layout" };
  const row = (cds: string, enrollment: number | null, defianceOnlySuspensions: number | null) => ({
    cds, year: "2025-26", enrollment, totalSuspensions: 1, defianceOnlySuspensions, defianceOnlySuspensionsPer100: null,
  });
  const flagged = (cds: string) => ({ cds, findings: [{ ruleId: "defiance-suspension", level: "clear", status: "open" }] });

  it("splits flagged schools by the disability count and totals only schools where both numbers exist", () => {
    const swd = { source, studentGroup: "SD" as const, rows: [row("11111111111111", 20, 2), row("22222222222222", 10, 0), row("33333333333333", 10, null), row("44444444444444", 30, 5), row("55555555555555", 15, 1)] };
    const all = { source: { url: source.url, downloadedOn: source.downloadedOn }, rows: [row("11111111111111", 100, 4), row("22222222222222", 80, 0), row("33333333333333", 70, 6), row("44444444444444", 90, null), row("55555555555555", 60, 3)] };
    const summary = buildDisabilitySummary(swd, all, [
      flagged("11111111111111"), flagged("22222222222222"), flagged("33333333333333"), flagged("44444444444444"),
      flagged("66666666666666"), // flagged, no state row at all
      { cds: "55555555555555", findings: [{ ruleId: "defiance-suspension", level: "possible", status: "open" }] },
    ]);
    expect(summary).toEqual({
      year: "2025-26", source, flaggedSchools: 5,
      reportedAny: 2, reportedNone: 1, noStateNumber: 2,
      bothPublishedSchools: 2, disabilityEnrollment: 30, allStudentsEnrollment: 180, disabilityDefianceOnly: 2, allStudentsDefianceOnly: 4,
    });
  });

  it("refuses files that mix school years", () => {
    const swd = { source, studentGroup: "SD" as const, rows: [row("11111111111111", 20, 2)] };
    const all = { source: { url: source.url, downloadedOn: source.downloadedOn }, rows: [{ ...row("11111111111111", 100, 4), year: "2024-25" }] };
    expect(() => buildDisabilitySummary(swd, all, [flagged("11111111111111")])).toThrow("one school year");
  });

  it("matches the shipped ca-disability-summary.json (rerun build-disability-summary.ts after new results)", () => {
    const swd = DisabilityFileSchema.parse(readJson("ca-disability.json"));
    const all = SuspensionFileSchema.parse(readJson("ca.json"));
    const shipped = DisabilitySummarySchema.parse(readJson("ca-disability-summary.json"));
    expect(buildDisabilitySummary(swd, all, loadResults())).toEqual(shipped);
    expect(shipped.reportedAny + shipped.reportedNone + shipped.noStateNumber).toBe(shipped.flaggedSchools);
    expect(shipped.disabilityEnrollment).toBeLessThanOrEqual(shipped.allStudentsEnrollment);
    expect(shipped.disabilityDefianceOnly).toBeLessThanOrEqual(shipped.allStudentsDefianceOnly);
  });
});
