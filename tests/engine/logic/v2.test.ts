import { describe, expect, it } from "vitest";
import { loadLogicRule } from "@/engine/logic/rule";
import { needWords, sectionAt, v2DefenderProblem } from "@/engine/logic/v2";
import type { HandbookRule } from "@/engine/logic/facts";

// Made-up handbook text (no real school's words).
const { rule, lawText } = loadLogicRule("mn-recess");
const ctx = { schoolYear: 2026, schoolGrades: [0, 5] as [number, number] };
const hr = (consequenceWords: string): HandbookRule => ({
  consequences: ["recess_changed"], forces: ["allowed"], reasons: ["misbehavior"], conditions: [], grades: null,
  words: { consequence: [consequenceWords] },
});

describe("version 2, answer 1: possible needs the handbook's own words for the consequence", () => {
  it("a possible whose words never name recess becomes none (not enough words to say)", () => {
    const out = needWords(rule, [hr("students may be given a different activity")], ctx);
    expect(out.notEnoughWords).toEqual([0]);
    expect(out.rules[0].consequences).toEqual([]);
  });
  it("a possible whose words name recess stays", () => {
    expect(needWords(rule, [hr("may have a structured recess")], ctx).notEnoughWords).toEqual([]);
  });
});

describe("version 2, answer 3 and the trap: which defender facts count", () => {
  const pages = [
    { page: 4, text: "Playground Rules\nStudents who break a rule may have a structured recess.\nRecess helpers watch closely." },
    { page: 9, text: "Bus Rules\nOnly a parent may sign the bus form when a parent agrees in writing to the change." },
    { page: 12, text: "State Law\nA school district or charter school must not use recess detention unless a student causes or is likely to cause serious physical harm to other students or staff." },
  ];
  const v2 = { lawText, pages, finding: { page: 4, passage: "Students who break a rule may have a structured recess." } };
  const rule4 = hr("may have a structured recess");
  it("finds the heading a line sits under", () => {
    expect(sectionAt(pages, 4, 40)).toBe("playground rules");
    expect(sectionAt(pages, 9, 30)).toBe("bus rules");
  });
  it("rejects a fact from another section whose sentence does not name recess", () => {
    expect(v2DefenderProblem(rule4, { slot: "condition", value: "parent_consent", words: "when a parent agrees in writing", page: 9 }, v2)).toMatch(/same section/);
  });
  it("keeps a fact from the same section", () => {
    expect(v2DefenderProblem(rule4, { slot: "condition", value: "other", words: "helpers watch closely", page: 4 }, v2)).toBeNull();
  });
  it("rejects the law's own words quoted in the handbook", () => {
    expect(v2DefenderProblem(rule4, { slot: "condition", value: "serious_harm_only", words: "a student causes or is likely to cause serious physical harm to other students or staff", page: 12 }, v2)).toMatch(/law's own words/);
  });
});
