// /explore (job 210): the rows, the chart counts and the CSV recomputed from the raw data files, not from our loader.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { csvCell, findingsCsv } from "@/lib/ui/csv";
import {
  NO_FILTERS,
  bandOf,
  chartBars,
  countSchools,
  filterRows,
  schoolHref,
  schoolLevelOf,
} from "@/lib/ui/explore-core";
import { loadAllResults, loadSchools } from "@/lib/ui/data";
import { CSV_COLUMNS, exploreCsv, loadExplore } from "@/lib/ui/explore";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

vi.mock("server-only", () => ({}));

const LIVE = path.join(process.cwd(), "public-data", "live");
const readJson = (f: string) => JSON.parse(readFileSync(f, "utf8"));

interface RawFinding {
  cds: string;
  ruleId: string;
  level: string;
  status: string;
}
/** Every non-hidden finding in a results folder, read straight from the files. */
function rawFindings(folder: string): RawFinding[] {
  return readdirSync(folder)
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) => (readJson(path.join(folder, f)).findings as RawFinding[]).filter((x) => x.status !== "hidden"));
}

const data = loadExplore();

describe("explore rows", () => {
  it("has one row per published finding in every live state, counted from the raw files", () => {
    const raw: Record<string, RawFinding[]> = { CA: rawFindings(path.join(LIVE, "results")) };
    for (const st of ["il", "mn", "ok"]) raw[st.toUpperCase()] = rawFindings(path.join(LIVE, "states", st, "results"));
    for (const [state, list] of Object.entries(raw)) {
      const rows = data.rows.filter((r) => r.state === state);
      expect(rows.length, state).toBe(list.length);
      for (const rule of new Set(list.map((f) => f.ruleId))) {
        for (const level of ["clear", "possible"]) {
          expect(rows.filter((r) => r.ruleId === rule && r.level === level).length, `${state} ${rule} ${level}`).toBe(
            list.filter((f) => f.ruleId === rule && f.level === level).length,
          );
        }
      }
    }
    expect(data.rows.length).toBe(Object.values(raw).reduce((a, l) => a + l.length, 0));
  });

  it("chart bars add up to the rows and to the raw files", () => {
    const bars = chartBars(data.rows);
    expect(bars.reduce((a, b) => a + b.clear + b.possible, 0)).toBe(data.rows.length);
    const caDefiance = rawFindings(path.join(LIVE, "results")).filter((f) => f.ruleId === "defiance-suspension");
    const bar = bars.find((b) => b.state === "CA" && b.ruleId === "defiance-suspension");
    expect(bar?.clear).toBe(caDefiance.filter((f) => f.level === "clear").length);
    expect(bar?.possible).toBe(caDefiance.filter((f) => f.level === "possible").length);
  });

  it("ids are unique, every row has a school name and a district", () => {
    expect(new Set(data.rows.map((r) => r.id)).size).toBe(data.rows.length);
    for (const r of data.rows) {
      expect(r.school).not.toBe("");
      expect(r.district).not.toBe("");
    }
  });

  it("gives a suspension band only to California defiance rows", () => {
    for (const r of data.rows) {
      const expected = r.state === "CA" && r.ruleId === "defiance-suspension";
      expect(r.band !== null, r.id).toBe(expected);
    }
  });
});

