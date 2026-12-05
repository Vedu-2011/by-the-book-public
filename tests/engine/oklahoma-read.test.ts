// Oklahoma (ok-recess draft, 70 O.S. § 11-103.9(D)) runs through the same engine as Illinois and Minnesota.
import { describe, expect, it } from "vitest";
import { loadCard } from "@/engine/card-files";
import { cardApplies } from "@/scripts/run-engine";
import { parseSchool, schoolJurisdiction } from "@/engine/schools";
import { RULES } from "@/scripts/sample-targeted";

const okSchool = { cds: "99-C001:105", name: "Redbud Sample Public School", district: "REDBUD SAMPLE", districtCds: "99-C001", county: "SAMPLE", city: "Sample", gradeLow: "PK", gradeHigh: "8", website: null, lat: null, lng: null, state: "OK", websiteSource: "district" };

describe("Oklahoma schools", () => {
  it("parses Oklahoma rows with their own schema and keeps their state", () => {
    expect(schoolJurisdiction(parseSchool(okSchool))).toBe("OK");
  });
  it("runs ok-recess only for Oklahoma K-5 schools, and no other state's card", async () => {
    const okRecess = await loadCard("ok-recess");
    const ok = parseSchool(okSchool);
    expect(cardApplies(ok, okRecess)).toBe(true);
    expect(cardApplies(ok, await loadCard("mn-recess"))).toBe(false);
    expect(cardApplies(ok, await loadCard("recess-punishment"))).toBe(false);
    expect(cardApplies(parseSchool({ ...okSchool, gradeLow: "9", gradeHigh: "12" }), okRecess)).toBe(false); // card is K–5
  });
});

describe("ok-recess targeted sample spec (bench/ok)", () => {
  it("counts recess-as-discipline wording and skips schedule lines", () => {
    const spec = RULES["ok-recess"];
    expect(spec.dir).toBe("ok");
    for (const text of ["2nd Offense: loss of recess.", "After the 6th tardy, students will sit out 5 minutes of recess.", "Students may be kept in from recess.", "A recess detention may be assigned."])
      expect(spec.consequence.test(text), text).toBe(true);
    expect(spec.consequence.test("Recess is at 11:40 on the south playground.")).toBe(false);
  });
});
