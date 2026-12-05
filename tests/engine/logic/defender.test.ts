import { afterAll, describe, expect, it } from "vitest";
import { mkdtemp, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decideLogic } from "@/engine/decide/logic";
import { defend, defenderPrompt, defenderProblem, gatherDefense, narrow } from "@/engine/logic/defender";
import { loadLogicRule } from "@/engine/logic/rule";
import { closeZ3 } from "@/engine/logic/z3check";
import { factsPrompt } from "@/engine/reader/facts";
import { passageVersion } from "@/engine/reader";

// Made-up handbook text (no real school's words).
const { rule } = loadLogicRule("ca-recess");
const passage = "Consequences for misbehavior may include loss of recess for one day.";
const pages = [
  { page: 3, text: `Discipline. ${passage} Parents will be told.` },
  { page: 9, text: "Recess. A student may be kept from recess only when the student is an immediate danger to others, unless a parent asks otherwise. ".repeat(2) },
  { page: 12, text: "Library hours are 8 to 3. Books are due in two weeks." },
];
const ctx = { schoolYear: 2026, schoolGrades: [0, 5] as [number, number] };
const facts = { rules: [{ facts: [
  { slot: "consequence" as const, value: "recess_lost", words: "loss of recess for one day" },
  { slot: "force" as const, value: "allowed", words: "may include" },
  { slot: "reason" as const, value: "misbehavior", words: "Consequences for misbehavior" },
] }] };

afterAll(async () => { await closeZ3(); });

describe("prompts never ask for a verdict", () => {
  it("the fact and defender prompts do not say conflict, violate or illegal", () => {
    for (const text of [factsPrompt(rule, passage), defenderPrompt(rule, passage, gatherDefense(rule, pages, { page: 3, passage }))]) {
      expect(text).not.toMatch(/conflict|violat|illegal|against the law/i);
    }
  });
});

describe("defender search (plain code)", () => {
  it("finds same-topic text with an excusing word on other pages, not the passage itself or unrelated pages", () => {
    const got = gatherDefense(rule, pages, { page: 3, passage });
    expect(got.map((g) => g.page)).toEqual([9]);
    expect(got[0].text).toMatch(/only when the student is an immediate danger/);
  });
});

describe("defender answers are checked by code", () => {
  it("adds a narrowing fact whose words are on the sent page and reruns the checker", async () => {
    const first = decideLogic(rule, facts, passage, ctx);
    expect(first.verdict).toBe("clear");
    const dir = await mkdtemp(join(tmpdir(), "defender-"));
    const gathered = gatherDefense(rule, pages, { page: 3, passage });
    const ruleWords = ["loss of recess for one day", "Consequences for misbehavior"].join(" … ");
    const { defenderPromptHash } = await import("@/engine/logic/defender");
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${encodeURIComponent("k1")}.json`), JSON.stringify({
      prompt: defenderPromptHash(rule), text: passageVersion(gathered.map((g) => g.text).join("\n") + ruleWords), costUsd: 0,
      answer: { facts: [
        { slot: "condition", value: "safety_threat_only", words: "only when the student is an immediate danger to others", page: 9 },
        { slot: "condition", value: "parent_consent", words: "with written permission from a parent", page: 9 },
      ] },
    }));
    const out = await defend(rule, first, pages, { page: 3, passage }, ctx, "k1", dir, { mode: "replay" });
    expect(out.added.map((f) => f.value)).toEqual(["safety_threat_only"]);
    expect(out.rejected.map((f) => f.why)).toEqual(["words are not in the parts sent for that page"]);
    expect(out.record.verdictBefore).toBe("clear");
    expect(out.record.verdictAfter).toBe("none");
  });

  it("records the search even when the AI is not asked", async () => {
    const first = decideLogic(rule, facts, passage, ctx);
    const out = await defend(rule, first, pages.slice(0, 1).concat(pages.slice(2)), { page: 3, passage }, ctx, "k2", await mkdtemp(join(tmpdir(), "defender-")), { mode: "replay" });
    expect(out.record.asked).toBe(false);
    expect(out.record.searchedPages).toEqual([3, 12]);
    expect(out.record.note).toMatch(/Nothing in the handbook matched/);
  });

  it("grades from elsewhere narrow the rule's grades", () => {
    const hr = decideLogic(rule, facts, passage, ctx).rules[0];
    expect(narrow(hr, { slot: "grades", value: "7-8", words: "w" }).grades).toEqual([7, 8]);
    expect(narrow({ ...hr, grades: [0, 8] }, { slot: "grades", value: "6-8", words: "w" }).grades).toEqual([6, 8]);
  });

  it("never widens grades or overrules the passage's own reason (codex review)", () => {
    const hr = decideLogic(rule, facts, passage, ctx).rules[0];
    const k5 = { ...hr, grades: [0, 5] as [number, number] };
    expect(defenderProblem(k5, { slot: "grades", value: "6-8", words: "w" })).toMatch(/do not overlap/);
    expect(narrow(k5, { slot: "grades", value: "6-8", words: "w" }).grades).toEqual([0, 5]);
    expect(defenderProblem(hr, { slot: "reason", value: "safety_threat", words: "w" })).toMatch(/already names/);
    const open = { ...hr, reasons: [] };
    expect(defenderProblem(open, { slot: "reason", value: "safety_threat", words: "w" })).toBeNull();
    const two = narrow(narrow(open, { slot: "reason", value: "safety_threat", words: "a" }), { slot: "reason", value: "misbehavior", words: "b" });
    expect([...two.reasons].sort()).toEqual(["misbehavior", "safety_threat"]);
  });
});
