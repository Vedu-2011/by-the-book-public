import { describe, expect, it } from "vitest";
import { buildHistoryFix, type CheckedRow } from "@/pipeline/history-fix/build";
import type { HistoryTarget } from "@/pipeline/history/targets";

const target = (id: string, state: "CA" | "IL", findingIds: string[], kind: "finding" | "repealed-rule" = "finding"): HistoryTarget => ({
  id, file: `${id}.json`, kind, state, ruleId: "recess-punishment", docId: "d1", sourceUrl: "https://example.org/h.pdf", linkKey: id,
  page: 3, quote: "students may lose recess", lawStart: "2024-07-01", findingIds, cds: ["1"], otherLinks: [], topicTerms: ["recess"],
});
const present = { date: "2025-01-01", timestamp: "20250101120000", archiveUrl: "https://web.archive.org/web/20250101120000/https://example.org/h.pdf", picks: ["oldest" as const], mark: "present" as const, note: null };
const checked = (copies: CheckedRow["copies"], saved = copies.length): CheckedRow => ({ copies, copiesSaved: saved, linkUsed: "https://example.org/h.pdf", otherLink: false });

describe("buildHistoryFix", () => {
  it("counts findings by how many schools share the sentence, repealed-rule rows apart", () => {
    const targets = [target("a", "CA", ["f1", "f2", "f3"]), target("b", "CA", ["f4"]), target("c", "IL", ["f5"]), target("r", "CA", [], "repealed-rule")];
    const checks = { a: checked([present]), b: checked([], 0), c: checked([{ ...present, mark: "could not read" }]), r: checked([present]) };
    const { states, summary } = buildHistoryFix(targets, checks, "2026-11-29T08:48:12.089Z", ["MN"]);
    const ca = states.find((s) => s.state === "CA");
    expect(ca?.counts.findings).toEqual({ "still-there": 3, removed: 0, "added-after-law": 0, "cant-tell": 1 });
    expect(ca?.counts.rows).toEqual({ "still-there": 1, removed: 0, "added-after-law": 0, "cant-tell": 1 });
    expect(ca?.counts.repealedRuleRows["still-there"]).toBe(1);
    expect(ca?.byFinding.f2).toEqual({ rowId: "a", outcome: "still-there" });
    expect(summary.counts.cantTellFindingsBy).toEqual({ "no-saved-copy": 1, "none-readable": 1, "never-in-a-readable-copy": 0, "other-file": 0 });
    expect(summary.statesNotCovered).toEqual(["MN"]);
    expect(summary.generatedAt).toBe("2026-11-29T08:48:12.089Z");
  });

  it("never answers from the school's other file: can't tell, with the facts kept", () => {
    const other: CheckedRow = { ...checked([present]), otherLink: true, linkUsed: "https://example.org/old-year.pdf" };
    const { states } = buildHistoryFix([target("a", "CA", ["f1"])], { a: other }, "t", []);
    const row = states[0].rows[0];
    expect(row).toMatchObject({ outcome: "cant-tell", reason: "other-file", otherLink: true, firstSeen: "2025-01-01" });
    expect(states[0].counts.cantTellFindingsBy["other-file"]).toBe(1);
  });

  it("stops with a clear message when a row was never checked", () => {
    expect(() => buildHistoryFix([target("a", "CA", ["f1"])], {}, "t", [])).toThrow(/no checked copies yet/);
  });

  it("gives the same answer every time", () => {
    const targets = [target("b", "CA", ["f2"]), target("a", "CA", ["f1"])];
    const checks = { a: checked([present]), b: checked([present]) };
    expect(buildHistoryFix(targets, checks, "t", [])).toEqual(buildHistoryFix([...targets].reverse(), checks, "t", []));
  });
});
