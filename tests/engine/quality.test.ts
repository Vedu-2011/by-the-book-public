// Judge-proofing rules: the right file for the right school, no middle-school recess findings, no staff handbooks,
// and one finding for quotes that overlap.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RuleCardSchema, type Finding, type School } from "@/lib/schema";
import { gradesFit, linkedSchools, ownBookSchool, schoolsForDistrictDoc, schoolsForSchoolDoc } from "@/engine/doc-schools";
import { handbookFamilyKey, handbookYearRank, isLikelyHandbook, isStaffHandbook } from "@/engine/handbook";
import { dedupeFindings, mergeOverlappingQuotes, quotesOverlap } from "@/engine/decide";

const school = (cds: string, name: string, gradeLow: string, gradeHigh: string, charter = true): School =>
  ({ cds, name, district: "Alameda County Office of Education", districtCds: "01100170000000", county: "Alameda",
    city: "Oakland", gradeLow, gradeHigh, charter, website: "https://www.efcps.org/", lat: null, lng: null }) as unknown as School;

// The real Education for Change network: one website, five charters.
const network = [
  school("01100176001788", "Cox Academy", "K", "5"),
  school("01100176002000", "Lazear Charter Academy", "K", "8"),
  school("01612590111476", "Achieve Academy", "K", "5"),
  school("01612590115592", "Learning Without Limits", "K", "5"),
  school("01612596118608", "ASCEND", "K", "8"),
];
const file = (title: string, name: string) => ({ title, url: `https://resources.finalsite.net/images/v1/efcpsorg/x/${name}` });

describe("school ↔ file match", () => {
  it("Lazear gets only its own handbook, never the Latitude High School one", () => {
    const latitude = schoolsForSchoolDoc(file("2025-26 Latitude High School Student/Family Handbook", "2025-26LatitudeHighSchoolStudent_FamilyHandbook1.pdf"), network);
    expect(latitude.map((s) => s.name)).toEqual([]);
    const lazear = schoolsForSchoolDoc(file("25-26 LAZEAR FAMILY HANDBOOK.English", "25-26LAZEARFAMILYHANDBOOKEnglish.pdf"), network);
    expect(lazear.map((s) => s.name)).toEqual(["Lazear Charter Academy"]);
    const ascend = schoolsForSchoolDoc(file("Family Handbook ASCEND 2025-26", "FamilyHandbookASCEND2025-26.pdf"), network);
    expect(ascend.map((s) => s.name)).toEqual(["ASCEND"]);
  });

  it("a file linked only to Lazear but naming another network school goes to that school", () => {
    const lazearOnly = network.filter((s) => s.name === "Lazear Charter Academy");
    const achieve = schoolsForSchoolDoc(file("Achieve Family Handbook 26/27", "AchieveFamilyHandbook.pdf"), lazearOnly, network);
    expect(achieve.map((s) => s.name)).toEqual(["Achieve Academy"]);
    const lwl = schoolsForSchoolDoc(file("SY26/27 LWL Student & Family Handbook_English", "LWL.pdf"), lazearOnly, network);
    expect(lwl.map((s) => s.name)).toEqual(["Learning Without Limits"]);
    // Names no school: stays with the school the crawler linked.
    expect(schoolsForSchoolDoc(file("Family Handbook 2025-26", "FamilyHandbook.pdf"), lazearOnly, network).map((s) => s.name)).toEqual(["Lazear Charter Academy"]);
  });

  it("a network-wide file that names no school stays with every school", () => {
    expect(schoolsForSchoolDoc(file("Family Handbook 2025-26", "FamilyHandbook.pdf"), network)).toHaveLength(5);
  });

  it("district schools sharing a district file are not narrowed by name words", () => {
    const district = [school("1", "Chula Vista Hills Elementary", "K", "6", false), school("2", "Otay Elementary", "TK", "6", false)];
    expect(schoolsForSchoolDoc({ title: "Annual Notifications - Chula Vista Elementary School District", url: "https://x.org/a.pdf" }, district)).toHaveLength(2);
  });

  describe("a district file that is really one school's book (Herbert Green / Charles Brown)", () => {
    const maple = [
      school("1", "Maple Brown Elementary", "1", "6", false),
      school("2", "Herbert C. Oakhill Middle", "5", "8", false),
      school("3", "Sample Creek Elementary", "K", "4", false),
    ];
    const middleBook = ["Welcome to Herbert Oakhill Middle School.", "Herbert C. Oakhill Middle School bell schedule.",
      "Herbert Oakhill Middle students wear ID.", "Herbert Oakhill Middle School athletics.", "Herbert Oakhill Middle School office.",
      "Sample Creek once a year visits."].join("\n");
    const both = [{ scope: "district" }, { scope: "school" }];

    it("goes to the school it names, not the elementary page it was linked from", () => {
      expect(schoolsForDistrictDoc(middleBook, maple, both).map((s) => s.name)).toEqual(["Herbert C. Oakhill Middle"]);
      expect(ownBookSchool(middleBook, maple)?.name).toBe("Herbert C. Oakhill Middle");
    });
    it("a file found only on the district page stays with every school", () => {
      expect(schoolsForDistrictDoc(middleBook, maple, [{ scope: "district" }])).toHaveLength(3);
    });
    it("a book naming several schools often is district-wide", () => {
      const shared = `${middleBook}\n${"Maple Brown Elementary School news.\n".repeat(5)}`;
      expect(schoolsForDistrictDoc(shared, maple, both)).toHaveLength(3);
    });
    it("a district with a school we can't name is never narrowed", () => {
      const district = [...maple, school("4", "Maple Elementary", "K", "5", false)].map((s) => ({ ...s, district: "Maple Union" }) as School);
      expect(ownBookSchool(middleBook, district)).toBeNull();
    });
  });

  it("linkedSchools collects every school a file was linked to", () => {
    const byCds = new Map(network.map((s) => [s.cds, s] as const));
    const links = [{ scope: "school", cds: ["01100176002000", "01612596118608"] }, { scope: "school", cds: ["01612596118608"] }];
    expect(linkedSchools(links, byCds).map((s) => s.name)).toEqual(["Lazear Charter Academy", "ASCEND"]);
  });
});

