import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SchoolResultSchema, SchoolSchema, type SchoolResult } from "@/lib/schema";
import { FINDINGS_CSV_COLUMNS, csvCell, findingsCsv, publicResults } from "@/lib/ui/csv";

const SAMPLE = path.resolve(__dirname, "../../public-data/sample");
const schools = SchoolSchema.array().parse(JSON.parse(readFileSync(path.join(SAMPLE, "schools.json"), "utf8")));
const clearResult = SchoolResultSchema.parse(
  JSON.parse(readFileSync(path.join(SAMPLE, "results", "99000010100001.json"), "utf8")),
);

describe("findings CSV", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell('He said "no", then left')).toBe('"He said ""no"", then left"');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(12)).toBe("12");
  });

  it("stops text that starts like a spreadsheet formula from running", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("+1")).toBe(`"'+1"`);
    expect(csvCell("-recess")).toBe(`"'-recess"`);
  });

  it("writes a header and one row per visible finding, with the school's name", () => {
    const csv = findingsCsv([clearResult], schools);
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toBe(FINDINGS_CSV_COLUMNS.join(","));
    expect(lines).toHaveLength(1 + clearResult.findings.length);
    expect(lines[1]).toContain("(sample)");
    expect(lines[1].startsWith(clearResult.cds)).toBe(true);
  });

  it("never includes hidden findings, in the CSV or the JSON download", () => {
    const hidden: SchoolResult = {
      ...clearResult,
      findings: clearResult.findings.map((f) => ({ ...f, status: "hidden" as const })),
    };
    expect(findingsCsv([hidden], schools).trim().split("\r\n")).toHaveLength(1);
    expect(publicResults([hidden])[0].findings).toEqual([]);
    expect(hidden.findings.length).toBeGreaterThan(0); // the input was not changed
  });
});
