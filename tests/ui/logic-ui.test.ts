// logic-ui-claude-b.md: "How this was checked" (public-data/live/logic), the same words elsewhere (reuse.json), the
// home-page share, and /method's "Two ways to decide". Every number comes from the data files.
import { describe, expect, it } from "vitest";
import { loadAllResults, loadLogicChecks, loadReuse } from "@/lib/ui/data";
import { loadIlResults } from "@/lib/ui/state-data";
import { findingsWithPanel, howChecked, pageRanges } from "@/lib/ui/logic";
import { familiesWithPages, familyForFinding, markedWords, maskContacts, shareInWords } from "@/lib/ui/reuse";

const CAPRI = "43693936046536:3a281f5099871b09:recess-punishment:p31";
const findings = [...loadAllResults(), ...loadIlResults()].flatMap((r) => r.findings);
const checks = loadLogicChecks();
const reuse = loadReuse();

describe("How this was checked", () => {
  it("Capri p.31 gets the panel: test case, law words, every page searched", () => {
    const capri = findings.find((f) => f.id === CAPRI)!;
    const panel = howChecked(checks, capri)!;
    expect(panel).not.toBeNull();
    expect(panel.whatHappened).toMatch(/grade 3/);
    expect(panel.lawWords.join(" ")).toContain("A public elementary school pupil shall not be denied recess");
    expect(pageRanges(panel.pagesSearched)).toBe("1–85");
    expect(panel.wordsFound).toEqual([]);
    expect(panel.handbookWords).toBe(capri.quote); // the full sentence, not the trimmed fact words
  });

  it("no panel unless today's decision, the logic check and the second checker all say clear", () => {
    for (const f of findings) {
      const panel = howChecked(checks, f);
      if (!panel) continue;
      expect(f.level).toBe("clear");
      const check = checks.find((c) => c.findingIds.includes(f.id) || c.findingId === f.id)!;
      expect([check.verdict, check.todaysDecision, check.solverAgrees]).toEqual(["clear", "clear", true]);
    }
    const n = findingsWithPanel(checks, findings);
    expect(n).toBeGreaterThan(0);
    console.info(`findings with the panel: ${n} of ${findings.filter((f) => f.level === "clear").length} clear`);
  });

  it("writes page runs plainly", () => {
    expect(pageRanges([3, 1, 2, 9, 5, 6])).toBe("1–3, 5–6, 9");
  });
});

describe("The same words elsewhere", () => {
  it("a finding's family is its longest matched sentence, in two or more handbooks", () => {
    const capri = findings.find((f) => f.id === CAPRI)!;
    const hit = familyForFinding(reuse, capri);
    if (hit) {
      expect(hit.family.handbookCount).toBeGreaterThanOrEqual(2);
      expect(hit.member.words).toBeGreaterThanOrEqual(5);
    }
  });

  it("only families with a published finding get a page", () => {
    const ids = new Set(findings.map((f) => f.id));
    const pages = familiesWithPages(reuse, ids);
    expect(pages.length).toBeGreaterThan(0);
    for (const f of pages) expect(f.handbookCount).toBeGreaterThanOrEqual(2);
    console.info(`family pages: ${pages.length} of ${reuse!.sentenceFamilies.length} families`);
  });

  it("masks e-mail addresses and phone numbers", () => {
    expect(maskContacts("Call (408) 555-1234 or 408.555.1234, or write office@school.example.")).toBe(
      "Call [phone] or [phone], or write [e-mail].",
    );
  });

  it("marks the words that differ from the common wording", () => {
    const segs = markedWords({
      text: "Consequences may include, but are not limited to:",
      differencesFromWording: [{ commonWords: "these", memberWords: "consequences may" }],
    });
    expect(segs).toEqual([
      { text: "Consequences may", changed: true },
      { text: " include, but are not limited to:", changed: false },
    ]);
  });

  it("the home share is read from the totals, as 'about 1 in N'", () => {
    const share = shareInWords(reuse!.totals)!;
    expect(share.n).toBe(reuse!.totals.clearFindingsInMultiDistrictFamilies);
    expect(share.of).toBe(reuse!.totals.clearFindings);
    expect(share.oneIn).toBe(Math.round(share.of / share.n));
  });
});