describe("grade scope", () => {
  const recess = RuleCardSchema.parse(JSON.parse(readFileSync(join(__dirname, "../../engine/cards/recess-punishment.json"), "utf8")));
  it("a school whose lowest grade is 7 or higher never gets a recess finding", () => {
    expect(gradesFit({ gradeLow: "7", gradeHigh: "8" }, recess.scope)).toBe(false);
    expect(gradesFit({ gradeLow: "9", gradeHigh: "12" }, recess.scope)).toBe(false);
  });
  it("middle schools that include grade 6 (or lower) are still in scope", () => {
    expect(gradesFit({ gradeLow: "6", gradeHigh: "8" }, recess.scope)).toBe(true);
    expect(gradesFit({ gradeLow: "4", gradeHigh: "8" }, recess.scope)).toBe(true);
    expect(gradesFit({ gradeLow: "TK", gradeHigh: "5" }, recess.scope)).toBe(true);
  });
});

describe("staff handbooks are skipped", () => {
  it("skips files written for employees", () => {
    for (const title of ["2025-2026 Staff Handbook", "CERTIFICATED HANDBOOK (1)2026.pdf", "VCPS Personnel Handbook 2026-2027", "teachers-orientation-handbook.pdf"]) {
      expect(isStaffHandbook(title)).toBe(true);
      expect(isLikelyHandbook({ title, pages: 40 }, [])).toBe(false);
    }
  });
  it("keeps family handbooks that mention staff", () => {
    expect(isStaffHandbook("Student, Parent and Staff Handbook")).toBe(false);
    expect(isLikelyHandbook({ title: "Parent Student Handbook", pages: 40 }, [])).toBe(true);
  });
  it("rejects real special-purpose titles while preserving documented borderline cases", () => {
    for (const title of [
      "DSUSD Volunteer Handbook-ENG",
      "Chromebook Policy, Procedures, and Information Handbook",
      "2025-26 Transportation Handbook English",
      "Spanish Pre-K Parent Handbook 2025-26",
      "FNL VERSION - District Advisory Committee and Council Handbook 2025",
      "2026-2027 MDUSD Volunteer Handbook",
      "TVCS 26-27 FIELD TRIP Handbook",
      "Student Computer Take Home Handbook",
      "INJURY AND ILLNESS PREVENTION HANDBOOK 2026/2027",
      "WUSD Health and Safety Guidelines COVID-19 Handbook",
      "Distance Learning Program Parent Handbook",
      "Student and Family Handbook - Student Services & Safety",
      "D39 Student Services Parent Handbook",
      "MSD 15 E-Learning Handbook for Parents",
      "SACC Family Handbook - Evanston-Skokie School District 65",
      "Student Technology Handbook - A.E. Arnold Elementary School",
      "Parent Orientation Packet",
      "Parent Orientation Handbook",
    ]) expect(isLikelyHandbook({ title, pages: 40 }, [])).toBe(false);
    for (const title of [
      "Student Handbook - McKinley Institute of Technology",
      "Student Handbook - South Bay Institute of Technology",
      "7.240-AP1 Administrative Procedure Code of Conduct for Extracurricular Activities",
      "The faculty and staff of Clear View Charter School welcome you and your family",
      "2026-2027 Handbook for Jostens",
      "Orientation & Family Handbook - Peak Prep - Pleasant Valley",
      "HGCS Family Handbook_Safety Plan (7_26).docx",
    ]) expect(isLikelyHandbook({ title, pages: 40 }, [{ docId: "real", page: 1, text: "Student and family handbook" }])).toBe(true);
  });
});

