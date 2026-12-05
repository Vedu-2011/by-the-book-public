import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/engine/decide";
import { shortlist } from "@/engine/retrieve";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";

const root = join(__dirname, "../../..");
const cardPath = ["engine/cards/drafts/tn-recess.json", "engine/cards/tn-recess.json"].map((p) => join(root, p)).find(existsSync)!;
const card = RuleCardSchema.parse(JSON.parse(readFileSync(cardPath, "utf8"))) as RuleCard;
const doc = { id: "0123456789abcdef", url: "https://example.org/handbook.pdf", schoolYear: "2026-27", scope: "school", cds: "TN-00000000000001" } as unknown as Doc;
const check = (text: string, verdict: Reading["verdict"], punishment: boolean) => {
  const matches = shortlist({ docId: doc.id, page: 1, text }, card);
  const school = { cds: doc.cds, gradeLow: "K", gradeHigh: "5", charter: false } as unknown as School;
  const reading: Reading = { verdict, quote: text, isPunishment: punishment, gradesNamed: null, safetyExceptionOnly: false, why: "test" };
  return matches.map((passage) => decide({ reading, passage, doc, school, card })?.level ?? "none");
};

describe("Tennessee recess draft", () => {
  it("loads as a draft and cites Public Chapter 306", () => {
    expect(card.status).toBe(cardPath.includes("/drafts/") ? "draft" : "on");
    expect(card.id).toBe("tn-recess");
    expect(card.jurisdiction).toBe("TN");
    expect(card.effectiveDate).toBe("2025-07-01");
    expect(card.law.url).toContain("pc0306.pdf");
  });
  it("flags recess withheld as punishment", () => {
    expect(check("A student may lose recess as a disciplinary consequence.", "conflict", true)).toContain("clear");
  });
  it("does not flag a weather change or a schedule statement", () => {
    expect(check("Outdoor recess moves indoors during severe weather.", "no_conflict", false)).toEqual([]);
    expect(check("Students receive forty minutes of physical activity each day.", "no_conflict", false)).toEqual([]);
  });
});
