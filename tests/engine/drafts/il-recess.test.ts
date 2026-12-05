import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/engine/decide";
import { shortlist } from "@/engine/retrieve";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";

const root = join(__dirname, "../../..");
// The card lives in engine/cards/drafts/ while a draft and in engine/cards/ once switched on (scripts/card-status.ts).
const cardPath = ["engine/cards/il-recess.json", "engine/cards/drafts/il-recess.json"].map((p) => join(root, p)).find((p) => existsSync(p))!;
const card = RuleCardSchema.parse(JSON.parse(readFileSync(cardPath, "utf8"))) as RuleCard;
const lawNotes = readFileSync(join(root, "docs/states/il.md"), "utf8");
const doc = { id: "0123456789abcdef", url: "https://example.org/handbook.pdf", schoolYear: "2025-26", scope: "school", cds: "01000000000001" } as unknown as Doc;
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
  const reading: Reading = {
    verdict,
    quote: passage.quote ?? passage.text,
    isPunishment: verdict === "conflict",
    gradesNamed: null,
    safetyExceptionOnly: false,
    why: "test",
  };
  const levels = matches.map((matched) => decide({ reading, passage: matched, doc, school, card })?.level ?? "none");
  return levels.includes("clear") ? "clear" : levels.includes("possible") ? "possible" : "none";
}

describe("Illinois recess draft card", () => {
  it("loads as a v2 IL draft for K–5 with the official law source", () => {
    expect(card.schemaVersion).toBe(2);
    expect(card.id).toBe("il-recess");
    expect(card.status).toBe(cardPath.includes("/drafts/") ? "draft" : "on"); // folder and status agree
    expect(card.kind).toBe("conflict");
    expect(card.jurisdiction).toBe("IL");
    expect(card.scope).toEqual({ gradeLow: "K", gradeHigh: "5", charters: true });
    expect(card.appliesFrom).toBe("2021-22"); // P.A. 102-357 added the rule, effective Aug 13, 2021 (docs/law-audit/official/il-pa-102-0357.md)
    expect(card.effectiveDate).toBe("2021-08-13");
    expect(card.law.cite).toBe("Illinois School Code, 105 ILCS 5/27-715(e)");
    expect(card.law.url).toBe("https://www.ilga.gov/Documents/legislation/ilcs/documents/010500050K27-715.htm");
    expect(card.law.textFile).toBe("docs/states/il.md");
    expect(lawNotes).toContain("(e) All public schools shall prohibit the withholding of play time as a disciplinary or punitive action");
    expect(card.question).toContain("Set isPunishment true only when");
    expect(card.plain.en).toContain("immediate threat");
    expect(card.whatToDo.en).toContain("105 ILCS 5/27-715(e)");
  });

  it("has at least six original positive and negative passages", () => {
    expect(card.tests.positive.length).toBeGreaterThanOrEqual(6);
    expect(card.tests.negative.length).toBeGreaterThanOrEqual(6);
    expect(card.tests.negative.filter((passage) => passage.note.startsWith("plain:")).length).toBeGreaterThanOrEqual(2);
  });

  for (const passage of card.tests.positive) {
    it(`shortlists and finds a punitive withholding: ${passage.note}`, () => {
      expect(shortlisted(passage).length).toBeGreaterThan(0);
      expect(levelFor(passage)).toBe("clear");
    });
  }

  for (const passage of card.tests.negative) {
    it(`does not mark a non-conflict clear: ${passage.note}`, () => {
      if (passage.note.startsWith("plain:")) expect(shortlisted(passage)).toEqual([]);
      expect(levelFor(passage, "no_conflict")).not.toBe("clear");
    });
  }
});