describe("published handbook count families", () => {
  const owner = "district:19734370000000:school-list";
  it("counts Compton English years and Spanish copies as one family", () => {
    const newest = handbookFamilyKey("26-27 cover english C", "https://x.org/PARENTSTUDENTHANDBOOK2026-2027.pdf", owner);
    const oldEnglish = handbookFamilyKey("Parent Handbook 2024-25 English", "https://x.org/Parent-Student-Handbook-2024-25.pdf", owner);
    const oldSpanish = handbookFamilyKey("Parent Handbook 2024-25 Spanish", "https://x.org/Parent-Student-Handbook-2024-25-Spanish.pdf", owner);
    expect(newest).toBe(oldEnglish);
    expect(oldEnglish).toBe(oldSpanish);
    expect(handbookYearRank("2026-27", "26-27 cover english C", "https://x.org/PARENTSTUDENTHANDBOOK2026-2027.pdf"))
      .toBeGreaterThan(handbookYearRank("2024-25", "Parent Handbook 2024-25 Spanish", "https://x.org/Parent-Student-Handbook-2024-25-Spanish.pdf"));
  });
  it("keeps separately scoped conduct and transportation documents distinct", () => {
    const general = handbookFamilyKey("Student and Family Handbook 2026-27", "https://x.org/family-handbook.pdf", owner);
    const conduct = handbookFamilyKey("Student Code of Conduct 2026-27", "https://x.org/code-of-conduct.pdf", owner);
    const transport = handbookFamilyKey("Student Transportation Handbook 2026-27", "https://x.org/transportation-handbook.pdf", owner);
    expect(new Set([general, conduct, transport]).size).toBe(3);
  });
  it("keeps distinct school-level handbooks apart when a district links both to the same schools", () => {
    const elementary = handbookFamilyKey("Elementary Parent Student Handbook 2026-27", "https://x.org/2026-27-elementary.pdf", owner);
    const middle = handbookFamilyKey("Middle School Student and Family Handbook 2026-27", "https://x.org/2026-27-middle.pdf", owner);
    expect(elementary).not.toBe(middle);
    expect(handbookFamilyKey("Student Handbook - Lincoln Elementary", "https://x.org/lincoln-handbook.pdf", owner))
      .not.toBe(handbookFamilyKey("Student Handbook - Jefferson Elementary", "https://x.org/jefferson-handbook.pdf", owner));
  });
  it("normalizes translation language labels beyond English and Spanish", () => {
    expect(handbookFamilyKey("Family Handbook English", "https://x.org/family-handbook-english.pdf", owner))
      .toBe(handbookFamilyKey("Family Handbook Vietnamese", "https://x.org/family-handbook-vietnamese.pdf", owner));
    expect(handbookFamilyKey("Student Handbook English", "https://x.org/student-handbook-eng.pdf", owner))
      .toBe(handbookFamilyKey("Student Handbook 中文", "https://x.org/student-handbook-zh.pdf", owner));
    expect(handbookFamilyKey("Parent Handbook English", "https://x.org/parent-handbook-english.pdf", owner))
      .toBe(handbookFamilyKey("Parent Handbook German", "https://x.org/parent-handbook-german.pdf", owner));
  });
  it("uses the structured school year before older years mentioned in the title or URL", () => {
    expect(handbookYearRank("2026-27", "Originally published 2019 — Parent Handbook", "https://x.org/2020-handbook.pdf"))
      .toBe(2026);
  });
});

describe("overlapping quotes are one finding", () => {
  const finding = (quote: string, more: Partial<Finding> = {}): Finding => ({
    id: quote, cds: "1", docId: "d", ruleId: "recess-punishment", level: "clear", quote, page: 67, sourceUrl: "https://x.org/a.pdf",
    schoolYear: "2025-26", checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true },
    humanChecked: false, firstSeen: "2026-11-26", lastSeen: "2026-11-26", status: "open", ...more,
  });
  const short = "Recess restriction shall be employed only after a student receives a fair and clear verbal warning";
  const long = `${short} from the teacher or principal.`;
  const tail = "fair and clear verbal warning from the teacher or principal. Teachers shall inform a site administrator.";

  it("detects containment and end-to-start overlap, not shared single words", () => {
    expect(quotesOverlap(short, long)).toBe(true);
    expect(quotesOverlap(long, tail)).toBe(true);
    expect(quotesOverlap("Loss of recess for one day.", "Loss of lunch for one week.")).toBe(false);
  });

  it("keeps the longer quote on the same page, and keeps other pages and schools apart", () => {
    const merged = mergeOverlappingQuotes([finding(short), finding(long), finding(short, { page: 68 }), finding(short, { cds: "2" })]);
    expect(merged).toHaveLength(3);
    expect(merged.find((f) => f.page === 67 && f.cds === "1")?.quote).toBe(long);
  });

  it("Dunlap: a cut-off clear copy can't hide the full sentence's maybe note", () => {
    const full = "Recess detentions are given by the teacher or the Administration for unsafe behavior and are served during recess.";
    const cut = "Recess detentions are given by the teacher or the Administration";
    const merged = mergeOverlappingQuotes([finding(cut), finding(full, { level: "possible", note: "a maybe" })]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ quote: full, level: "possible", note: "a maybe" });
  });

  it("dedupeFindings applies the merge", () => {
    expect(dedupeFindings([finding(short), finding(long)])).toHaveLength(1);
  });
});
