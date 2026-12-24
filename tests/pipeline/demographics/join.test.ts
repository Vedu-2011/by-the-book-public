import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEMOGRAPHICS_COLUMNS, joinDemographics, joinRates, localeGroupOf, sizeBand, stateLeaidOf, toCsv, wilson,
  type NcesDistrict, type WantedDistrict,
} from "@/pipeline/demographics/join";
import { handbookDistricts } from "@/pipeline/demographics/build";

const nces: NcesDistrict[] = [
  { leaid: "0600001", stLeaid: "CA-1975309", state: "CA", name: "Acton-Agua Dulce Unified", leaType: "Regular", charterLea: "Not a charter district", operationalSchools: 3 },
  { leaid: "4000013", stLeaid: "OK-02-I093", state: "OK", name: "TIMBERLAKE", leaType: "Regular", charterLea: "Not a charter district", operationalSchools: 2 },
  { leaid: "5400030", stLeaid: "WV-0200000", state: "WV", name: "Barbour County Schools", leaType: "Regular", charterLea: "No", operationalSchools: 7 },
  { leaid: "5400099", stLeaid: "WV-X", state: "WV", name: "West Virginia Virtual Academy", leaType: "Charter", charterLea: "Yes", operationalSchools: 1 },
];
const want = (w: Partial<WantedDistrict>): WantedDistrict => ({ state: "CA", leaid: null, stateCode: null, name: "", source: "handbook_dataset", handbooks: 0, handbooksWithClear: 0, ...w });

describe("district demographics join", () => {
  it("maps state district codes to CCD ST_LEAID", () => {
    expect(stateLeaidOf("OK", "02-I093")).toBe("OK-02-I093");
    expect(stateLeaidOf("IL", "01001001026")).toBe("IL-01-001-0010-26");
    expect(stateLeaidOf("IL", "050160650042006")).toBe("IL-05-016-0650-04");
    expect(stateLeaidOf("WV", "WV-D2")).toBe("WV-0200000");
    expect(stateLeaidOf("CA", "anything")).toBeNull();
  });

  it("bands enrollment and groups locale codes", () => {
    expect([sizeBand(null), sizeBand(999), sizeBand(1000), sizeBand(24_999), sizeBand(25_000)]).toEqual(["", "under 1,000", "1,000-4,999", "5,000-24,999", "25,000+"]);
    expect([localeGroupOf("11"), localeGroupOf("23"), localeGroupOf("32"), localeGroupOf("43"), localeGroupOf("")]).toEqual(["city", "suburb", "town", "rural", ""]);
  });

  it("joins by NCES id, state id and unique name, merges groups into one row, and lists misses", () => {
    const wanted = [
      want({ leaid: "0600001", handbooks: 1, handbooksWithClear: 1 }),
      want({ leaid: "0600001", handbooks: 1 }),
      want({ leaid: "0600001", source: "national_sample" }),
      want({ state: "OK", stateCode: "02-I093", name: "TIMBERLAKE" }),
      want({ state: "OK", stateCode: "72-E022", name: "UNDER THE CANOPY SCHOOL" }),
      want({ state: "WV", stateCode: "WV-D2", source: "state_crawl" }),
      want({ state: "WV", stateCode: "WV-D108", name: "West Virginia Virtual Academy", source: "state_crawl" }),
    ];
    const { rows, unmatched } = joinDemographics(wanted, nces, new Map([["0600001", 1200]]), new Map([["0600001", "41"]]));
    expect(rows.map((r) => [r.leaid, r.join_method])).toEqual([["0600001", "nces_id"], ["4000013", "state_id"], ["5400030", "state_id"], ["5400099", "name"]]);
    const ca = rows[0];
    expect(ca).toMatchObject({ enrollment: 1200, size_band: "1,000-4,999", locale_group: "rural", handbooks_in_dataset: 2, handbooks_with_clear_finding: 1, in_handbook_dataset: true, in_national_sample: true, in_state_crawl: false });
    expect(rows[1]).toMatchObject({ enrollment: null, size_band: "", locale_group: "" });
    expect(unmatched).toEqual([expect.objectContaining({ state: "OK", id: "72-E022" })]);
    expect(joinRates(wanted, nces)).toContainEqual({ state: "OK", source: "handbook_dataset", wanted: 2, matched: 1 });
    expect(joinRates(wanted, nces)).toContainEqual({ state: "CA", source: "handbook_dataset", wanted: 1, matched: 1 });
    // One district under two ids (NCES id + a state code that resolves to it) counts once.
    const twoSpellings = [want({ state: "OK", stateCode: "02-I093" }), want({ state: "OK", leaid: "4000013" })];
    expect(joinRates(twoSpellings, nces)).toEqual([{ state: "OK", source: "handbook_dataset", wanted: 1, matched: 1 }]);
  });

  it("reads Oklahoma's district code out of the state school id", () => {
    const [ok, ca] = handbookDistricts([
      { state: "OK", nces_district_id: "", state_school_id: "01-C019:105", district_name: "PEAVINE", findings_clear: "0" },
      { state: "CA", nces_district_id: "0691051", state_school_id: "x", district_name: "Alameda COE", findings_clear: "2" },
    ]);
    expect(ok).toMatchObject({ leaid: null, stateCode: "01-C019", handbooksWithClear: 0 });
    expect(ca).toMatchObject({ leaid: "0691051", stateCode: null, handbooksWithClear: 1 });
  });

  it("computes Wilson intervals", () => {
    const w = wilson(5, 10);
    expect(w.low).toBeCloseTo(0.2366, 3);
    expect(w.high).toBeCloseTo(0.7634, 3);
    expect(wilson(0, 0)).toEqual({ low: 0, high: 0 });
  });

  it("quotes CSV cells that need it", () => {
    const csv = toCsv([{ ...joinDemographics([want({ leaid: "0600001" })], [{ ...nces[0], name: 'A, "B"' }], new Map(), new Map()).rows[0] }]);
    expect(csv.split("\n")[0]).toBe(DEMOGRAPHICS_COLUMNS.join(","));
    expect(csv).toContain('"A, ""B"""');
  });
});

