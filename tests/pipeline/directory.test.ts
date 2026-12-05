import { describe, expect, it } from "vitest";
import { SchoolSchema } from "@/lib/schema";
import {
  countByCounty,
  normalizeWebsite,
  parseDirectory,
  parseGradeSpan,
  teachesTkTo6,
} from "@/pipeline/directory/parse";

// A tiny made-up file in the state's layout. County code 99 is not a real county; every name is invented.
const HEADER = [
  "CDSCode", "NCESDist", "StatusType", "County", "District", "School", "City", "Phone", "Ext", "FaxNumber",
  "WebSite", "Charter", "SOC", "GSoffered", "GSserved", "Latitude", "Longitude", "AdmFName", "AdmLName",
];
function row(v: Partial<Record<string, string>>): string {
  const base: Record<string, string> = {
    CDSCode: "99000010000001", NCESDist: "0600000", StatusType: "Active", County: "Madeup",
    District: "Madeup Unified", School: "Maple Test Elementary", City: "Faketown", Phone: "(555) 555-0100",
    Ext: "12", FaxNumber: "(555) 555-0101", WebSite: "www.maple.example.org", Charter: "N", SOC: "60",
    GSoffered: "K-5", GSserved: "K-5", Latitude: "37.5", Longitude: "-122.1", AdmFName: "Pat", AdmLName: "Doe",
  };
  return HEADER.map((h) => v[h] ?? base[h]).join("\t");
}
const FIXTURE = [
  HEADER.join("\t"),
  row({}), // kept
  row({ CDSCode: "99000010000000", School: "No Data", WebSite: "www.district.example.org" }), // district record
  row({ CDSCode: "99000010000002", StatusType: "Closed" }), // closed
  row({ CDSCode: "99000010000003", GSoffered: "9-12", GSserved: "9-12", SOC: "66" }), // high school
  row({ CDSCode: "99000010000004", GSoffered: "P", GSserved: "No Data", SOC: "08" }), // preschool
  row({ CDSCode: "99000010000005", GSoffered: "P-6", Charter: "Y", WebSite: "No Data", Latitude: "No Data" }), // TK charter
  row({ CDSCode: "99000010000006", GSoffered: "No Data", GSserved: "6-8", County: "Otherplace" }), // falls back to served
  row({ CDSCode: "99000010000007", GSoffered: "7-8", GSserved: "7-8" }), // middle only
  row({ CDSCode: "99000010000008", GSoffered: "Adult", SOC: "70" }), // adult ed
  row({ CDSCode: "99000010000009", GSoffered: "9-12", GSserved: "K-12", SOC: "65" }), // offered misses, served counts
].join("\r\n");

describe("directory parse", () => {
  const result = parseDirectory(FIXTURE);

  it("keeps only active schools that teach any of TK/K–6", () => {
    expect(result.schools.map((s) => s.cds)).toEqual(["99000010000001", "99000010000005", "99000010000006", "99000010000009"]);
  });

  it("every kept school passes the strict School contract", () => {
    for (const s of result.schools) expect(() => SchoolSchema.parse(s)).not.toThrow();
  });

  it("uses the served span when the offered one misses TK–6", () => {
    expect(result.schools.find((s) => s.cds === "99000010000009")).toMatchObject({ gradeLow: "K", gradeHigh: "12" });
  });

  it("keeps no phone, fax or administrator names", () => {
    const json = JSON.stringify(result.schools);
    expect(json).not.toMatch(/555|Pat|Doe/);
  });

  it("maps fields: TK grade, charter, district code, website, missing coordinates", () => {
    const tk = result.schools.find((s) => s.cds === "99000010000005")!;
    expect(tk).toMatchObject({ gradeLow: "TK", gradeHigh: "6", charter: true, website: null, lat: null });
    expect(tk.districtCds).toBe("99000010000000");
    const first = result.schools[0];
    expect(first.website).toBe("https://www.maple.example.org/");
    expect(first).toMatchObject({ lat: 37.5, lng: -122.1, city: "Faketown", district: "Madeup Unified" });
  });

  it("collects district records separately", () => {
    expect(result.districts).toEqual([
      { cds: "99000010000000", name: "Madeup Unified", county: "Madeup", website: "https://www.district.example.org/" },
    ]);
  });

  it("counts by county", () => {
    expect(countByCounty(result.schools)).toEqual([["Madeup", 3], ["Otherplace", 1]]);
  });

  it("fails loudly when a needed column is missing", () => {
    expect(() => parseDirectory("CDSCode\tSchool\n")).toThrow(/missing columns/);
  });
});

describe("grade spans", () => {
  it("parses spans and rejects junk", () => {
    expect(parseGradeSpan("K-5")).toEqual({ low: "K", high: "5" });
    expect(parseGradeSpan("P")).toEqual({ low: "P", high: "P" });
    expect(parseGradeSpan("No Data")).toBeNull();
    expect(parseGradeSpan("5-K")).toBeNull();
    expect(parseGradeSpan("banana")).toBeNull();
  });
  it("TK–6 overlap", () => {
    expect(teachesTkTo6({ low: "6", high: "8" })).toBe(true);
    expect(teachesTkTo6({ low: "7", high: "8" })).toBe(false);
    expect(teachesTkTo6({ low: "P", high: "P" })).toBe(false);
    expect(teachesTkTo6({ low: "P", high: "K" })).toBe(true);
  });
  it("normalizes websites", () => {
    expect(normalizeWebsite("No Data")).toBeNull();
    expect(normalizeWebsite("http://a.example.org/x")).toBe("http://a.example.org/x");
    expect(normalizeWebsite("nodot")).toBeNull();
  });
});
