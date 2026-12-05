import { describe, expect, it } from "vitest";
import { parseSchool } from "@/engine/schools";

const priorJurisdictionRows: Record<string, unknown> = {
  CA: {
    cds: "01001011234000", name: "Oak Sample Elementary", district: "Oak Sample Unified", districtCds: "0100101",
    county: "Sample County", city: "Sample City", gradeLow: "K", gradeHigh: "5", charter: false,
    website: null, lat: null, lng: null,
  },
  IL: {
    cds: "010010010262001", name: "Acorn Elementary School", district: "Maple CUSD 1", districtCds: "01001001026",
    county: "Maple", city: "Maple Town", gradeLow: "K", gradeHigh: "5", charter: false,
    website: "https://acorn.maple-d1.test/", lat: null, lng: null, ncesId: "170000100001", state: "IL",
  },
  MN: {
    cds: "06250155200000", name: "Sample Elementary", district: "Sample District", districtCds: "06250100000000",
    county: "Sample County", city: "Sample City", gradeLow: "EC", gradeHigh: "5", charter: false,
    website: "https://sample-elementary.test/", lat: 45.5, lng: -93.5, ncesId: "273384002454", state: "MN",
  },
  OK: {
    cds: "01-C019:105", name: "Made-Up Public School", district: "Made-Up District", districtCds: "01-C019",
    county: "BIRCH", city: "Sample City", gradeLow: "PK", gradeHigh: "8", website: "http://district.example.test/",
    websiteSource: "district", lat: null, lng: null, state: "OK",
  },
};

describe("shared school reader compatibility", () => {
  it("keeps the saved output for every existing jurisdiction unchanged", () => {
    const parsed = Object.fromEntries(Object.entries(priorJurisdictionRows).map(([state, row]) => [state, parseSchool(row)]));
    expect(parsed).toMatchSnapshot();
  });

  it("parses Connecticut directory rows through the CT schema", () => {
    const school = parseSchool({
      cds: "090007000884", name: "CT Sample Elementary", district: "CT Sample District", districtCds: "0900070",
      county: "Hartford", city: "Sample City", gradeLow: "K", gradeHigh: "8", charter: false,
      website: "https://school.example.test/", lat: null, lng: null, state: "CT",
    });
    expect(school).toMatchObject({ state: "CT", cds: "090007000884", districtCds: "0900070", gradeLow: "K", gradeHigh: "8" });
  });

  it("parses West Virginia directory rows through the WV schema", () => {
    const school = parseSchool({
      cds: "WV-2-201", name: "WV Sample Elementary", district: "Barbour County Schools", districtCds: "WV-D2",
      county: "Barbour", city: "Belington", gradeLow: "PK", gradeHigh: "5", charter: false,
      website: "https://school.example/", lat: null, lng: null, state: "WV",
    });
    expect(school).toMatchObject({ state: "WV", cds: "WV-2-201", districtCds: "WV-D2", gradeLow: "PK", gradeHigh: "5" });
  });
});
