// Bugs B8–B13 from the Dec 23 wrong-answer review (_coord/reviews/2026-12-23-bugs-bythebook.md): one test each.
import { describe, expect, it } from "vitest";
import { gradesFit } from "@/engine/doc-schools";
import { partialGrades } from "@/lib/ui/laws";
import { findingsWithPanel, howChecked, schoolHasCaseGrade, type LogicCheck } from "@/lib/ui/logic";
import { gradeNumber } from "@/engine/validate";
import { loadSchools } from "@/lib/ui/data";
import { countyKey } from "@/lib/ui/map";
import { buildMailto } from "@/lib/ui/note-mailto";
import { buildSearchIndex, loadSearchIndex, searchSchools, type SearchSchool } from "@/lib/ui/search";

describe("B9: search finds names typed without the apostrophe or the accent", () => {
  const schools: SearchSchool[] = [
    { cds: "1", name: "O'Hara Park Middle", district: "Sample Unified", city: "Oakley" },
    { cds: "2", name: "Children\u2019s Community Charter", district: "Sample Unified", city: "Paradise" },
    { cds: "3", name: "Rancho Cañada Elementary", district: "Sample Unified", city: "Lake Forest" },
    { cds: "4", name: "Shanél Valley Academy", district: "Sample Unified", city: "Hopland" },
    { cds: "5", name: "Park Middle", district: "Sample Unified", city: "Oakley" },
    { cds: "6", name: "Hara Elementary", district: "Sample Unified", city: "Oakley" },
  ];
  // Round-trip through JSON like the real /search-index.json file.
  const index = loadSearchIndex(JSON.stringify(buildSearchIndex(schools)));
  const first = (q: string) => searchSchools(index, q, 8)[0]?.cds;

  it.each([
    ["OHara Park Middle", "1"],
    ["O Hara Park", "1"],
    ["O'Hara Park Middle", "1"],
    ["Childrens Community", "2"],
    ["Children's Community", "2"],
    ["Rancho Canada Elementary", "3"],
    ["Rancho Cañada", "3"],
    ["Shanel Valley Academy", "4"],
  ])("%s → school %s first", (query, cds) => {
    expect(first(query)).toBe(cds);
  });
});

describe("B10: a school whose grades run to 'Adult' is still covered by a K–5 law", () => {
  it("K–Adult and TK–Adult fit K–5", () => {
    expect(gradesFit({ gradeLow: "K", gradeHigh: "Adult" }, { gradeLow: "K", gradeHigh: "5" })).toBe(true);
    expect(gradesFit({ gradeLow: "TK", gradeHigh: "Adult" }, { gradeLow: "TK", gradeHigh: "12" })).toBe(true);
  });
  it("the engine's own grade reader agrees: Adult is 13, so a K–Adult school's scope is known", () => {
    expect(gradeNumber("Adult")).toBe(13);
    expect(gradeNumber("12")).toBe(12);
    expect(gradeNumber("13")).toBeNull();
  });
  it("an adult-only program does not fit K–5, and partial cover names the law's top grade", () => {
    expect(gradesFit({ gradeLow: "Adult", gradeHigh: "Adult" }, { gradeLow: "K", gradeHigh: "5" })).toBe(false);
    expect(partialGrades({ scope: { gradeLow: "K", gradeHigh: "5" } } as never, { gradeLow: "K", gradeHigh: "Adult" })).toMatchObject({
      from: "K",
      to: "5",
    });
  });
});

describe("B11: the email link never splits an emoji", () => {
  it("a quote full of emoji gives a shortened, valid link instead of throwing", () => {
    const body = "Quote: " + "😀".repeat(400) + " end";
    // Before the fix this threw "URIError: URI malformed" (the cut split a surrogate pair).
    const link = buildMailto("s", body);
    const text = new URLSearchParams(link.split("mailto:?")[1]).get("body") ?? "";
    expect(text.endsWith("…")).toBe(true);
    expect(text).not.toMatch(/\uFFFD/);
    expect(Array.from(text).length).toBeLessThan(Array.from(body).length);
  });
});

describe("B13: county names with stray spaces still match", () => {
  it("'Napa County ' and ' Napa' both key to napa", () => {
    expect(countyKey("Napa County ")).toBe("napa");
    expect(countyKey(" Napa")).toBe("napa");
  });
});

describe("B8: no walk-through whose made-up student is in a grade the school doesn't have", () => {
  const check: LogicCheck = {
    findingId: "x:il-recess:p55",
    findingIds: ["x:il-recess:p55"],
    cardId: "il-recess",
    lawFile: "law.txt",
    lawHash: "h",
    page: 55,
    verdict: "clear",
    todaysDecision: "clear",
    solverAgrees: true,
    testCase: {
      grade: "grade 3",
      whatHappened: "A student in grade 3 did not finish a schoolwork assignment.",
      handbookSays: "The handbook says this happens: the student loses recess.",
      handbookWords: "detention at recess",
      lawSays: "The law does not allow this.",
      lawWords: ["words"],
      assumptions: ["The handbook rule does not name grades; this case takes grade 3."],
    },
    defender: { asked: false, searchedPages: [], returned: [] },
  };
  const finding = { id: "x:il-recess:p55", level: "clear", status: "open" };

  it("a grade 5–12 school (Beardstown) gets no 'takes grade 3' panel; a PK–4 school sharing the passage keeps it", () => {
    expect(howChecked([check], finding, { gradeLow: "5", gradeHigh: "12" })).toBeNull();
    expect(howChecked([check], finding, { gradeLow: "PK", gradeHigh: "4" })?.assumptions[0]).toContain("grade 3");
    expect(howChecked([check], finding)).not.toBeNull();
  });

  it("the /how-we-check count matches the school pages: a finding whose school lacks the case's grade isn't counted", () => {
    const schools = new Map([
      ["hs", { gradeLow: "5", gradeHigh: "12" }],
      ["el", { gradeLow: "PK", gradeHigh: "4" }],
    ]);
    const shared = [
      { ...finding, cds: "hs" },
      { ...finding, cds: "el" },
    ];
    expect(findingsWithPanel([check], shared)).toBe(2);
    expect(findingsWithPanel([check], shared, (cds) => schools.get(cds))).toBe(1);
  });

  it("reads TK, kindergarten and odd grades safely", () => {
    expect(schoolHasCaseGrade("kindergarten", { gradeLow: "TK", gradeHigh: "5" })).toBe(true);
    expect(schoolHasCaseGrade("TK", { gradeLow: "6", gradeHigh: "8" })).toBe(false);
    expect(schoolHasCaseGrade("grade 12", { gradeLow: "9", gradeHigh: "Adult" })).toBe(true);
    expect(schoolHasCaseGrade("grade 3", { gradeLow: "?", gradeHigh: "8" })).toBe(true);
  });
});

describe("B12: no school teaches only TK (whether the defiance law's 'kindergarten' covers TK is not in the saved law text)", () => {
  it("every published California school runs past TK, so the open question can't reach a page", () => {
    const tkOnly = loadSchools().filter((s) => s.gradeLow.trim().toUpperCase() === "TK" && s.gradeHigh.trim().toUpperCase() === "TK");
    // If this ever fails, decide with the planner how a TK-only school reads under §48900(k) before publishing it.
    expect(tkOnly.map((s) => s.cds)).toEqual([]);
  });
});
