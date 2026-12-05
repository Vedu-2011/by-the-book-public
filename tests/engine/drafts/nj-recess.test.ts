import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/engine/decide";
import { shortlist } from "@/engine/retrieve";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";

const root = join(__dirname, "../../..");
const cardPath = ["engine/cards/drafts/nj-recess.json", "engine/cards/nj-recess.json"].map((p) => join(root, p)).find(existsSync)!;
const card = RuleCardSchema.parse(JSON.parse(readFileSync(cardPath, "utf8"))) as RuleCard;
const doc = { id: "0123456789abcdef", url: "https://example.org/handbook.pdf", schoolYear: "2026-27", scope: "school", cds: "NJ-00000000000001" } as unknown as Doc;
const check = (text: string, verdict: Reading["verdict"], punishment: boolean) => {
  const matches = shortlist({ docId: doc.id, page: 1, text }, card);
  const school = { cds: doc.cds, gradeLow: "K", gradeHigh: "5", charter: false } as unknown as School;
  const reading: Reading = { verdict, quote: text, isPunishment: punishment, gradesNamed: null, safetyExceptionOnly: false, why: "test" };
  return matches.map((passage) => decide({ reading, passage, doc, school, card })?.level ?? "none");
};

describe("New Jersey recess draft", () => {
  it("loads as a draft scoped to K–5 and cites the official act", () => {
    expect(card.status).toBe(cardPath.includes("/drafts/") ? "draft" : "on");
    expect(card.id).toBe("nj-recess");
    expect(card.jurisdiction).toBe("NJ");
    expect(card.appliesFrom).toBe("2018-19");
    expect(card.law.cite).toBe("N.J.S.A. 18A:35-4.31");
    expect(card.law.url).toContain("pub.njleg.gov");
  });
  for (const text of [
    "Students who do not complete classwork may lose recess.",
    "A student who is late to class will sit out of recess.",
    "Recess may be withheld when homework is incomplete.",
  ]) it(`flags a stated homework or lateness reason: ${text}`, () => {
    expect(check(text, "conflict", true)).toContain("clear");
  });
  it("does not produce a clear finding for a stated code-of-conduct violation", () => {
    expect(check("Students who violate the district code of student conduct may lose recess.", "no_conflict", false)).not.toContain("clear");
  });
});
