// Laws 3–5 safely: needsPunishment (fees/SSN/immigration conflicts are not punishments) and whole-word prefilter terms.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";
import { decide } from "@/engine/decide";
import { matchTerm, shortlist } from "@/engine/retrieve";
import { loadAllCards, loadCard } from "@/engine/card-files";

const read = (path: string) => RuleCardSchema.parse(JSON.parse(readFileSync(join(__dirname, "../../engine/cards", path), "utf8")));
const fees = read("drafts/pupil-fees.json");
const recess = read("recess-punishment.json");
const school = { cds: "99000000000001", name: "Maple Sample School", district: "Maple Sample District", districtCds: "99000000000000", county: "Sample", city: "Sample", gradeLow: "K", gradeHigh: "5", charter: false, website: null, lat: null, lng: null } satisfies School;
const doc: Doc = { id: "0123456789abcdef", cds: school.cds, districtCds: school.districtCds, scope: "school", url: "https://maple.example.org/h.pdf", title: "Maple Parent Student Handbook 2025-26", schoolYear: "2025-26", fetchedAt: "2026-11-26", kind: "pdf", pages: 40, textStatus: "ok", lang: "en" };
const reading = (quote: string, isPunishment: boolean): Reading => ({ verdict: "conflict", quote, isPunishment, gradesNamed: null, safetyExceptionOnly: false, why: "test" });
const at = (card: RuleCard, text: string, isPunishment: boolean) => decide({ reading: reading(text, isPunishment), passage: { docId: doc.id, page: 3, text }, doc, school, card });

describe("needsPunishment", () => {
  it("a fee conflict counts even when the reader says it is not a punishment", () => {
    const text = fees.tests.positive[0].quote ?? fees.tests.positive[0].text;
    expect(fees.needsPunishment).toBe(false);
    expect(at(fees, text, false)).not.toBeNull();
    expect(at(fees, text, true)).not.toBeNull();
  });
  it("recess and defiance still need a punishment (missing flag = true)", () => {
    const text = "Students who repeatedly disrupt class will sit out at recess.";
    expect(recess.needsPunishment).toBeUndefined();
    expect(at(recess, text, true)).not.toBeNull();
    expect(at(recess, text, false)).toBeNull();
  });
  it("only non-punishment laws and the assignment-protection policy switch it off", async () => {
    const off = (await loadAllCards()).filter((card) => card.needsPunishment === false).map((card) => card.id).sort();
    // restraint-seclusion: prone restraint and locked seclusion are banned even when they are not a punishment.
    expect(off).toEqual(["immigration-questions", "pupil-fees", "restraint-seclusion", "ssn-collection", "wv-recess"]);
  });
});

describe("whole-word prefilter (find.match = word)", () => {
  it("must terms match whole words, plural allowed", () => {
    for (const miss of ["Bring coffee for the staff.", "Wear shoes on your feet.", "We welcome feedback.", "feeling safe"]) {
      expect(matchTerm(miss, "fee", "word", true)).toBe(false);
    }
    expect(matchTerm("A $25 fee is due.", "fee", "word", true)).toBe(true);
    expect(matchTerm("Fees are due in August.", "fee", "word", true)).toBe(true);
    expect(matchTerm("Your Social-Security number", "social security", "word", true)).toBe(true);
    expect(matchTerm("fee\u0301s", "fee", "word", true)).toBe(false); // a combining accent keeps it inside the word
  });
  it("near terms match from the start of a word, so stems still work", () => {
    expect(matchTerm("a disrupted class", "disrupt", "word", false)).toBe(true);
    expect(matchTerm("the school closed early", "lose", "word", false)).toBe(false);
  });
  it("substring mode (recess, defiance) is unchanged", () => {
    expect(recess.find.match).toBeUndefined();
    expect(matchTerm("the school closed early", "lose")).toBe(true);
    expect(matchTerm("coffee", "fee")).toBe(true);
  });
  it("the fee card no longer shortlists coffee or feet lines", () => {
    const page = { docId: doc.id, page: 1, text: "The lab fee is $20 and must be paid to enroll." };
    expect(shortlist(page, fees).some((passage) => passage.text.includes("lab fee is $20"))).toBe(true);
    expect(shortlist({ docId: doc.id, page: 1, text: "Parents may pay for coffee and feet warmers at the fundraiser." }, fees)).toHaveLength(0);
  });
});

describe("card files", () => {
  it("loads drafts beside the live cards, one file per id", async () => {
    const ids = (await loadAllCards()).map((card) => card.id).sort();
    expect(ids).toEqual(expect.arrayContaining(["recess-punishment", "defiance-suspension", "pupil-fees", "ssn-collection", "immigration-questions"]));
    expect((await loadCard("pupil-fees")).status).toBe("draft");
    await expect(loadCard("nope")).rejects.toThrow(/No rule card/);
  });
  it("a missing cards folder is an error; a missing drafts folder is fine", async () => {
    await expect(loadAllCards(join(__dirname, "no-such-cards-folder"))).rejects.toThrow(/ENOENT/);
    const onlyLive = await loadAllCards(join(__dirname, "../../public-data/sample/rules"));
    expect(onlyLive.map((card) => card.id)).toEqual(["recess-punishment"]);
  });
});

