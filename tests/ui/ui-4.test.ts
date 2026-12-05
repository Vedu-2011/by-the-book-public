// ui-4-claude-b.md: /check draws the logic events (docs/LOGIC.md "Live check events").
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { attachLogic, checkerState, oneCheckerReason, rerunCommand } from "@/lib/ui/check-logic";

const ev = (over: Record<string, unknown> = {}) =>
  ({
    type: "logic", source: "live", ruleId: "ca-recess", cardId: "recess-punishment", page: 4, quote: "B",
    todaysDecision: "clear", facts: [], notStated: [], cases: 4, conflictCases: 4, answer: "clear", decidingFacts: [],
    testCase: null,
    excuse: { asked: false, pagesSearched: 2, found: [], answerBefore: "clear", answerAfter: "clear", note: "" },
    checkers: { typescript: "clear", z3: "clear", note: "", ms: { typescript: 2, z3: 300 } },
    ...over,
  }) as never;

describe("logic events on /check", () => {
  it("goes under the finding with the same law, page and quote", () => {
    const findings = [
      { id: "a", ruleId: "recess-punishment", page: 4, quote: "A" },
      { id: "b", ruleId: "recess-punishment", page: 4, quote: "B" },
      { id: "c", ruleId: "defiance-suspension", page: 4, quote: "B" },
    ];
    const map = attachLogic(findings, [ev()]);
    expect([...map.keys()]).toEqual(["b"]);
    expect(attachLogic(findings, [ev({ quote: "other" })]).has("a")).toBe(true);
    expect(attachLogic(findings, [ev({ page: 9 })]).size).toBe(0);
  });

  it("never shows a checker that did not run", () => {
    expect(checkerState(ev())).toBe("both");
    expect(checkerState(ev({ checkers: { typescript: "clear", z3: null, note: "x", ms: null } }))).toBe("oneLive");
    expect(checkerState(ev({ source: "saved", checkers: { typescript: "clear", z3: null, note: "x", ms: null } }))).toBe("oneSaved");
    expect(checkerState(ev({ checkers: { typescript: "clear", z3: "none", note: "", ms: null } }))).toBe("differ");
  });

  it("reads the rerun command and the one-checker reason from the engine's notes", () => {
    expect(rerunCommand('Both ran. Rerun: npx tsx scripts/logic.ts verify "1:2:recess-punishment:p31".')).toBe(
      'npx tsx scripts/logic.ts verify "1:2:recess-punishment:p31"',
    );
    expect(rerunCommand("no command")).toBeNull();
    expect(oneCheckerReason("Only the TypeScript checker ran here (Z3 could not start on this server). Z3 …")).toBe(
      "Z3 could not start on this server",
    );
  });

  it("asks the server for the logic events, for a link and for a PDF", () => {
    const src = readFileSync("components/check-form.tsx", "utf8");
    expect(src).toContain("logic: true");
    expect(src).toContain('form.append("logic", "true")');
  });
});

describe("the headline counts only double-confirmed findings (step 4)", () => {
  it("is read from the build's own per-finding note, not from matching totals", async () => {
    const { headlineDoubleConfirmed } = await import("@/lib/ui/self-checks");
    const note = "Two separate readers did not both agree this conflicts with the law. Treat it as a maybe.";
    expect(headlineDoubleConfirmed([{ note: null }, { note: "other" }], note)).toBe(false);
    expect(headlineDoubleConfirmed([{ note: null }, { note }], note)).toBe(true);
    expect(headlineDoubleConfirmed([{ note: "" }], "")).toBe(false);
  });

  it("today's data has the rule, and the English note is the one the build writes", async () => {
    const { headlineDoubleConfirmed } = await import("@/lib/ui/self-checks");
    const { translator } = await import("@/lib/ui/i18n");
    const { loadAllResults } = await import("@/lib/ui/data");
    const { loadIlResults } = await import("@/lib/ui/state-data");
    const all = [...loadAllResults(), ...loadIlResults()].flatMap((r) => r.findings);
    expect(headlineDoubleConfirmed(all, translator("en").t("findingNote.twoReaders"))).toBe(true);
  });
});
