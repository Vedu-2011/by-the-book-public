import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/engine/decide";
import { shortlist } from "@/engine/retrieve";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";

const root = join(__dirname, "../../..");
const cardPath = ["engine/cards/drafts/ok-recess.json", "engine/cards/ok-recess.json"].map((p) => join(root, p)).find((p) => existsSync(p))!;
const card = RuleCardSchema.parse(JSON.parse(readFileSync(cardPath, "utf8"))) as RuleCard;
const lawNotes = readFileSync(join(root, "docs/states/candidates.md"), "utf8");
const doc = { id: "0123456789abcdef", url: "https://example.org/handbook.pdf", schoolYear: "2026-27", scope: "school", cds: "OK-00000000000001" } as unknown as Doc;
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

describe("Oklahoma recess card", () => {
  it("loads as an active Oklahoma K–5 card with the official law source and school-year scope", () => {
    expect(card.schemaVersion).toBe(2);
    expect(card.id).toBe("ok-recess");
    expect(card.status).toBe("on");
    expect(card.kind).toBe("conflict");
    expect(card.jurisdiction).toBe("OK");
    expect(card.scope).toEqual({ gradeLow: "K", gradeHigh: "5", charters: true });
    expect(card.appliesFrom).toBe("2026-27");
    expect(card.effectiveDate).toBe("2026-07-01");
    expect(card.law.cite).toBe("70 O.S. § 11-103.9(D)");
    expect(card.law.url).toBe("https://www.oklegislature.gov/cf_pdf/2025-26%20ENR/SB/SB1481%20ENR.PDF");
    expect(card.law.textFile).toBe("docs/states/candidates.md");
    expect(lawNotes).toContain("No student shall be prohibited from participating in recess as a form of discipline.");
    expect(card.question).toContain("full-day kindergarten or grades 1–5");
    expect(card.question).toContain("also includes an emergency clause in section 3");
    expect(card.question).toContain("limited to handbooks labeled 2026–27 or later");
    expect(card.needsPunishment).toBe(true);
  });

  it("has at least six original positive and negative passages", () => {
    expect(card.tests.positive.length).toBeGreaterThanOrEqual(6);
    expect(card.tests.negative.length).toBeGreaterThanOrEqual(6);
    expect(card.tests.negative.filter((passage) => passage.note.startsWith("plain:")).length).toBeGreaterThanOrEqual(2);
  });

  for (const passage of card.tests.positive) {
    it(`shortlists and finds a disciplinary recess exclusion: ${passage.note}`, () => {
      expect(shortlisted(passage).length).toBeGreaterThan(0);
      expect(levelFor(passage)).toBe("clear");
    });
  }

  for (const passage of card.tests.negative) {
    it(`does not mark an unrelated or non-disciplinary passage clear: ${passage.note}`, () => {
      if (passage.note.startsWith("plain:")) expect(shortlisted(passage)).toEqual([]);
      expect(levelFor(passage, "no_conflict")).not.toBe("clear");
    });
  }
});
