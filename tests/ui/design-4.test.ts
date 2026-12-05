// Design pass 4: /check — examples from the data, the step list with real counts, notes, errors and the copied summary.
// No network and no paid calls: the engine is a stub.
import { describe, expect, it } from "vitest";
import type { Finding, RuleCard } from "@/lib/schema";
import { engineError, resultNotes, runCheck, type CheckEvent } from "@/lib/ui/check";
import { checkedLaws, nextProgress, pickExamples, progressSteps, resultTitle, shareText } from "@/lib/ui/check-view";
import { loadAllResults, loadRule, loadRules, loadSchool } from "@/lib/ui/data";

const BANNED = /illegal|violat|broke the law|breaks the law/i;

describe("pickExamples (real handbooks from the published data)", () => {
  const results = loadAllResults();
  const examples = pickExamples(results, loadSchool);

  it("gives one clear, one clean and one maybe, each a different public PDF link", () => {
    expect(examples.map((e) => e.kind)).toEqual(["clear", "clean", "maybe"]);
    expect(new Set(examples.map((e) => e.url)).size).toBe(3);
    for (const e of examples) expect(e.url).toMatch(/^https?:\/\//);
  });

  it("matches what we published for each school", () => {
    const byUrl = (url: string) =>
      results.filter((r) => r.findings.some((f) => f.sourceUrl === url) || r.docs.some((d) => d.url === url));
    const [clear, clean, maybe] = examples;
    expect(byUrl(clear.url).some((r) => r.findings.some((f) => f.level === "clear" && f.status === "open"))).toBe(true);
    expect(byUrl(clean.url).some((r) => r.state === "none_found")).toBe(true);
    const maybeResults = byUrl(maybe.url);
    expect(maybeResults.some((r) => r.findings.some((f) => f.level === "possible" && f.status === "open"))).toBe(true);
    const clearOnMaybeLink = maybeResults.some((r) =>
      r.findings.some((f) => f.level === "clear" && f.status === "open" && f.sourceUrl === maybe.url),
    );
    expect(clearOnMaybeLink).toBe(false);
  });

  it("leaves a kind out instead of inventing one", () => {
    expect(pickExamples([], loadSchool)).toEqual([]);
  });
});

describe("checkedLaws", () => {
  it("lists only cards that are switched on", () => {
    const laws = checkedLaws(loadRules());
    expect(laws.map((l) => l.id)).toContain("recess-punishment");
    expect(laws.every((l) => loadRule(l.id)?.status === "on")).toBe(true);
  });
});

describe("the step list", () => {
  it("shows real counts while it runs and keeps them after", () => {
    let p = nextProgress(null, { stage: "fetching" });
    p = nextProgress(p, { stage: "reading", done: 31, total: 85 });
    expect(progressSteps(p).map((s) => [s.state, s.label])).toEqual([
      ["done", "Getting the file"],
      ["now", "Reading page 31 of 85"],
      ["later", "Finding passages that could matter"],
      ["later", "Checking each passage"],
    ]);
    p = nextProgress(p, { stage: "shortlisting" });
    p = nextProgress(p, { stage: "checking", done: 2, total: 7 });
    expect(progressSteps(p).map((s) => s.label)).toEqual([
      "Getting the file",
      "Read 85 pages",
      "Found 7 passages to look at closely",
      "Checking passage 2 of 7",
    ]);
    p = nextProgress(p, { stage: "done" });
    expect(progressSteps(p).every((s) => s.state === "done")).toBe(true);
    expect(progressSteps(p).at(-1)!.label).toBe("Checked 7 passages");
  });

  it("says so when no passage needed a closer look", () => {
    let p = nextProgress(null, { stage: "reading", done: 1, total: 1 });
    p = nextProgress(p, { stage: "checking", done: 0, total: 0 });
    p = nextProgress(p, { stage: "done" });
    expect(progressSteps(p).map((s) => s.label)).toEqual([
      "Getting the file",
      "Read 1 page",
      "No passage needed a closer look",
      "Checking each passage",
    ]);
  });
});

describe("engine notes and errors", () => {
  it("spots scanned files and the page cap", () => {
    expect(resultNotes(["This file did not contain readable text. Scanned pages are not checked yet."])).toEqual({
      scanned: true,
      pageLimit: null,
    });
    expect(resultNotes(["Only the first 80 pages were read."])).toEqual({ scanned: false, pageLimit: 80 });
    expect(resultNotes(undefined)).toEqual({ scanned: false, pageLimit: null });
  });

  it("turns the engine's sentences into honest error codes", () => {
    const code = (m: string) => engineError(new Error(m));
    expect(code("This page requires a login and can't be checked.")).toBe("private");
    expect(code("This handbook address could not be reached.")).toBe("private");
    expect(code("The handbook site did not provide a readable file.")).toBe("private");
    expect(code("This page did not contain readable handbook text.")).toBe("not_handbook");
    expect(code("This file type can't be checked. Use a PDF, handbook webpage, or DOCX file.")).toBe("not_handbook");
    expect(code("This file is larger than 15 MB.")).toBe("too_big");
    expect(code("The handbook site took too long to respond.")).toBe("slow");
    expect(code("The check reached its time limit.")).toBe("slow");
    expect(code("The handbook check is not available right now.")).toBe("unavailable");
    expect(code("something else")).toBe("failed");
  });

  it("sends the page only the safe facts from the engine's notes", async () => {
    const events: CheckEvent[] = [];
    await runCheck(
      { url: "https://example.org/h.pdf" },
      async () => ({
        findings: [],
        pagesRead: 80,
        costUsd: 0,
        notes: ["Only the first 80 pages were read.", "internal detail"],
      }),
      () => null,
      (e) => events.push(e),
    );
    expect(events).toEqual([{ type: "result", findings: [], pagesRead: 80, rules: {}, scanned: false, pageLimit: 80 }]);
    expect(JSON.stringify(events)).not.toContain("internal detail");
  });
});

describe("result heading and the copied summary", () => {
  const rule = loadRule("recess-punishment") as RuleCard;
  const finding = (level: Finding["level"], id: string) =>
    ({
      id,
      cds: "",
      docId: "d",
      ruleId: rule.id,
      quote: "Students who misbehave may lose recess.",
      page: 31,
      level,
      status: "open",
      sourceUrl: "https://example.org/h.pdf",
    }) as unknown as Finding;

  it("leads with clear matches; possible ones are only maybes", () => {
    expect(resultTitle([])).toBeNull();
    expect(resultTitle([finding("possible", "a")])).toEqual({
      title: "1 passage might conflict with California law",
      more: null,
    });
    expect(resultTitle([finding("clear", "a"), finding("possible", "b")])).toEqual({
      title: "1 passage appears to conflict with California law",
      more: "Plus 1 possible match, which is only a maybe.",
    });
  });

  it("copies quote, page, law, link, 'appears to conflict' and 'not legal advice'", () => {
    const text = shareText({
      link: "https://example.org/h.pdf",
      findings: [finding("clear", "a")],
      rules: { [rule.id]: rule },
      laws: checkedLaws(loadRules()),
      pagesRead: 85,
      checkedOn: "Nov 26, 2026",
      siteUrl: "https://example.org/check",
    });
    expect(text).toContain("“Students who misbehave may lose recess.”");
    expect(text).toContain("Page 31");
    expect(text).toContain(`This handbook text appears to conflict with ${rule.law.cite}: ${rule.law.url}`);
    expect(text).toContain("Handbook: https://example.org/h.pdf");
    expect(text).toContain("This is not legal advice.");
    expect(text).not.toMatch(BANNED);
  });

  it("names the laws checked when nothing was found", () => {
    const text = shareText({
      link: null,
      findings: [],
      rules: {},
      laws: checkedLaws(loadRules()),
      pagesRead: 12,
      checkedOn: "Nov 26, 2026",
      siteUrl: "https://example.org/check",
    });
    expect(text).toContain(
      "Nothing found that appears to conflict with the laws checked (California Education Code § 49056)",
    );
    expect(text).not.toContain("Handbook:");
    expect(text).not.toMatch(BANNED);
  });
});