describe("explore filters", () => {
  const some = data.rows[0];
  it("returns everything with no filters", () => {
    expect(filterRows(data.rows, NO_FILTERS)).toHaveLength(data.rows.length);
  });
  it("each filter keeps only matching rows and they combine", () => {
    const ca = filterRows(data.rows, { ...NO_FILTERS, state: "CA" });
    expect(ca.every((r) => r.state === "CA")).toBe(true);
    const clearRecess = filterRows(data.rows, { ...NO_FILTERS, state: "CA", ruleId: "recess-punishment", level: "clear" });
    expect(clearRecess.length).toBeGreaterThan(0);
    expect(clearRecess.every((r) => r.ruleId === "recess-punishment" && r.level === "clear")).toBe(true);
    const district = filterRows(data.rows, { ...NO_FILTERS, district: some.district.toUpperCase().slice(0, 5) });
    expect(district.length).toBeGreaterThan(0);
    const high = filterRows(data.rows, { ...NO_FILTERS, schoolLevel: "high" });
    expect(high.every((r) => r.schoolLevel === "high")).toBe(true);
    const band = filterRows(data.rows, { ...NO_FILTERS, band: "zero" });
    expect(band.every((r) => r.band === "zero" && r.state === "CA")).toBe(true);
    expect(countSchools(ca)).toBeLessThanOrEqual(ca.length);
  });
  it("a filter nobody matches gives no rows", () => {
    expect(filterRows(data.rows, { ...NO_FILTERS, district: "zzzz-no-such-district" })).toEqual([]);
  });
  it("sorts schools into levels and rates into bands", () => {
    expect(schoolLevelOf("K", "5")).toBe("elementary");
    expect(schoolLevelOf("PK", "6")).toBe("elementary");
    expect(schoolLevelOf("6", "8")).toBe("middle");
    expect(schoolLevelOf("9", "12")).toBe("high");
    expect(schoolLevelOf("K", "12")).toBe("mixed");
    expect(schoolLevelOf("K", "8")).toBe("mixed");
    expect(schoolLevelOf("AD", "AD")).toBe("mixed");
    expect([null, 0, 0.4, 1, 4.9, 5, 20].map(bandOf)).toEqual([
      "noNumber", "zero", "under1", "oneTo5", "oneTo5", "fiveUp", "fiveUp",
    ]);
  });
  it("links each state's school in its own part of the site", () => {
    expect(schoolHref("CA", "123")).toBe("/school/123");
    expect(schoolHref("MN", "123")).toBe("/mn/school/123");
  });
});

describe("explore CSV cells", () => {
  it("match /data/findings.csv for California, column for column", () => {
    const lines = findingsCsv(loadAllResults(), loadSchools()).trim().split("\r\n");
    expect(lines[0]).toBe(CSV_COLUMNS.slice(0, -1).join(","));
    const body = new Set(lines.slice(1));
    const caRows = data.rows.map((r, i) => ({ r, cells: data.cells[i] })).filter((x) => x.r.state === "CA");
    for (const { cells } of caRows) {
      expect(cells).toHaveLength(CSV_COLUMNS.length);
      expect(body.has(cells.slice(0, -1).map(csvCell).join(","))).toBe(true);
    }
    expect(caRows.length).toBe(lines.length - 1);
  });
  it("uses the research dataset's columns and values when it is published", () => {
    const csv = exploreCsv(data);
    expect(csv.kind).toBe("research");
    const header = readFileSync(path.join(LIVE, "..", "research", "findings-ca.csv"), "utf8").split("\n")[0];
    expect(csv.columns.join(",")).toBe(header);
    expect(csv.cells).toHaveLength(data.rows.length);
    const q = csv.columns.indexOf("quote");
    const f = csv.columns.indexOf("finding_id");
    const s = csv.columns.indexOf("state");
    csv.cells.forEach((cells, i) => {
      expect(cells[f]).toBe(data.rows[i].id);
      expect(cells[s]).toBe(data.rows[i].state);
      expect(typeof cells[q]).toBe("string");
    });
  });
  it("ends every row with its state", () => {
    data.rows.forEach((r, i) => expect(data.cells[i].at(-1)).toBe(r.state));
  });
});

describe("explore messages", () => {
  const keys = (o: object): string[] => Object.keys(o).sort();
  it("Spanish has the same keys as English", () => {
    expect(keys(es.explore)).toEqual(keys(en.explore));
    expect(keys(es.explore.bands)).toEqual(keys(en.explore.bands));
    expect(keys(es.explore.schoolLevels)).toEqual(keys(en.explore.schoolLevels));
  });
  it("never blames a school", () => {
    const text = JSON.stringify([en.explore, es.explore]);
    expect(text).not.toMatch(/illegal|violat|broke the law|ilegal|infring/i);
  });
});
