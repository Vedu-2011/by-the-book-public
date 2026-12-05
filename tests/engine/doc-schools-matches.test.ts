// School ↔ file matches from the defiance hand-check (docs/HANDCHECK-defiance.md, Nov 27, 2026). Real names, made-up rows.
import { describe, expect, it } from "vitest";
import type { School } from "@/lib/schema";
import { booksOfOtherSchools, districtFileSchools, schoolsForSchoolDoc } from "@/engine/doc-schools";
import { quoteGradeBand } from "@/engine/validate";

const school = (cds: string, name: string, gradeLow: string, gradeHigh: string, charter: boolean, district: string, districtCds: string, website: string | null = null): School =>
  ({ cds, name, district, districtCds, county: "Sample", city: "Sample", gradeLow, gradeHigh, charter, website, lat: null, lng: null }) as unknown as School;
const file = (title: string, name: string) => ({ title, url: `https://resources.example.org/images/${name}` });

const mcoe = "Merced County Office of Education";
const merced = [
  school("24102490106518", "Merced Scholars Charter", "K", "12", true, mcoe, "24102490000000", "https://mcoe.org/mercedscholars"),
  school("24102492430056", "Merced County Juvenile Court", "6", "12", false, mcoe, "24102490000000"),
  school("24102492430148", "Valley Merced Community", "6", "12", false, mcoe, "24102490000000"),
  school("24102492430163", "Valley Los Banos Community", "6", "12", false, mcoe, "24102490000000"),
  school("24102492430171", "Valley Atwater Community", "6", "12", false, mcoe, "24102490000000"),
  school("24102496068498", "Floyd A. Schelby", "TK", "12", false, mcoe, "24102490000000"),
];
const byName = (list: School[]) => list.map((s) => s.name);

describe("a file that names one school belongs to that school", () => {
  it("district file: the Valley Los Banos handbook goes only to Valley Los Banos Community, not every COE school", () => {
    const losBanos = file("26-27 Los Banos Valley Student & Family Handbook", "26-27LosBanosValleyStudentFamilyHandbook.pdf");
    expect(byName(districtFileSchools(losBanos, merced))).toEqual(["Valley Los Banos Community"]);
    const mercedValley = file("26-27 Merced Valley Community School Student & Family Handbook", "26-27MercedValleyCommunitySchoolStudentFamilyHandbook.pdf");
    expect(byName(districtFileSchools(mercedValley, merced))).toEqual(["Valley Merced Community"]);
  });
  it("a district file that names no school still goes to every school", () => {
    expect(districtFileSchools(file("Annual Notification of Rights 2026-27", "AnnualNotification.pdf"), merced)).toHaveLength(merced.length);
  });
  it("school file linked to a charter but naming another district school goes to the named school", () => {
    const losBanos = file("26-27 Los Banos Valley Student & Family Handbook", "26-27LosBanosValleyStudentFamilyHandbook.pdf");
    expect(byName(schoolsForSchoolDoc(losBanos, [merced[0]], [merced[0]], merced))).toEqual(["Valley Los Banos Community"]);
  });
});

describe("high-school files by acronym", () => {
  const tulelake = [school("25735936025894", "Tulelake Basin Elementary", "K", "6", false, "Tulelake Basin Joint Unified", "25735930000000")];
  it("a 'THS Student Handbook' district file never goes to a K-6 school; 'TBES' still does", () => {
    expect(districtFileSchools(file("THS Student Handbook", "Master-2026_2027-THS-Handbook.pdf"), tulelake)).toEqual([]);
    expect(districtFileSchools(file("26-27 TBES Handbook 2026-2027", "26-27-TBES-Handbook-2026-2027.pdf"), tulelake)).toHaveLength(1);
  });
  it("lower-case words ending in 'hs' are not acronyms", () => {
    expect(districtFileSchools(file("Maths night handbook", "maths.pdf"), tulelake)).toHaveLength(1);
  });
});

describe("charter network initials", () => {
  const guajome = [
    school("37684520124917", "Guajome Learning Centers", "K", "12", true, "Guajome Charter", "37684520000000", "https://www.guajome.net/"),
    school("37684523730942", "Guajome Park Academy Charter", "K", "12", true, "Guajome Charter", "37684520000000", "https://www.guajome.net/"),
  ];
  it("GLC → Learning Centers; GPA and GPPA → Park Academy (the word 'Charter' is not part of the initials)", () => {
    expect(byName(schoolsForSchoolDoc(file("2026-2027 GLC Student Handbook", "26-27GLCStudentHandbook.pdf"), guajome))).toEqual(["Guajome Learning Centers"]);
    expect(byName(schoolsForSchoolDoc(file("26/27 GPA Handbook BOD approved 5/11/26", "26-27GPAStudentParentHandbook.pdf"), guajome))).toEqual(["Guajome Park Academy Charter"]);
    expect(byName(schoolsForSchoolDoc(file("26/27 GPPA Handbook BOD approved 5/11/26", "26-27GPPAStudentParentHandbook.pdf"), guajome))).toEqual(["Guajome Park Academy Charter"]);
  });
});

