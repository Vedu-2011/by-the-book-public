import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/engine/decide";
import { shortlist } from "@/engine/retrieve";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";

const root = join(__dirname, "../../..");
const cardPath = ["engine/cards/drafts/wv-recess.json", "engine/cards/wv-recess.json"].map((p) => join(root, p)).find(existsSync)!;
const card = RuleCardSchema.parse(JSON.parse(readFileSync(cardPath, "utf8"))) as RuleCard;
const doc = { id: "0123456789abcdef", url: "https://example.org/handbook.pdf", schoolYear: "2026-27", scope: "school", cds: "WV-00000000000001" } as unknown as Doc;
const check = (text: string, verdict: Reading["verdict"]) => {
  const matches = shortlist({ docId: doc.id, page: 1, text }, card);
  const school = { cds: doc.cds, gradeLow: "K", gradeHigh: "5", charter: false } as unknown as School;
  const reading: Reading = { verdict, quote: text, isPunishment: verdict === "conflict", gradesNamed: null, safetyExceptionOnly: false, why: "test" };
  return matches.map((passage) => decide({ reading, passage, doc, school, card })?.level ?? "none");
};

describe("West Virginia recess draft", () => {
  it("loads as a draft with official WVDE policy source", () => {
    expect(card.status).toBe(cardPath.includes("/drafts/") ? "draft" : "on");
    expect(card.id).toBe("wv-recess");
    expect(card.jurisdiction).toBe("WV");
    expect(card.law.url).toContain("wveis.k12.wv.us");
  });
  it("flags discipline and assignment exclusions", () => {
    expect(check("Students may lose recess as a disciplinary action.", "conflict")).toContain("clear");
    expect(check("Recess may be withheld until unfinished assignments are complete.", "conflict")).toContain("clear");
  });
  it("does not flag weather relocation or a duration statement", () => {
    expect(check("Outdoor recess moves into the gym during rain.", "no_conflict")).toEqual([]);
    expect(check("Students receive thirty minutes of recess daily.", "no_conflict")).toEqual([]);
  });
});
