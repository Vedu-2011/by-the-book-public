import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/engine/decide";
import { shortlist } from "@/engine/retrieve";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";

const root = join(__dirname, "../../..");
const cardPath = ["engine/cards/drafts/mn-recess.json", "engine/cards/mn-recess.json"].map((p) => join(root, p)).find((p) => existsSync(p))!;
const card = RuleCardSchema.parse(JSON.parse(readFileSync(cardPath, "utf8"))) as RuleCard;
const lawNotes = readFileSync(join(root, "docs/states/mn.md"), "utf8");
const doc = { id: "0123456789abcdef", url: "https://example.org/handbook.pdf", schoolYear: "2025-26", scope: "school", cds: "27000000000001" } as unknown as Doc;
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

describe("Minnesota recess draft card", () => {
  it("loads as a v2 MN draft with the official law source and full school scope", () => {
    expect(card.schemaVersion).toBe(2);
    expect(card.id).toBe("mn-recess");
    expect(card.status).toBe(cardPath.includes("/drafts/") ? "draft" : "on");
    expect(card.kind).toBe("conflict");
    expect(card.jurisdiction).toBe("MN");
    expect(card.scope).toEqual({ gradeLow: "PK", gradeHigh: "12", charters: true });
    expect(card.appliesFrom).toBe("2023-24");
    expect(card.effectiveDate).toBe("2023-07-01");
    expect(card.law.cite).toBe("Minnesota Statutes §121A.611(c)-(e)");
    expect(card.law.url).toBe("https://www.revisor.mn.gov/statutes/2026/cite/121A.611");
    expect(card.law.textFile).toBe("docs/states/mn.md");
    expect(lawNotes).toContain("A school district or charter school must not use recess detention unless:");
    expect(lawNotes).toContain("A school district or charter school must not withhold recess from a student based on incomplete schoolwork.");
    expect(card.needsPunishment).toBe(true);
    expect(card.question).toContain("incomplete schoolwork is prohibited");
    expect(card.plain.en).toContain("unfinished schoolwork");
    expect(card.whatToDo.en).toContain("§121A.611(c)-(e)");
  });

  it("has at least six original positive and negative passages", () => {
    expect(card.tests.positive.length).toBeGreaterThanOrEqual(6);
    expect(card.tests.negative.length).toBeGreaterThanOrEqual(6);
    expect(card.tests.negative.filter((passage) => passage.note.startsWith("plain:")).length).toBeGreaterThanOrEqual(2);
  });

  for (const passage of card.tests.positive) {
    it(`shortlists and finds a prohibited recess consequence: ${passage.note}`, () => {
      expect(shortlisted(passage).length).toBeGreaterThan(0);
      expect(levelFor(passage)).toBe("clear");
    });
  }

  for (const passage of card.tests.negative) {
    it(`does not mark a permitted or unrelated passage clear: ${passage.note}`, () => {
      if (passage.note.startsWith("plain:")) expect(shortlisted(passage)).toEqual([]);
      expect(levelFor(passage, "no_conflict")).not.toBe("clear");
    });
  }
});