describe("/method: Two ways to decide", () => {
  it("reads both columns of the hidden-passage table from the generated report", async () => {
    const { loadLogicDocs } = await import("@/lib/ui/data");
    const { twoWaysTable, whereWorse } = await import("@/lib/ui/logic");
    const docs = loadLogicDocs();
    const rows = twoWaysTable(docs.report);
    expect(rows.length).toBeGreaterThanOrEqual(10);
    const il = rows.find((r) => r.set === "il" && r.key === "claude")!;
    expect(il.today).toMatch(/^\d+\/\d+ \(\d+–\d+%\) · /);
    expect(il.logic).toMatch(/· \d+\/\d+$/);
    const worse = whereWorse(docs.doc);
    expect(worse.length).toBeGreaterThanOrEqual(3);
    expect(worse[0]).toMatch(/^Many more false "possible" calls/);
    expect(worse.join(" ")).not.toMatch(/\*\*/);
  });
});

describe("/method: both-must-agree counts only when current", () => {
  it("hides counts built before the findings they compare against", async () => {
    const { consensusIsCurrent } = await import("@/lib/ui/logic");
    expect(consensusIsCurrent("2026-11-29T08:16:00Z", ["2026-11-29T08:50:27Z"])).toBe(false);
    expect(consensusIsCurrent("2026-11-29T09:00:00Z", ["2026-11-29T08:50:27Z", "2026-11-29T08:50:57Z"])).toBe(true);
    expect(consensusIsCurrent("2026-11-29T09:00:00Z", [undefined])).toBe(true);
    expect(consensusIsCurrent("not a date", [])).toBe(false);
  });
});

describe("ui-3 truth fixes: stale derived files show nothing", () => {
  it("a check file built on older law words gets no panel", async () => {
    const { withCurrentLaw } = await import("@/lib/ui/logic");
    const capri = checks.find((c) => c.findingIds.includes(CAPRI) || c.findingId === CAPRI)!;
    expect(withCurrentLaw([capri], new Map([[capri.cardId, capri.lawHash]]))).toHaveLength(1);
    expect(withCurrentLaw([capri], new Map([[capri.cardId, "0".repeat(64)]]))).toHaveLength(0);
    expect(withCurrentLaw([capri], new Map())).toHaveLength(0);
  });

  it("every check the site loads matches today's law file", async () => {
    const { logicLawHashes } = await import("@/lib/ui/data");
    const today = logicLawHashes();
    for (const c of checks) expect(c.lawHash).toBe(today.get(c.cardId));
    console.info(`check files on today's law: ${checks.length}; panel on ${findingsWithPanel(checks, findings)} findings`);
  });

  it("the home share line needs reuse.json built on today's findings, in the site's unit", async () => {
    const { reuseIsCurrent } = await import("@/lib/ui/reuse");
    const file = { generatedAt: "2026-11-29T09:00:00Z", totals: { clearFindings: 642 } };
    expect(reuseIsCurrent(file, ["2026-11-29T08:50:27Z"], 481)).toBe(false); // newer date, older findings
    expect(reuseIsCurrent({ ...file, totals: { clearFindings: 481 } }, ["2026-11-29T08:50:27Z"], 481)).toBe(true);
    expect(reuseIsCurrent({ ...file, totals: { clearFindings: 481 } }, ["2026-11-29T09:10:00Z"], 481)).toBe(false);
  });
});

describe("ui-3: the rules table counts handbooks like the headline", () => {
  it("Illinois (one law) equals the Illinois headline; California per law never exceeds the California headline", async () => {
    const { lawCounts } = await import("@/lib/ui/laws");
    const { loadRules } = await import("@/lib/ui/data");
    const { stateSummaries } = await import("@/lib/ui/state-data");
    const states = stateSummaries();
    const il = lawCounts(loadIlResults(), loadRules(), "IL");
    const ca = lawCounts(loadAllResults(), loadRules(), "CA");
    expect(il[0].handbooks).toBe(states.find((s) => s.code === "IL")!.counts!.handbooksWithConflict);
    for (const row of ca) expect(row.handbooks).toBeLessThanOrEqual(states.find((s) => s.code === "CA")!.counts!.handbooksWithConflict);
    console.info(`rules table: ${[...ca, ...il].map((r) => `${r.rule.id} ${r.handbooks}`).join(" · ")}`);
  });
});
