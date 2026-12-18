// Draft rule cards (engine/cards/drafts/*.json): not run on real handbooks yet.
// Checks: each card parses with the v2 schema, stays a draft, has 6+ positive and 6+ negative passages,
// the code prefilter catches every positive (and the code shows it clear with a "conflict" answer),
// no negative is ever shown clear, and the "plain" negatives are not even shortlisted.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RuleCardSchema, type Doc, type Reading, type RuleCard, type School } from "@/lib/schema";
import { shortlist } from "@/engine/retrieve";
import { decide } from "@/engine/decide";

const root = join(__dirname, "../../..");
const load = (dir: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ file: f, card: RuleCardSchema.parse(JSON.parse(readFileSync(join(dir, f), "utf8"))) }));

const drafts = load(join(root, "engine/cards/drafts"));
const californiaDrafts = drafts.filter(({ card }) => card.jurisdiction === "CA");
const liveCards = load(join(root, "engine/cards")).map((entry) => entry.card);
const MIN_PASSAGES = 6;

const doc = { id: "0123456789abcdef", url: "https://example.org/h.pdf", schoolYear: "2026-27", scope: "school", cds: "01000000000001" } as unknown as Doc;
type TestPassage = RuleCard["tests"]["positive"][number];

const shortlisted = (card: RuleCard, t: TestPassage) => shortlist({ docId: doc.id, page: 1, text: t.text }, card);

function levelFor(card: RuleCard, t: TestPassage): "clear" | "possible" | "none" {
  const school = { cds: doc.cds, gradeLow: t.gradeLow ?? card.scope.gradeLow, gradeHigh: t.gradeHigh ?? card.scope.gradeHigh, charter: false } as unknown as School;
  const passages = shortlisted(card, t);
  if (passages.length === 0) return "none";
  const reading: Reading = { verdict: "conflict", quote: t.quote ?? t.text, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "test" };
  const levels = passages.map((passage) => decide({ reading, passage, doc, school, card })?.level ?? "none");
  return levels.includes("clear") ? "clear" : levels.includes("possible") ? "possible" : "none";
}

describe("draft cards", () => {
  it("there are four California draft cards", () => {
    expect(californiaDrafts.map((d) => d.card.id).sort()).toEqual(["immigration-questions", "pupil-fees", "restraint-seclusion", "ssn-collection"]);
  });

  for (const { file, card } of californiaDrafts) {
    describe(card.id, () => {
      it("is a v2 draft named after its file, with an official leginfo link and a law note in docs/laws", () => {
        expect(file).toBe(`${card.id}.json`);
        expect(card.schemaVersion).toBe(2);
        expect(card.status).toBe("draft");
        expect(card.jurisdiction).toBe("CA");
        expect(card.kind).toBe("conflict");
        expect(card.law.url).toMatch(/^https:\/\/leginfo\.legislature\.ca\.gov\/faces\/codes_displaySection\.xhtml\?sectionNum=/);
        expect(card.law.textFile).toMatch(/^engine\/laws\/edc-[\w-]+\.md$/);
        expect(existsSync(join(root, "docs/laws", `${card.id}.md`))).toBe(true);
        expect(card.plain.en.length).toBeGreaterThan(0);
        expect(card.whatToDo.en.length).toBeGreaterThan(0);
      });

      it("does not reuse a live card id and shares the live cards' passage window", () => {
        expect(liveCards.map((c) => c.id)).not.toContain(card.id);
        for (const live of liveCards) expect(card.find.window).toBe(live.find.window);
      });

      it(`has ${MIN_PASSAGES}+ positive and ${MIN_PASSAGES}+ negative test passages, with plain negatives`, () => {
        expect(card.tests.positive.length).toBeGreaterThanOrEqual(MIN_PASSAGES);
        expect(card.tests.negative.length).toBeGreaterThanOrEqual(MIN_PASSAGES);
        expect(card.tests.negative.filter((t) => t.note.startsWith("plain:")).length).toBeGreaterThanOrEqual(2);
      });

      for (const t of card.tests.positive) {
        it(`positive is shortlisted and clear: ${t.note}`, () => {
          expect(shortlisted(card, t).length).toBeGreaterThan(0);
          expect(levelFor(card, t)).toBe("clear");
        });
      }
      for (const t of card.tests.negative) {
        it(`negative is never clear: ${t.note}`, () => {
          if (t.note.startsWith("plain:")) expect(shortlisted(card, t)).toEqual([]);
          expect(levelFor(card, t)).not.toBe("clear");
        });
      }
    });
  }
});
