// Minnesota (mn-recess draft, Minn. Stat. §121A.611) runs through the same engine and build as Illinois.
import { describe, expect, it } from "vitest";
import { loadCard } from "@/engine/card-files";
import { cardApplies } from "@/scripts/run-engine";
import { parseSchool, schoolJurisdiction } from "@/engine/schools";

const mnSchool = { cds: "99990100200000", name: "Birch Sample Elementary", district: "Birch Sample", districtCds: "99990100000000", county: "Sample", city: "Sample", gradeLow: "EC", gradeHigh: "6", charter: false, website: null, lat: null, lng: null, ncesId: null, state: "MN" };

describe("Minnesota schools", () => {
  it("parses Minnesota rows with the MDE schema and keeps their state", () => {
    expect(schoolJurisdiction(parseSchool(mnSchool))).toBe("MN");
    expect(() => parseSchool({ ...mnSchool, state: "MN", extra: 1 })).toThrow();
  });
  it("runs mn-recess only for Minnesota schools, and counts EC (early childhood) as a grade", async () => {
    const mnRecess = await loadCard("mn-recess");
    const ilRecess = await loadCard("il-recess");
    const mn = parseSchool(mnSchool);
    expect(cardApplies(mn, mnRecess)).toBe(true);
    expect(cardApplies(mn, ilRecess)).toBe(false);
    expect(cardApplies(parseSchool({ ...mnSchool, gradeLow: "EC", gradeHigh: "EC" }), mnRecess)).toBe(true); // EC = PK, inside PK–12
  });
});
