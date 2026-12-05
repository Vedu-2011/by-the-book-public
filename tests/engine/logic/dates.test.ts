import { describe, expect, it } from "vitest";
import { dateProblems, dateSources, loadLogicRule } from "@/engine/logic/rule";

describe("date sources (a date the law text does not print points to exact words of a saved official file)", () => {
  it("every rule's date words are in their files", () => {
    for (const id of ["ca-recess", "ca-defiance", "il-recess", "mn-recess", "ok-recess"] as const) expect(() => loadLogicRule(id)).not.toThrow();
  });
  it("the defiance bands and the Illinois start each name a source", () => {
    const def = loadLogicRule("ca-defiance").rule;
    expect(def.forbids.filter((c) => c.action === "suspension" && c.id !== "k4").every((c) => c.datesFrom?.length)).toBe(true);
    expect(dateSources(loadLogicRule("il-recess").rule)[0].file).toBe("docs/law-audit/official/il-pa-102-0357.md");
  });
  it("refuses a made-up date quote", () => {
    const { rule } = loadLogicRule("il-recess");
    const bad = { ...rule, covered: { ...rule.covered, datesFrom: [{ file: "x.md", words: "The first school year it covers is 2019-20." }] } };
    expect(dateProblems(bad, () => "The first school year it covers is 2021-22.")).toHaveLength(1);
  });
});
