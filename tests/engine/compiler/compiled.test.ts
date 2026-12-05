import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { coverageGaps, lawBody, wordCheck } from "@/engine/compiler/checks";
import { parseLaw } from "@/engine/compiler/compile";
import { status } from "@/engine/compiler/equiv";
import { mutationCheck, type TestCase } from "@/engine/compiler/gen";
import type { CompiledLaw } from "@/engine/compiler/schema";
import type { LogicRule } from "@/engine/logic/rule";

// The generated test cases (bench/compiler → tests/engine/compiler/cases) run as plain tests: each case's answer under
// its compiled rule, and every one-change mutant that changes an answer must fail at least one case.

const CASES = join(process.cwd(), "tests/engine/compiler/cases");
const files = readdirSync(CASES).filter((n) => n.endsWith(".json"));

describe("generated test cases on the compiled rules", () => {
  it("there is a case file for every compiled law", () => expect(files.length).toBeGreaterThanOrEqual(11));
  for (const name of files) {
    const { rule: ruleFile, cases } = JSON.parse(readFileSync(join(CASES, name), "utf8")) as { rule: string; cases: TestCase[] };
    const rule = (JSON.parse(readFileSync(join(process.cwd(), ruleFile), "utf8")) as { rule: LogicRule | null }).rule;
    it(`${name}: every case gives its expected answer, and every answer-changing mutant fails a case`, () => {
      if (!rule) return;
      for (const c of cases) expect(status(rule, c), c.sentence).toBe(c.expect);
      expect(mutationCheck(rule, cases).filter((m) => !m.sameMeaning && !m.caught)).toEqual([]);
    });
  }
});

describe("compiler checks by code", () => {
  const law = "# Title\nSource: x\nRead: y\n\n---\n\n(a) A pupil shall not be kept in at lunch for unfinished work, unless a parent agrees. (b) Lunch shall be 20 minutes. (c) Schools are encouraged to have gardens.";
  const compiled: CompiledLaw = {
    title: "t", lawCite: "c", topic: "lunch",
    covered: { grades: [0, 5], years: [2025, 2099], words: ["A pupil shall not be kept in at lunch"] },
    forbids: [{ id: "a", action: "lunch_recess_lost", behaviors: ["incomplete_work"], unless: [{ id: "p", when: [{ consent: true }], words: "unless a parent agrees" }], words: "A pupil shall not be kept in at lunch for unfinished work" }],
    meanings: [], notEncoded: [], newWords: [],
  };

  it("drops the file header and finds words only in the law's body", () => {
    expect(lawBody(law)).not.toMatch(/Source:/);
    expect(wordCheck(compiled, law)).toEqual([]);
    expect(wordCheck({ ...compiled, covered: { ...compiled.covered, words: ["Source: x"] } }, law).length).toBe(1);
  });

  it("lists duty sentences that no line points to (and not sentences with no duty)", () => {
    expect(coverageGaps(compiled, law)).toEqual(["(b) Lunch shall be 20 minutes."]);
    expect(coverageGaps({ ...compiled, notEncoded: [{ words: "Lunch shall be 20 minutes.", why: "minutes not checked" }] }, law)).toEqual([]);
  });

  it("reads JSON inside code fences and reports a bad answer instead of guessing", () => {
    expect(parseLaw("```json\n" + JSON.stringify(compiled) + "\n```").law?.forbids[0].id).toBe("a");
    expect(parseLaw("no json here").law).toBeNull();
    expect(parseLaw(JSON.stringify({ ...compiled, forbids: [{ ...compiled.forbids[0], action: "detention" }] })).error).toMatch(/action/);
  });

  it("a made-up changed law cannot pass with the remembered famous words", () => {
    const changed = readFileSync(join(process.cwd(), "engine/compiler/fixtures/edc-49056-changed.md"), "utf8");
    const remembered = { ...compiled, notEncoded: [{ words: "Recess shall be at least 30 minutes on regular instructional days", why: "minutes" }] };
    expect(wordCheck(remembered, changed).map((w) => w.where)).toContain("notEncoded[0]");
  });
});
