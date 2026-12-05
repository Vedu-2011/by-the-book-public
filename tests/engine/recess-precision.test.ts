// Recess card precision/recall patterns found on the DEV bench passages (never the frozen ones).
// Each case is a real dev-passage shape: the reading is what the model returned, decide() is what the site shows.
import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RuleCardSchema, type Doc, type Reading, type School } from "@/lib/schema";
import { decide } from "@/engine/decide";
import { promptVersion, readPassage, type MessageClient } from "@/engine/reader";

const card = RuleCardSchema.parse(JSON.parse(readFileSync(join(__dirname, "../../engine/cards/recess-punishment.json"), "utf8")));
const doc = { id: "doc1", url: "https://example.org/h.pdf", schoolYear: "2025-26", scope: "school", cds: "01000000000001" } as unknown as Doc;
const school = { cds: "01000000000001", gradeLow: "K", gradeHigh: "5", charter: false } as unknown as School;

const conflict = (quote: string, more: Partial<Reading> = {}): Reading =>
  ({ verdict: "conflict", quote, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "test", ...more });
const level = (text: string, reading: Reading) => decide({ reading, passage: { docId: "doc1", page: 3, text }, doc, school, card })?.level ?? "none";

describe("precision: passages that only look like recess denial", () => {
  it("a consequence list that EXCLUDES recess is not a finding", () => {
    const text = "● Phone call home ● Loss of privilege (cannot be recess) ● Restoration (“give back time”) ● Behavior contract";
    expect(level(text, conflict("● Phone call home ● Loss of privilege (cannot be recess) ● Restoration"))).toBe("none");
    const text2 = "Detention In-School Suspension Loss of Privileges (e.g. free choice Friday, not recess) Mentoring Parent Conference";
    expect(level(text2, conflict("Detention In-School Suspension Loss of Privileges (e.g. free choice Friday, not recess)"))).toBe("none");
  });

  it("an exclusion in one part does not hide a real denial in another part", () => {
    const quote = "Repeated misbehavior results in loss of recess for one day. Lunch time is not recess and is never taken away.";
    expect(level(quote, conflict(quote))).toBe("clear");
    const clauses = "Loss of recess for repeated misbehavior, but lunch is not recess and stays free.";
    expect(level(clauses, conflict(clauses))).toBe("clear");
    const bullets = "● Loss of recess ● Loss of privilege (cannot be recess) ● Phone call home";
    expect(level(bullets, conflict(bullets))).toBe("clear");
  });

  it("a rule that detention will NOT happen at recess is not a finding", () => {
    const text = "Lunch detention is served in room 4. Detention will not be held during recess as a consequence for behavior.";
    expect(level(text, conflict("Detention will not be held during recess as a consequence for behavior."))).toBe("none");
  });

  it("the old EC 44807 'strict account … during recess' sentence is not a finding", () => {
    const text = "Every teacher shall hold students to a strict account for their conduct on the playgrounds, or during recess, and behavior.";
    expect(level(text, conflict("Every teacher shall hold students to a strict account for their conduct on the playgrounds, or during recess, and behavior."))).toBe("none");
  });
});

