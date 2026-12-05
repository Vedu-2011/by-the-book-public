import { describe, expect, it } from "vitest";
import { buildOkTargets } from "@/pipeline/states/ok/targets";

const school = {
  cds: "01-C019:105", name: "Made-Up School", district: "Made-Up District", districtCds: "01-C019",
  county: "Birch", city: "Sample City", gradeLow: "K", gradeHigh: "5", website: "https://district.example.test/",
  lat: null, lng: null, state: "OK" as const, websiteSource: "district" as const,
};

describe("buildOkTargets", () => {
  it("keeps OSDE directory URLs at district scope and omits districts without websites", () => {
    expect(buildOkTargets([
      { cds: "01-C019", name: "Made-Up District", county: "Birch", website: "https://district.example.test/" },
      { cds: "01-C020", name: "Another Made-Up District", county: "Birch", website: null },
    ], [school])).toEqual([{
      url: "https://district.example.test/", scope: "district", cds: ["01-C019:105"], districtCds: "01-C019", siteKey: "example.test",
    }]);
  });
});