describe("published district demographics file", () => {
  const root = process.cwd();
  const canonical = readFileSync(path.join(root, "data/derived/district-demographics.csv"), "utf8");
  const served = readFileSync(path.join(root, "public-data/derived/district-demographics.csv"), "utf8");

  it("the served copy is byte-identical to data/derived", () => {
    expect(served).toBe(canonical);
  });

  it("has the documented header, unique 7-digit ids", () => {
    const lines = canonical.trim().split("\n");
    expect(lines[0]).toBe(DEMOGRAPHICS_COLUMNS.join(","));
    const ids = lines.slice(1).map((l) => l.split(",")[0]);
    expect(ids.every((id) => /^\d{7}$/.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("descriptive table", () => {
  it("counts districts with a clear finding per group and labels itself descriptive", async () => {
    const { tally, descriptiveMarkdown } = await import("@/pipeline/demographics/descriptive");
    const rows = [
      { state: "CA", in_handbook_dataset: "true", locale_group: "city", size_band: "25,000+", handbooks_with_clear_finding: "2" },
      { state: "CA", in_handbook_dataset: "true", locale_group: "city", size_band: "under 1,000", handbooks_with_clear_finding: "0" },
      { state: "CA", in_handbook_dataset: "false", locale_group: "city", size_band: "", handbooks_with_clear_finding: "0" },
    ];
    expect(tally(rows.slice(0, 2), "locale_group", ["city", "rural"])).toEqual([{ group: "city", n: 2, k: 1 }, { group: "rural", n: 0, k: 0 }]);
    const md = descriptiveMarkdown(rows);
    expect(md).toContain("**Descriptive, not causal.**");
    expect(md).toContain("2 districts in CA");
    expect(md).toContain("| city | 2 | 1 | 50.0% |");
  });
});