describe("recall: real recess denial the quote check used to throw away", () => {
  const cases: [string, string][] = [
    ["plural recesses", "• Detention • In-School Suspension • Loss of one or more recesses • Parent contact"],
    ["bench time", "e. Bench time: Students will be assigned to bench time during recess, lunch recess, or remain after school."],
    ["recess restriction", "Students may be verbally warned, counseled, assigned a time-out or recess restriction, or detention."],
    ["restriction from playground", "consequences may include a warning, parent contact, restriction from playground at recess or at lunch"],
    ["reflection time", "Responses to Repeated Behavior Mistakes may include: 1. Referral to Principal 2. Recess or After school reflection time"],
    ["restrict for discipline", "A teacher may restrict, for disciplinary purposes, the time a student is allowed for recess providing physical needs are met."],
    ["lunch detention at recess", "Lunch Detention ● Usually served during the next lunch and recess period."],
    ["e.g. does not cut the sentence", "A Give Back includes: Taking 5 - 10 minutes of a student’s recess (e.g., to complete missed work)"],
  ];
  for (const [name, quote] of cases) {
    it(`${name} → clear`, () => expect(level(quote, conflict(quote))).toBe("clear"));
  }

  it("structured or supervised recess instead of free recess → possible, not clear", () => {
    const quote = "After receiving a 5th notice, students are to report to the supervised structured recess during their recesses for the week.";
    expect(level(quote, conflict(quote))).toBe("possible");
  });

  it("a law restatement with the safety exception stays out", () => {
    const quote = "staff may not deny recess as a disciplinary consequence unless participation poses an immediate threat to the physical safety of the student";
    expect(level(quote, conflict(quote, { verdict: "no_conflict", safetyExceptionOnly: true }))).toBe("none");
  });
});

describe("the reader question explains the edge cases", () => {
  it("tells the model about excluded-recess lists, structured recess and conditional restriction", () => {
    expect(card.question).toMatch(/not recess/);
    expect(card.question).toMatch(/structured or supervised/);
    expect(card.question).toMatch(/warning first/);
  });
});

describe("live runs resume without paying twice", () => {
  const passage = "Students who repeatedly disrupt class will sit out at recess.";
  const answer = JSON.stringify(conflict("Students who repeatedly disrupt class will sit out at recess."));
  const makeClient = (calls: { n: number }): MessageClient => ({
    messages: {
      countTokens: async () => ({ input_tokens: 100 }),
      create: async () => { calls.n += 1; return { content: [{ type: "text", text: answer }], usage: { input_tokens: 100, output_tokens: 50 }, stop_reason: "end_turn" }; },
    },
  });

  it("reuses a saved answer made with the same question, and asks again when the question changed", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "btb-resume-"));
    const recordingsDir = join(dataDir, "recordings");
    try {
      const calls = { n: 0 };
      const opts = { mode: "live" as const, dataDir, recordingsDir, budgetUsd: 1, client: makeClient(calls) };
      await readPassage(card, "k1", passage, opts);
      await readPassage(card, "k1", passage, opts);
      expect(calls.n).toBe(1);
      const saved = JSON.parse(await readFile(join(recordingsDir, "k1.json"), "utf8"));
      expect(saved.prompt).toBe(promptVersion(card));

      // An old recording (no prompt version, or another question) is read again live.
      await mkdir(recordingsDir, { recursive: true });
      await writeFile(join(recordingsDir, "k2.json"), JSON.stringify({ reading: conflict("old answer words here for test") }));
      await readPassage(card, "k2", passage, opts);
      expect(calls.n).toBe(2);
      await readPassage({ ...card, question: "A different question?" }, "k1", passage, opts);
      expect(calls.n).toBe(3);
      // Same key and question but different words: never reuse the old answer.
      await readPassage(card, "k3", passage, opts);
      await readPassage(card, "k3", "Students who hit others will sit out at recess for a week.", opts);
      expect(calls.n).toBe(5);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});

describe("weak quotes from the statewide run", () => {
  it("a cross-reference to another section is not a finding (Hope p.73)", () => {
    const quote = '10. Recess restriction as provided in the section below entitled "Recess Restriction"';
    expect(level(quote, conflict(quote))).toBe("none");
  });
  it("recess words cut off at the end of the quote do not count (Reeds Creek p.4)", () => {
    const quote = "For further offenses, the device may be held in the school office until the conclusion of the school year. Loss of recess or";
    expect(level(quote, conflict(quote))).toBe("none");
  });
  it("a real consequence list with loss of recess is still clear (Arroyo Verde p.33)", () => {
    const quote = "examples of potential consequences: ● Verbal Warning/Counseling by the teacher ● Reflection Time – within the classroom ● Loss of recess by the teacher ● Parent Contact";
    expect(level(quote, conflict(quote))).toBe("clear");
  });
});