// Planner decisions after the fee hand-check (docs/HANDCHECK-fees.md), Nov 27.
describe("pupil-fees tuning", () => {
  const withDoc = (quote: string, passage: string, documentText: string) =>
    decide({ reading: reading(quote, true), passage: { docId: doc.id, page: 3, text: passage }, doc, school, card: fees, documentText });

  it("a ceremony fee is only a maybe, with the note", () => {
    const quote = "All fees must be paid in full for students to participate in the promotion ceremony.";
    const finding = at(fees, quote, true);
    expect(finding?.level).toBe("possible");
    expect(finding?.note).toContain("ceremony counts as an educational activity");
  });

  it("after-school care fees are dropped, even when the heading is far above the passage (Sycamore / Blue Oak)", () => {
    const quote = "A non-refundable annual registration fee of $5.00/family is due at the time of registration.";
    const page = `AFTER SCHOOL PROGRAM\nPrograms are provided by a partner and are not part of the academic day.\n${"Program hours and fee waivers are listed below. ".repeat(10)}\n${quote}`;
    expect(withDoc(quote, quote, page)).toBeNull();
  });

  it("college class costs are dropped (Roseland / CAVA dual enrollment)", () => {
    const quote = "Some courses may require payment of a materials fee to the instructor.";
    const page = `Since fall junior college classes begin before school staff has returned, students must plan early.\n${quote}`;
    expect(withDoc(quote, quote, page)).toBeNull();
  });

  it("the same sentence twice: only the copy inside the after-school section is dropped", () => {
    const quote = "A non-refundable annual registration fee of $5.00/family is due at the time of registration.";
    const passage = `Elective classes\n${quote}`;
    const file = `AFTER SCHOOL PROGRAM\n${quote}\n${"Science lab rules and safety glasses are covered here. ".repeat(40)}\n${passage}`;
    expect(withDoc(quote, passage, file)?.level).toBe("clear");
  });

  it("a later after-school section in the same passage does not drop the quote", () => {
    const quote = "Students in Art 2 must pay a materials fee of $25 for the semester.";
    const passage = `${quote}\nAFTER SCHOOL PROGRAM hours are listed on the website.`;
    expect(withDoc(quote, passage, passage)?.level).toBe("clear");
  });

  it("an ordinary class fee far below an after-school section still counts", () => {
    const quote = "Students in Art 2 must pay a materials fee of $25 for the semester.";
    const page = `AFTER SCHOOL PROGRAM details.\n${"Science lab rules and safety glasses are covered here. ".repeat(40)}\n${quote}`;
    expect(withDoc(quote, quote, page)?.level).toBe("clear");
  });

  it("fundraise or donate with no penalty is a maybe; with a penalty it stays clear", () => {
    const soft = "There is a fee for participation in each sport, which the student is expected to either fundraise or donate.";
    expect(at(fees, soft, true)?.level).toBe("possible");
    expect(at(fees, soft, true)?.note).toContain("fundraise or donate");
    const hard = "There is a fee for each sport; students who do not fundraise or donate it will not be allowed to play.";
    expect(at(fees, hard, true)?.level).toBe("clear");
  });

  it("a plain required fee is still clear", () => {
    expect(at(fees, "Students will be charged a fee of $40 for the second attempt at the course.", true)?.level).toBe("clear");
  });
});

describe("practice-set tuning (Nov 27)", () => {
  const defiance = read("defiance-suspension.json");
  it("an alternative assigned in lieu of suspension is not a suspension for defiance", () => {
    expect(at(defiance, "ATS is assigned by a school administrator for misbehavior or acts of defiance in lieu of suspension.", true)).toBeNull();
    expect(at(defiance, "Students may receive in-school work instead of suspension for disruption of class.", true)).toBeNull();
  });
  it("a plain suspension for defiance is still clear", () => {
    expect(at(defiance, "3. Suspension for willful defiance of authority and regulations, at the principal's discretion.", true)?.level).toBe("clear");
  });
  it("an unpaid-fees penalty sentence reaches the fee check", () => {
    expect(at(fees, "Students with unpaid fees may be disqualified from end-of-year activities.", false)?.level).toBe("clear");
  });
});

// Hand-check (docs/HANDCHECK-defiance.md), practice-set rows only: #17 Tulelake (table row) and #15 Savant (ISS, serious disruption).
describe("defiance: flattened table rows and serious disruption (Nov 27)", () => {
  const defiance = read("defiance-suspension.json");
  it("a suspension cell followed by a different row's label is only a maybe (Tulelake #17)", () => {
    const finding = at(defiance, "Detention or 1-3 day suspension Disrupting School Activities or Defiance to Staff.", true);
    expect(finding?.level).toBe("possible");
    expect(finding?.note).toContain("table");
  });
  it("a row label followed by its consequences stays clear", () => {
    expect(at(defiance, "Defiance of authority: conference, counseling, referral to the PBIS team, SST, suspension.", true)?.level).toBe("clear");
  });
  it("a suspension linked to defiance by a word (for, of, when) stays clear", () => {
    expect(at(defiance, "A third violation will result in suspension for one day for defiance.", true)?.level).toBe("clear");
    expect(at(defiance, "Out of School Suspension, when warranted by the severity of the behavior or repeated acts of defiance.", true)?.level).toBe("clear");
  });
  it("in-school suspension for behavior posing a serious disruption is only a maybe (Savant #15)", () => {
    const quote = "Occasionally, in-school suspension may be used as a form of a respectful, related consequence to behavior that is posing a serious disruption to the educational process.";
    expect(at(defiance, quote, true)?.level).toBe("possible");
  });
});
