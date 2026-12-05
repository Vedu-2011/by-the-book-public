import { describe, expect, it } from "vitest";
import { parseOkDirectory } from "@/pipeline/states/ok/parse";

const schools = [
  "County Name\tCo/Dist Code\tSite Code\tSchool Site\tPhysical City\tGrades  (Low-High)",
  "BIRCH\t01-C019\t105\tMade-Up Public School\tSample City\tPK-08",
  "BIRCH\t01-C019\t106\tMade-Up High School\tSample City\t06-12",
  "BIRCH\t01-C022\t105\tMade-Up Charter Academy\tSample City\tK-05",
  "BIRCH\t01-C019\t1005\tMade-Up Four Digit Site\tSample City\tK-05",
  "BIRCH\t01-C023\t105\tMade-Up Unsafe URL School\tSample City\tK-05",
  "BIRCH\t01-C024\t105\tMade-Up Kindergarten School\tSample City\tKG-05",
].join("\n");
const districts = [
  "County Name\tCode\tDistrict Name\tPhysical City\tWeb Site URL",
  "BIRCH\t01-C019\tMade-Up District\tSample City\thttp://district.example.test/",
  "BIRCH\t01-C022\tMade-Up Charter\tSample City\t",
  "BIRCH\t01-C023\tMade-Up Unsafe URL District\tSample City\thttp://name@unsafe.example.test/",
  "BIRCH\t01-C024\tMade-Up Non-HTTP District\tSample City\tftp://unsafe.example.test/",
].join("\n");

describe("parseOkDirectory", () => {
  it("keeps only schools serving a covered grade and joins district website fallback", () => {
    const result = parseOkDirectory(schools, districts);
    expect(result.schools).toHaveLength(5);
    expect(result.schools.find((s) => s.name === "Made-Up Public School")).toMatchObject({
      cds: "01-C019:105",
      districtCds: "01-C019",
      gradeLow: "PK",
      gradeHigh: "8",
      website: "http://district.example.test/",
      websiteSource: "district",
      state: "OK",
    });
    expect(result.schools.find((s) => s.name === "Made-Up Charter Academy")).toMatchObject({ website: null, websiteSource: "none" });
    expect(result.schools.find((s) => s.name === "Made-Up Charter Academy")).not.toHaveProperty("charter");
    expect(result.schools.find((s) => s.name === "Made-Up Four Digit Site")?.cds).toBe("01-C019:1005");
    expect(result.schools.find((s) => s.name === "Made-Up Unsafe URL School")).toMatchObject({ website: null, websiteSource: "none" });
    expect(result.schools.find((s) => s.name === "Made-Up Kindergarten School")).toMatchObject({ gradeLow: "K", gradeHigh: "5" });
    expect(result.districts.find((d) => d.cds === "01-C024")?.website).toBeNull();
    expect(result.website).toEqual({ districtFallback: 2, missing: 3 });
    expect(result.skipped).toEqual({ "no grades K–5": 1 });
  });

  it("fails when a required source column disappears", () => {
    expect(() => parseOkDirectory("only\tone", districts)).toThrow(/missing columns/);
  });

  it("deduplicates identical OSDE site rows and rejects conflicting rows for one site ID", () => {
    const repeated = `${schools}\nBIRCH\t01-C019\t105\tMade-Up Public School\tSample City\tPK-08`;
    expect(parseOkDirectory(repeated, districts).schools.filter((s) => s.cds === "01-C019:105")).toHaveLength(1);

    const conflict = `${schools}\nBIRCH\t01-C019\t105\tMade-Up Changed Name\tSample City\tPK-08`;
    expect(() => parseOkDirectory(conflict, districts)).toThrow(/conflicting rows.*01-C019:105/);
  });
});