describe("another school's book on a one-school site", () => {
  const dubois = school("10767781030774", "W.E.B. DuBois Public Charter", "K", "12", true, "Fresno County Office of Education", "10767780000000", "https://www.agapeschools.org/");
  const link = (docId: string) => ({ docId, scope: "school", cds: [dubois.cds], site: "https://www.agapeschools.org/" });
  const docs = [
    { id: "own", title: "W.E.B DuBois", url: "https://www.agapeschools.org/uploads/w.e.b._dubois_student_handbook_2026-2027.pdf" },
    { id: "woodson", title: "Carter G", url: "https://www.agapeschools.org/uploads/carter_g._woodson_student_handbook__2026-2027_final.pdf" },
  ];
  it("drops the Carter G. Woodson file from DuBois, because DuBois's own file is on the same site", () => {
    const schools = new Map([[dubois.cds, dubois]]);
    expect([...booksOfOtherSchools(docs, [link("own"), link("woodson")], schools)]).toEqual(["woodson"]);
  });
  it("keeps an unnamed file when no sibling names the school", () => {
    const schools = new Map([[dubois.cds, dubois]]);
    expect([...booksOfOtherSchools([docs[1]], [link("woodson")], schools)]).toEqual([]);
  });
});

describe("high-school-only words limit a quote to grades 9-12 (Tracy attendance section)", () => {
  const above = "6. Students enrolled in a zero period must also be enrolled in first through fifth periods. Students may\ntake a sixth period or be excused for the day. All students are required to attend six classes or take 30 credits per\nsemester.\nAttendance Consequences\n";
  const quote = "Failure to attend Saturday School after assignment will be considered defiance of authority and will result in suspension from school.";
  it("zero period + credits above the quote → 9-12", () => {
    expect(quoteGradeBand(quote, quote, above + quote)).toEqual([9, 12]);
  });
  it("one such word alone is not enough", () => {
    expect(quoteGradeBand(quote, quote, "Students earn credit for kindness.\n" + quote)).toBeNull();
  });
});

describe("another school's book: what is kept", () => {
  const school1 = school("07100740114470", "Making Waves Academy", "5", "12", true, "Contra Costa County Office of Education", "07100740000000", "https://www.makingwavesacademy.org/");
  const schools = new Map([[school1.cds, school1]]);
  const site = "https://www.makingwavesacademy.org/";
  it("keeps an unnamed 'Student handbook FINAL' even when a sibling names the school", () => {
    const docs = [
      { id: "own", title: "Student handbook 2026-27 FINAL", url: "https://x.org/wp-content/uploads/2026/06/Student-Parent-Handbook-2026-27-ENG.pdf" },
      { id: "named", title: "Making Waves Middle School Supplement", url: "https://x.org/mwa-supplement.pdf" },
    ];
    const links = docs.map((doc) => ({ docId: doc.id, scope: "school", cds: [school1.cds], site }));
    expect([...booksOfOtherSchools(docs, links, schools)]).toEqual([]);
  });
  it("keeps a file that is also linked somewhere else (a district handbook on every school's own site)", () => {
    const docs = [
      { id: "district", title: "Carter Woodson Unified handbook", url: "https://x.org/Parent-Student-Handbook.pdf" },
      { id: "named", title: "Making Waves news", url: "https://x.org/making-waves.pdf" },
    ];
    const links = [...docs.map((doc) => ({ docId: doc.id, scope: "school", cds: [school1.cds], site })), { docId: "district", scope: "district", cds: [], site: "https://district.org/" }];
    expect([...booksOfOtherSchools(docs, links, schools)]).toEqual([]);
  });
});

describe("charters on another operator's site (scripts/build-public-data otherSite)", () => {
  it("district subdomains and the district's other domain are the same owner; another network is not", async () => {
    const { otherSite } = await import("@/scripts/build-public-data");
    expect(otherSite("https://www.csi.campbellusd.org/", "https://www.campbellusd.org/")).toBe(false);
    expect(otherSite("https://www.campbellusd.k12.ca.us/soaks", "https://www.campbellusd.org/")).toBe(false);
    expect(otherSite("https://www.pacificcharters.org/sutterpeak", "https://www.nuestroschool.org/")).toBe(true);
    expect(otherSite(null, "https://www.nuestroschool.org/")).toBe(false);
  });
});
