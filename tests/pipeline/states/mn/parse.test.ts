import { describe, expect, it } from "vitest";
import { buildTargets } from "@/pipeline/find/targets";
import { parseMnDirectory, parseMnGrades, type MnCounty, type MnDistrictRow, type MnSchoolRow } from "@/pipeline/states/mn/parse";

const square: MnCounty[] = [{ name: "Sample County", rings: [[[-94, 45], [-93, 45], [-93, 46], [-94, 46], [-94, 45]]] }];
const districtRows: MnDistrictRow[] = [{ SD_ORGID: "10625000000", FORMID: "0625-01", UNI_NAM: "Sample District", WEB_URL: "sample-district.test" }];
const school = (overrides: Partial<MnSchoolRow> = {}): MnSchoolRow => ({
  ORGID_NUM: "10625552000",
  FORMID: "0625-01-552",
  distorgid: "10625000000",
  SCHNAME: "Sample Elementary",
  CITY: "Sample City",
  GRADE: "EC-5",
  CLASS: "10",
  FED_SCHNUM: "273384002454",
  WEB_URL: "sample-elementary.test",
  x: -93.5,
  y: 45.5,
  ...overrides,
});

describe("parseMnGrades", () => {
  it("reads Minnesota grade ranges and lists", () => {
    expect(parseMnGrades("EC-5")).toEqual({ low: "EC", high: "5", elementary: true });
    expect(parseMnGrades("K,6-8")).toEqual({ low: "K", high: "8", elementary: true });
    expect(parseMnGrades("7-12")).toEqual({ low: "7", high: "12", elementary: false });
  });

  it("rejects unknown or malformed grade values", () => {
    expect(parseMnGrades("Adult")).toBeNull();
    expect(parseMnGrades("K-5-8")).toBeNull();
    expect(parseMnGrades("")).toBeNull();
    expect(parseMnGrades("EC,PK")?.elementary).toBe(false);
  });
});

describe("parseMnDirectory", () => {
  it("keeps public elementary schools, joins district and county, and normalizes websites", () => {
    const result = parseMnDirectory([school(), school({ ORGID_NUM: "10625553000", FORMID: "0626-02-001", charter: true })], districtRows, square);
    expect(result.schools).toHaveLength(2);
    expect(result.schools[0]).toMatchObject({
      cds: "06250155200000",
      districtCds: "06250100000000",
      district: "Sample District",
      county: "Sample County",
      city: "Sample City",
      gradeLow: "EC",
      gradeHigh: "5",
      charter: false,
      website: "https://sample-elementary.test/",
      lat: 45.5,
      lng: -93.5,
      state: "MN",
    });
    expect(result.schools[1]).toMatchObject({ charter: true, district: "Sample Elementary", districtCds: "06260200000000" });
    expect(result.districts).toContainEqual({ cds: "06260200000000", name: "Sample Elementary", county: "Unknown", website: "" });
    expect(result.districts[0]).toMatchObject({ name: "Sample District", website: "https://sample-district.test/" });
  });

  it("drops non-elementary grades and other classifications, but retains an unmatched school using FORMID", () => {
    const result = parseMnDirectory([
      school({ GRADE: "7-12" }),
      school({ CLASS: "20", ORGID_NUM: "10625554000" }),
      school({ distorgid: "19999000000", FORMID: "9999-01-001", ORGID_NUM: "19999111000" }),
    ], districtRows, square);
    expect(result.schools).toHaveLength(1);
    expect(result.schools[0]).toMatchObject({ districtCds: "99990100000000", district: "Unknown" });
    expect(result.skipped).toEqual({ "no grades K–5": 1, "not elementary classification": 1, "district join fallback (school retained)": 1 });
  });

  it("uses Unknown when a school falls outside the supplied county boundaries", () => {
    const result = parseMnDirectory([school({ x: -92, y: 44 })], districtRows, square);
    expect(result.schools[0].county).toBe("Unknown");
  });

  it("keeps a charter in its own scope instead of crawling the authorizer site", () => {
    const result = parseMnDirectory([
      school({ ORGID_NUM: "10625553000", FORMID: "0626-02-001", charter: true }),
    ], districtRows, square);
    expect(buildTargets(result.schools, result.districts)).toEqual([
      expect.objectContaining({ scope: "school", url: "https://sample-elementary.test/" }),
    ]);
  });
});
