import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/engine/decide";
import { shortlist } from "@/engine/retrieve";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";

const root = join(__dirname, "../../..");
const cardPath = ["engine/cards/ct-recess.json", "engine/cards/drafts/ct-recess.json"].map((p) => join(root, p)).find((p) => existsSync(p))!;
const card = RuleCardSchema.parse(JSON.parse(readFileSync(cardPath, "utf8"))) as RuleCard;
const lawNotes = readFileSync(join(root, "docs/states/ct.md"), "utf8");
const doc = { id: "0123456789abcdef", url: "https://example.org/handbook.pdf", schoolYear: "2025-26", scope: "school", cds: "090010001001" } as unknown as Doc;
type TestPassage = RuleCard["tests"]["positive"][number];

const shortlisted = (passage: TestPassage) => shortlist({ docId: doc.id, page: 1, text: passage.text }, card);

function levelFor(passage: TestPassage, verdict: Reading["verdict"] = "conflict"): "clear" | "possible" | "none" {
  const school = {
    cds: doc.cds,
    gradeLow: passage.gradeLow ?? card.scope.gradeLow,
    gradeHigh: passage.gradeHigh ?? card.scope.gradeHigh,
    charter: false,
  } as unknown as School;
  const matches = shortlisted(passage);
  if (!matches.length) return "none";
  const reading: Reading = { verdict, quote: passage.quote ?? passage.text, isPunishment: verdict === "conflict", gradesNamed: null, safetyExceptionOnly: false, why: "test" };
  const levels = matches.map((matched) => decide({ reading, passage: matched, doc, school, card })?.level ?? "none");
  return levels.includes("clear") ? "clear" : levels.includes("possible") ? "possible" : "none";
}

describe("Connecticut recess draft card", () => {
  it("loads as a v2 CT draft with the official source and elementary scope", () => {
    expect(card.schemaVersion).toBe(2);
    expect(card.id).toBe("ct-recess");
    expect(card.status).toBe("draft");
    expect(card.jurisdiction).toBe("CT");
    expect(card.kind).toBe("conflict");
    expect(card.scope).toEqual({ gradeLow: "K", gradeHigh: "8", charters: true });
    expect(card.appliesFrom).toBe("2022-23");
    expect(card.effectiveDate).toBe("2022-07-01");
    expect(card.law.cite).toBe("Conn. Gen. Stat. § 10-221o(a)-(b)");
    expect(card.law.url).toBe("https://www.cga.ct.gov/2025/pub/chap_170.htm");
    expect(card.law.textFile).toBe("engine/laws/ct-10-221o.md");
    expect(lawNotes).toContain("not permit such prevention or restriction if a student does not complete such student's work on time or for such student's academic performance");
    expect(card.needsPunishment).toBe(true);
    expect(card.question).toContain("did not complete work on time");
    expect(card.plain.en).toContain("academic performance");
    expect(card.whatToDo.en).toContain("§ 10-221o(b)");
  });

  it("has at least six original positive and negative passages", () => {
    expect(card.tests.positive.length).toBeGreaterThanOrEqual(6);
    expect(card.tests.negative.length).toBeGreaterThanOrEqual(6);
    expect(card.tests.negative.filter((passage) => passage.note.startsWith("plain:")).length).toBeGreaterThanOrEqual(2);
  });

  for (const passage of card.tests.positive) {
    it(`shortlists and finds a prohibited work or performance consequence: ${passage.note}`, () => {
      expect(shortlisted(passage).length).toBeGreaterThan(0);
      expect(levelFor(passage)).toBe("clear");
    });
  }

  for (const passage of card.tests.negative) {
    it(`does not mark a permitted or context-dependent passage clear: ${passage.note}`, () => {
      if (passage.note.startsWith("plain:")) expect(shortlisted(passage)).toEqual([]);
      expect(levelFor(passage, passage.note.includes("behavior restriction") ? "conflict" : "no_conflict")).not.toBe("clear");
    });
  }
});
