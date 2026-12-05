// Illinois ISBE directory parser. All names and websites below are made up.
import { describe, expect, it } from "vitest";
import { parseIlDirectory, parseIlGrades } from "@/pipeline/states/il/parse";

const HEAD = "CountyName\tRecType\tRCD\tType\tSchool\tFacilityName\tCity\tGradeServed\tNCES ID\tWebsite\tLastUpdated";
const row = (cells: string[]) => cells.join("\t");
const TSV = [
  HEAD,
  row(["Maple", "Dist", "010010010", "26", "0000", "Maple CUSD 1", "Maple Town", "P-12", "1700001", "http://www.maple-d1.test", ""]),
  row(["Maple", "Sch", "010010010", "26", "2001", "Acorn Elementary School", "Maple Town", "K-5", "170000100001", "acorn.maple-d1.test", ""]),
  row(["Maple", "Sch", "010010010", "26", "0001", "Maple High School", "Maple Town", "9-12", "170000100002", "", ""]),
  row(["Maple", "Dist Auth  Chtr", "010010010", "26", "201C", "Sprout Charter School", "Maple Town", "K-8", "170000100003", "https://sprout.test/", ""]),
  row(["Birch", "Dist", "11012002C", "26", "0000", "Birch CUSD 2C", "Birchville", "P-12", "1700002", "", ""]),
  row(["Birch", "Sch", "11012002C", "26", "2005", "Twig Primary School", "Birchville", "P-2", "170000200001", "", ""]),
  row(["Birch", "Sch", "11012002C", "26", "2006", "Seedling Preschool", "Birchville", "P", "", "", ""]),
  row(["Birch", "Other", "11012002C", "80", "0001", "Birch Cooperative High School", "Birchville", "9-12", "", "", ""]),
].join("\n");

describe("parseIlGrades", () => {
  it("reads spans, lists and ungraded parts", () => {
    expect(parseIlGrades("K-5")).toEqual({ low: "K", high: "5", k5: true });
    expect(parseIlGrades("P,K")).toEqual({ low: "PK", high: "K", k5: true });
    expect(parseIlGrades("P-3,7-8")).toEqual({ low: "PK", high: "8", k5: true });
    expect(parseIlGrades("P-12,U")).toEqual({ low: "PK", high: "12", k5: true });
    expect(parseIlGrades("P,6-8")).toEqual({ low: "PK", high: "8", k5: false });
  });
  it("marks schools outside K–5 and rejects unknown text", () => {
    expect(parseIlGrades("6-8")?.k5).toBe(false);
    expect(parseIlGrades("P")?.k5).toBe(false);
    expect(parseIlGrades("5-8")?.k5).toBe(true);
    expect(parseIlGrades("U")).toBeNull();
    expect(parseIlGrades("")).toBeNull();
    expect(parseIlGrades("8-3")).toBeNull();
    expect(parseIlGrades("Adult")).toBeNull();
  });
});

describe("parseIlDirectory", () => {
  const { schools, districts, skipped } = parseIlDirectory(TSV);

  it("keeps only public schools that teach any of K–5, with state IL", () => {
    expect(schools.map((s) => s.name)).toEqual(["Acorn Elementary School", "Sprout Charter School", "Twig Primary School"]);
    expect(schools.every((s) => s.state === "IL")).toBe(true);
    expect(skipped).toEqual({ "no grades K–5": 2, "record type Other": 1 });
  });

  it("builds RCDTS ids, district links and charter flags", () => {
    const acorn = schools.find((s) => s.name.startsWith("Acorn"))!;
    expect(acorn).toMatchObject({
      cds: "010010010262001",
      districtCds: "01001001026",
      district: "Maple CUSD 1",
      county: "Maple",
      gradeLow: "K",
      gradeHigh: "5",
      charter: false,
      website: "https://acorn.maple-d1.test/",
      lat: null,
      lng: null,
      ncesId: "170000100001",
    });
    expect(schools.find((s) => s.name.startsWith("Sprout"))).toMatchObject({ cds: "01001001026201C", charter: true });
    // District numbers can carry a letter.
    expect(schools.find((s) => s.name.startsWith("Twig"))).toMatchObject({ cds: "11012002C262005", districtCds: "11012002C26" });
  });

  it("lists districts with their websites for the crawler", () => {
    expect(districts).toEqual([
      { cds: "01001001026", name: "Maple CUSD 1", county: "Maple", website: "http://www.maple-d1.test/" },
      { cds: "11012002C26", name: "Birch CUSD 2C", county: "Birch", website: null },
    ]);
  });

  it("fails loudly when a column is missing", () => {
    expect(() => parseIlDirectory("CountyName\tRecType\n")).toThrow(/missing columns/);
  });
});
