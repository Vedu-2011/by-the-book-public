// Design pass 5: re-check fields on findings (lastChecked, sourceMissing, fixed + fixedSeenOn), with made-up fixtures.
// None of the live findings is "fixed" or "sourceMissing" today, so these fixtures are the only proof they render.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FindingCard, recheckLines } from "@/components/finding-card";
import { FindingSchema, type Doc, type Finding } from "@/lib/schema";
import { loadRule } from "@/lib/ui/data";

const base = FindingSchema.parse({
  id: "99000010100001:a1b2c3d4e5f60718:recess-punishment:p9",
  cds: "99000010100001",
  docId: "a1b2c3d4e5f60718",
  ruleId: "recess-punishment",
  level: "clear",
  quote: "Third playground warning: the student will sit out the next recess.",
  page: 9,
  sourceUrl: "https://maple-hollow-elementary.example.org/files/handbook.pdf",
  schoolYear: "2025-26",
  checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true },
  humanChecked: false,
  firstSeen: "2026-11-20",
  lastSeen: "2026-11-20",
  status: "open",
});
const doc = { id: "a1b2c3d4e5f60718", fetchedAt: "2026-11-20T18:00:00.000Z", title: "Family Handbook" } as Doc;
const with_ = (extra: Partial<Finding>): Finding => ({ ...base, ...extra });
const render = (finding: Finding) =>
  renderToStaticMarkup(
    createElement(FindingCard, { finding, doc, rule: loadRule("recess-punishment"), schoolName: "Maple Hollow" }),
  );

describe("recheckLines", () => {
  it("says nothing when the re-check hasn't run", () => {
    expect(recheckLines(base, doc.fetchedAt)).toEqual([]);
  });

  it("shows the re-check day only when it differs from the first read", () => {
    expect(recheckLines(with_({ lastChecked: "2026-11-20T23:00:00.000Z" }), "2026-11-20T18:00:00.000Z")).toEqual([]);
    expect(recheckLines(with_({ lastChecked: "2026-12-03" }), doc.fetchedAt)).toEqual([
      "Checked again on Dec 3, 2026.",
    ]);
  });

  it("explains a missing link is not a fix", () => {
    const lines = recheckLines(with_({ sourceMissing: true }), doc.fetchedAt);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("not found");
    expect(lines[0]).toContain("doesn’t mean the rule changed");
  });

  it("gives the day a newer copy without the sentence was read", () => {
    expect(recheckLines(with_({ status: "fixed", fixedSeenOn: "2026-12-10" }), doc.fetchedAt)).toEqual([
      "Gone from the newer copy we read on Dec 10, 2026.",
    ]);
    // fixedSeenOn on an open finding is ignored (only "fixed" findings are fixes).
    expect(recheckLines(with_({ fixedSeenOn: "2026-12-10" }), doc.fetchedAt)).toEqual([]);
  });
});

describe("FindingCard with re-check fields", () => {
  it("renders a fixed finding crossed out, labelled 'The old rule', with the day it was gone", () => {
    const html = render(with_({ status: "fixed", fixedSeenOn: "2026-12-10", lastChecked: "2026-12-10" }));
    expect(html).toContain("The old rule");
    expect(html).toContain("line-through");
    expect(html).toContain("Gone from the newer copy we read on Dec 10, 2026.");
    expect(html).toContain("Checked again on Dec 10, 2026.");
    expect(html).not.toMatch(/illegal|violat|broke the law/i);
  });

  it("renders sourceMissing without calling it fixed", () => {
    const html = render(with_({ sourceMissing: true }));
    expect(html).toContain("not found");
    expect(html).not.toContain("The old rule");
    expect(html).toContain("marker");
  });
});

describe("/story helpers", () => {
  it("lists switched-on laws first, then drafts beside them, then the drafts folder, each once", async () => {
    const { storyLaws } = await import("@/lib/ui/story");
    const card = (id: string, status: string) =>
      ({ id, title: `T ${id}`, status, law: { cite: `C ${id}` } }) as unknown as import("@/lib/schema").RuleCard;
    const laws = storyLaws(
      [card("b", "draft"), card("a", "on")],
      [
        { id: "b", title: "dup", law: { cite: "x" } },
        { id: "c", title: "T c", law: { cite: "C c" } },
      ],
    );
    expect(laws.map((l) => [l.id, l.stage])).toEqual([
      ["a", "now"],
      ["b", "testing"],
      ["c", "next"],
    ]);
  });

  it("only names the laws that exist as cards today", async () => {
    const { storyLaws } = await import("@/lib/ui/story");
    const { loadDraftCards, loadRules } = await import("@/lib/ui/data");
    const laws = storyLaws(loadRules(), loadDraftCards());
    // /story tells California's numbers, so it names California's laws only (Illinois never, on or draft).
    // Same set of laws (the page lists recess first, so the order can differ from the card files').
    expect(laws.filter((l) => l.stage === "now").map((l) => l.id).sort()).toEqual(
      loadRules()
        .filter((r) => r.status === "on" && (r.jurisdiction ?? "CA") === "CA")
        .map((r) => r.id)
        .sort(),
    );
    expect(laws.find((law) => law.id === "il-recess")).toBeUndefined();
    expect(laws.every((law) => !law.cite.includes("ILCS"))).toBe(true);
  });

  it("takes every pipeline number from index.json", async () => {
    const { pipelineSteps, formatUsd } = await import("@/lib/ui/story");
    const { loadIndex } = await import("@/lib/ui/data");
    const index = loadIndex()!;
    const figures = pipelineSteps(index).map((s) => s.figure);
    expect(figures).toEqual([
      index.counts.schools.toLocaleString("en-US"),
      index.counts.handbooksRead.toLocaleString("en-US"),
      null,
      formatUsd(index.aiSpendUsd),
      null,
      index.counts.handbooksWithConflict.toLocaleString("en-US"),
    ]);
    expect(formatUsd(0.004)).toBe("less than $0.01");
    expect(formatUsd(0.8729)).toBe("$0.87");
  });
});
// Handbook titles moved to tests/ui/review-fixes.test.ts (rebuilt titles + file line, review item 3).
