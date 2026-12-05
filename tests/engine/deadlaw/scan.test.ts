import { describe, expect, it } from "vitest";
import { CITATIONS, findHits, isNegated, quoteOnPage, yearAfterChange } from "@/engine/deadlaw/scan";
import { CitationListSchema } from "@/engine/deadlaw/schema";
import { existsSync } from "node:fs";
import { join } from "node:path";

const ca = CITATIONS.find((c) => c.id === "ca-edc-44807-5")!;
const il = CITATIONS.find((c) => c.id === "il-105-5-27-6-3")!;

describe("citations.json", () => {
  it("parses and every law file exists in engine/laws", () => {
    expect(CitationListSchema.parse(CITATIONS)).toHaveLength(2);
    for (const c of CITATIONS) expect(existsSync(join(process.cwd(), "engine/laws", c.lawFile))).toBe(true);
  });
  it("labels the Illinois number as renumbered, not repealed", () => {
    expect(il.kind).toBe("renumbered");
    expect(ca.kind).toBe("repealed");
  });
});

describe("findHits — California 44807.5", () => {
  it("finds the old section number printed as a rule", () => {
    const page = "Detention rules apply. Recess Restrictions [EC § 44807.5] A teacher may restrict for disciplinary purposes the time a student under his or her supervision is allowed for recess. Lockers belong to Sample Unified.";
    const hits = findHits(page, ca);
    expect(hits).toHaveLength(1);
    expect(hits[0].quote).toContain("44807.5");
    expect(hits[0].quote).toContain("restrict for disciplinary purposes");
    expect(hits[0].phrase).toBe(true);
    expect(quoteOnPage(hits[0].quote, page)).toBe(true);
  });
  it("finds the old rule's words without the number", () => {
    const page = "RESTRICTION. A teacher may restrict for disciplinary purposes the time a pupil is allowed for recess. DETENTION follows.";
    expect(findHits(page, ca)).toHaveLength(1);
  });
  it("finds a number written with spaces", () => {
    expect(findHits("Recess time may be limited by the teacher as a consequence (E.C. 44807 .5).", ca)).toHaveLength(1);
  });
  it("skips text that says the law changed", () => {
    expect(findHits("Pupil Rights - Recess SB 291 - This bill deletes the authority of a teacher to restrict for disciplinary purposes the time a pupil is allowed for recess.", ca)).toHaveLength(0);
    expect(findHits("Recess may not be withheld under EC 49056 (formerly EC 44807.5) except for an immediate safety threat.", ca)).toHaveLength(0);
    expect(findHits("Education Code 44807.5 was repealed, so recess is no longer taken away as a consequence.", ca)).toHaveLength(0);
  });
  it("does not match other numbers", () => {
    expect(findHits("Teachers hold pupils to account on the playground under Education Code 44807 at all times.", ca)).toHaveLength(0);
    expect(findHits("Teachers follow Education Code 44807.55 here for a made-up reason today.", ca)).toHaveLength(0);
  });
  it("cuts a long list of code sections to at most 60 words around the match", () => {
    const list = Array.from({ length: 80 }, (_, i) => `${30000 + i} Topic`).join(" ");
    const page = `Legal Reference: EDUCATION CODE ${list} 44807.5 Restriction from recess ${list}`;
    const [hit] = findHits(page, ca);
    expect(hit.quote.split(" ").length).toBeLessThanOrEqual(60);
    expect(hit.quote).toContain("44807.5 Restriction from recess");
  });
  it("drops a quote that holds a phone number or email", () => {
    expect(findHits("Recess limits follow EC 44807.5; call 555-010-0199 with questions about it.", ca)).toHaveLength(0);
  });
  it("does not treat a decimal number as a sentence end", () => {
    const [hit] = findHits("Students lose recess under E.C. 44807.5 when they break class rules often.", ca);
    expect(hit.quote).toBe("Students lose recess under E.C. 44807.5 when they break class rules often.");
  });
});

describe("findHits — Illinois 27-6.3", () => {
  it("finds the old number", () => {
    expect(findHits("Play time is required daily for grades K-5 (105 ILCS 5/27-6.3) at every school.", il)).toHaveLength(1);
  });
  it("does not match 27-6 or 27-6.5", () => {
    expect(findHits("Physical education is required daily under 105 ILCS 5/27-6 and 5/27-6.5 for all.", il)).toHaveLength(0);
  });
  it("skips text that names the new number", () => {
    expect(findHits("Play time is required (105 ILCS 5/27-715, was 5/27-6.3) for all kindergarten students.", il)).toHaveLength(0);
  });
});

describe("helpers", () => {
  it("isNegated looks only near the match", () => {
    const far = `${"word ".repeat(80)}repealed ${"word ".repeat(80)}`;
    expect(isNegated(`${far}44807.5`, far.length, far.length + 7)).toBe(false);
  });
  it("yearAfterChange compares the school year start to the law date", () => {
    expect(yearAfterChange("2024-25", "2024-01-01")).toBe(true);
    expect(yearAfterChange("2023-24", "2024-01-01")).toBe(false);
    expect(yearAfterChange(null, "2024-01-01")).toBeNull();
  });
});

describe("quote edges", () => {
  it("starts the quote at a numbered heading", () => {
    const [hit] = findHits("A good climate helps learning. 4.4 RESTRICTION A teacher may restrict for disciplinary purposes the time a pupil is allowed for recess (E.C.44807.5). 4.5 DETENTION Next.", ca);
    expect(hit.quote.startsWith("4.4 RESTRICTION")).toBe(true);
    expect(hit.printsRule).toBe(true);
  });
  it("keeps a trailing citation with its sentence", () => {
    const [hit] = findHits("RESTRICTION A teacher may give a short time out during recess for grades TK-6. (E.C. 44807.5) EXCLUSION follows here.", ca);
    expect(hit.quote).toContain("A teacher may give a short time out");
    expect(hit.printsRule).toBe(true);
  });
  it("marks a legal-reference list as not stating the rule", () => {
    const [hit] = findHits("Legal Reference: EDUCATION CODE 35291 Rules 37223 Weekend classes 44807.5 Restriction from recess 48900-48926 Suspension and expulsion", ca);
    expect(hit.printsRule).toBe(false);
  });
  it("does not treat code-section ranges as a phone number", () => {
    expect(findHits("Legal Reference: 35291.5-35291.7 Rules 44807.5 Restriction from recess 48900-48926 Suspension", ca)).toHaveLength(1);
  });
});
