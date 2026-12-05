// Every rule card (schema v2) carries test passages; this file runs them through the code prefilter and checks.
// positive: shortlisted, and a "conflict" answer from the reader is shown as clear.
// negative: never shown as clear (not shortlisted, excluded, overridden, or out of scope).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";
import { shortlist } from "@/engine/retrieve";
import { decide } from "@/engine/decide";

const dir = join(__dirname, "../../engine/cards");
const cards = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => RuleCardSchema.parse(JSON.parse(readFileSync(join(dir, f), "utf8"))));
const doc = { id: "0123456789abcdef", url: "https://example.org/h.pdf", schoolYear: "2025-26", scope: "school", cds: "01000000000001" } as unknown as Doc;

type TestPassage = RuleCard["tests"]["positive"][number];
function levelFor(card: RuleCard, t: TestPassage): "clear" | "possible" | "none" {
  const school = { cds: doc.cds, gradeLow: t.gradeLow ?? card.scope.gradeLow, gradeHigh: t.gradeHigh ?? card.scope.gradeHigh, charter: false } as unknown as School;
  const cardDoc = { ...doc, schoolYear: card.appliesFrom ?? doc.schoolYear };
  const passages = shortlist({ docId: cardDoc.id, page: 1, text: t.text }, card);
  if (passages.length === 0) return "none";
  const quote = t.quote ?? t.text;
  const explicitNonPunitive = /\b(?:must not|may not)\b.*\b(?:delay|withhold|exclude)|\bafter recess\b|\bfeels? ill\b.*\bmay stay inside\b/i.test(t.text);
  const reading: Reading = { verdict: "conflict", quote, isPunishment: !explicitNonPunitive, gradesNamed: null, safetyExceptionOnly: false, why: "test" };
  const levels = passages.map((passage) => decide({ reading, passage, doc: cardDoc, school, card })?.level ?? "none");
  return levels.includes("clear") ? "clear" : levels.includes("possible") ? "possible" : "none";
}

describe("rule cards are schema v2", () => {
  it("every card has v2 fields and both kinds of test passages", () => {
    expect(cards.length).toBeGreaterThanOrEqual(2);
    for (const card of cards) {
      expect(card.schemaVersion, card.id).toBe(2);
      expect(["CA", "IL", "MN", "OK"], card.id).toContain(card.jurisdiction);
      expect(card.tests.positive.length, card.id).toBeGreaterThan(0);
      expect(card.tests.negative.length, card.id).toBeGreaterThan(0);
    }
  });
  it("cards share one passage window, so one reader call can answer every card on a passage", () => {
    expect(new Set(cards.map((card) => card.find.window)).size).toBe(1);
  });
});

for (const card of cards) {
  describe(`card ${card.id}`, () => {
    for (const t of card.tests.positive) it(`positive: ${t.note}`, () => expect(levelFor(card, t)).toBe("clear"));
    for (const t of card.tests.negative) it(`negative: ${t.note}`, () => expect(levelFor(card, t)).not.toBe("clear"));
  });
}

describe("sunset date", () => {
  const defiance = cards.find((card) => card.id === "defiance-suspension")!;
  const t = defiance.tests.positive[0];
  const school = { cds: doc.cds, gradeLow: "9", gradeHigh: "12", charter: false } as unknown as School;
  const reading: Reading = { verdict: "conflict", quote: t.text, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "test" };
  const at = (schoolYear: string) => decide({ reading, passage: { docId: doc.id, page: 1, text: t.text }, doc: { ...doc, schoolYear }, school, card: defiance })?.level ?? "none";
  it("grades 9-12: a handbook for a school year that starts on or after July 1, 2029 gets no finding (48900(k)(4))", () => {
    expect(defiance.gradeBands?.find((b) => b.gradeLow === "9")?.until).toBe("2029-07-01");
    expect(at("2028-29")).toBe("clear");
    expect(at("2029-30")).toBe("none");
  });
  it("kindergarten to grade 5 has no end date in today's 48900(k)(2), so a K-5 school still gets a finding in 2029-30", () => {
    const k5 = { cds: doc.cds, gradeLow: "K", gradeHigh: "5", charter: false } as unknown as School;
    const level = decide({ reading, passage: { docId: doc.id, page: 1, text: t.text }, doc: { ...doc, schoolYear: "2029-30" }, school: k5, card: defiance })?.level;
    expect(level).toBe("clear");
  });
  it("a K-8 school keeps its K-5 band after 2029, grades 6-8 alone do not", () => {
    const run = (gradeLow: string, gradeHigh: string) => decide({ reading, passage: { docId: doc.id, page: 1, text: t.text }, doc: { ...doc, schoolYear: "2030-31" }, school: { cds: doc.cds, gradeLow, gradeHigh, charter: false } as unknown as School, card: defiance })?.level ?? "none";
    expect(run("K", "8")).toBe("clear");
    expect(run("6", "8")).toBe("none");
  });
});

describe("the planner's Nov 28 decisions, on real handbook sentences", () => {
  const level = (cardId: string, t: TestPassage) => levelFor(cards.find((c) => c.id === cardId)!, t);
  it("recess at a grade 6-8 school is possible, with the note that names the missing fact (49056(c)(2)(C), 51222)", () => {
    const recess = cards.find((c) => c.id === "recess-punishment")!;
    const t = { text: "Examples of consequences may be: • Time out at recess or in office for reflection", gradeLow: "6", gradeHigh: "8", note: "" };
    expect(level("recess-punishment", t)).toBe("possible");
    const school = { cds: doc.cds, gradeLow: "6", gradeHigh: "8", charter: false } as unknown as School;
    const reading: Reading = { verdict: "conflict", quote: t.text, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "test" };
    const f = decide({ reading, passage: { docId: doc.id, page: 1, text: t.text }, doc, school, card: recess });
    expect(f?.note).toMatch(/51222/);
    expect(f?.note).toMatch(/49056\(c\)\(2\)\(C\)/);
  });
  it("the five EC 48900.1 / bus-riding sentences are not findings at all", () => {
    const defiance = cards.find((c) => c.id === "defiance-suspension")!;
    for (const t of defiance.tests.negative.filter((n) => /48900\.1|riding the bus/.test(n.note))) expect(level("defiance-suspension", t), t.note).toBe("none");
  });
  it("the general suspension standard and the bus paragraph are possible, not clear", () => {
    const defiance = cards.find((c) => c.id === "defiance-suspension")!;
    for (const t of defiance.tests.negative.filter((n) => /general standard|bus conduct/.test(n.note))) expect(level("defiance-suspension", t), t.note).toBe("possible");
  });
  it("Illinois play time is checked from 2021-22 (P.A. 102-357, effective Aug 13, 2021), not from the 2025 renumbering", () => {
    const il = cards.find((c) => c.id === "il-recess")!;
    expect(il.appliesFrom).toBe("2021-22");
    expect(il.effectiveDate).toBe("2021-08-13");
  });
});
