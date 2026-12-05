import { describe, expect, it } from "vitest";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { atScale, clearQuoteCounts, fillTemplate, hasWord, parseHandbookAnswer, parsePlainAnswer, plainLevel, quoteInText, recordingName, seededPick, sharesRun } from "@/engine/bench/baseline";
import { Budget } from "@/scripts/baseline-ai";
import { byTheBookQuotes, checkHandbookRun, handbookRow, handbookText, keyLabel, searchCounts } from "@/scripts/baseline";
import { BaselineSchema } from "@/lib/schema";

describe("parsePlainAnswer", () => {
  it("reads the answer and the quote lines", () => {
    expect(parsePlainAnswer('ANSWER: yes\nQUOTE: "Students may lose recess."')).toEqual({ verdict: "yes", quote: '"Students may lose recess."' });
  });
  it("reads can't tell in its common spellings", () => {
    expect(parsePlainAnswer("ANSWER: can't tell\nQUOTE: none").verdict).toBe("cant_tell");
    expect(parsePlainAnswer("**ANSWER:** Can’t tell\nQUOTE: none").verdict).toBe("cant_tell");
    expect(parsePlainAnswer("ANSWER: cannot tell").verdict).toBe("cant_tell");
  });
  it("treats 'none' as no quote, and no answer line as unparsed unless the reply starts with the word", () => {
    expect(parsePlainAnswer("ANSWER: no\nQUOTE: none")).toEqual({ verdict: "no", quote: "" });
    expect(parsePlainAnswer("No. The passage is about lunch.").verdict).toBe("no");
    expect(parsePlainAnswer("The passage says students may...").verdict).toBe("unparsed");
  });
  it("maps yes → clear, no → none, everything else → possible", () => {
    expect(plainLevel("yes")).toBe("clear");
    expect(plainLevel("no")).toBe("none");
    expect(plainLevel("cant_tell")).toBe("possible");
    expect(plainLevel("unparsed")).toBe("possible");
  });
});

describe("quoteInText", () => {
  const passage = "Discipline may include  loss of recess.\nParents will be called.";
  it("accepts a word-for-word quote with different case, spacing, outer quote marks and curly marks", () => {
    expect(quoteInText('"discipline may include loss of recess."', passage)).toBe(true);
    expect(quoteInText("student’s recess", "the student's recess")).toBe(true);
  });
  it("rejects a changed word, an ellipsis joint and an empty quote", () => {
    expect(quoteInText("Discipline can include loss of recess.", passage)).toBe(false);
    expect(quoteInText("Discipline ... parents will be called.", passage)).toBe(false);
    expect(quoteInText("", passage)).toBe(false);
  });
});

describe("parseHandbookAnswer", () => {
  it("reads PAGE | QUOTE lines and ignores NONE", () => {
    expect(parseHandbookAnswer("PAGE: 12 | QUOTE: \"Loss of recess\"\n- PAGE: 3 | QUOTE: Students sit out recess.")).toEqual([
      { page: 12, quote: "Loss of recess" }, { page: 3, quote: "Students sit out recess." },
    ]);
    expect(parseHandbookAnswer("NONE")).toEqual([]);
  });
  it("keeps a quote without a page number as page null", () => {
    expect(parseHandbookAnswer("QUOTE: loss of recess")).toEqual([{ page: null, quote: "loss of recess" }]);
  });
});

describe("sharesRun / seededPick / hasWord / fillTemplate", () => {
  it("finds a 6-word run in common", () => {
    expect(sharesRun("may include restriction from participation in school activities", "Discipline, which may include restriction from participation in school activities, including recess")).toBe(true);
    expect(sharesRun("students lose recess today", "Discipline may include detention")).toBe(false);
  });
  it("draws the same items for the same seed, different for another", () => {
    const ids = Array.from({ length: 50 }, (_, i) => `doc${i}`);
    expect(seededPick(ids, (x) => x, "s1", 10)).toEqual(seededPick([...ids].reverse(), (x) => x, "s1", 10));
    expect(seededPick(ids, (x) => x, "s1", 10)).not.toEqual(seededPick(ids, (x) => x, "s2", 10));
  });
  it("matches the whole word only", () => {
    expect(hasWord("Loss of Recess.", "recess")).toBe(true);
    expect(hasWord("lunch/recess", "recess")).toBe(true);
    expect(hasWord("recessed lights", "recess")).toBe(false);
  });
  it("fills every slot and refuses a missing one; passage braces are left alone", () => {
    expect(fillTemplate("A {x} B", { x: "{y}" })).toBe("A {y} B");
    expect(() => fillTemplate("A {x}", {})).toThrow(/x/);
  });
});

describe("Budget", () => {
  it("refuses a call that could pass the cap and counts what was really spent", () => {
    const b = new Budget(2.9, 3);
    expect(b.reserve(0.05)).toBe(true);
    expect(b.reserve(0.06)).toBe(false);
    b.settle(0.05, 0.01);
    expect(b.total).toBeCloseTo(2.91);
    expect(b.reserve(0.08)).toBe(true);
  });
});

describe("handbookText", () => {
  it("cuts whole pages from the end and records the cut", () => {
    const pages = [1, 2, 3].map((page) => ({ page, text: "x".repeat(100) }));
    const cut = handbookText(pages, 250);
    expect(cut.pagesSent).toBe(2);
    expect(cut.pagesTotal).toBe(3);
    expect(cut.text).toContain("=== Page 2 ===");
    expect(cut.text).not.toContain("=== Page 3 ===");
  });
});

describe("searchCounts", () => {
  it("counts handbooks and pages with the word, and the clear ones among them", () => {
    const read = { state: "CA", textDir: "", docs: new Map(), findings: [
      { docId: "a", ruleId: "r", level: "clear", quote: "q", page: 2, cds: "1" },
      { docId: "b", ruleId: "r", level: "possible", quote: "q", page: 1, cds: "2" },
      { docId: "c", ruleId: "r", level: "clear", quote: "q", page: 1, cds: "3" },
    ] };
    const pages = new Map([
      ["a", [{ page: 1, text: "recess" }, { page: 2, text: "loss of recess" }]],
      ["b", [{ page: 1, text: "Recess time" }]],
      ["c", [{ page: 1, text: "play time" }]],
      ["d", [{ page: 1, text: "nothing" }]],
    ]);
    expect(searchCounts(read, pages, "r", "recess")).toEqual({
      handbooksRead: 4, handbooksWithWord: 2, handbooksClear: 1, pagesWithWord: 3, pagesClear: 1, clearHandbooks: 2, clearWithoutWord: 1,
    });
  });
});

describe("BaselineSchema", () => {
  const ok = {
    generatedAt: "2026-11-28T00:00:00.000Z", model: "m",
    search: [{ ruleId: "r", state: "CA", word: "recess", handbooksWithWord: 1, handbooksClear: 0, pagesWithWord: 1, pagesClear: 0 }],
    passages: [{ set: "s", ruleId: "r", n: 1, system: "plain-ai", keyName: "k", keyLabel: "Codex's key", clearCalls: 0, clearRight: 0, clearOrPossibleCalls: 1, clearOrPossibleRight: 0, decided: 1, keyConflicts: 0, quotesNotInText: null }],
    handbooks: { n: 1, seed: "s", rows: [{ system: "by-the-book", foundKnown: 0, ofKnown: 0, quoteOnPage: 0, quotesGiven: 0, flagsOnClean: 0, ofClean: 0, usd: 0, seconds: 0 }] },
    scale: [{ system: "plain-ai-with-law", usdPerHandbook: 0.01, laws: "one", basis: "measured" }],
  };
  it("accepts the shape and rejects extra fields or a wrong system", () => {
    expect(BaselineSchema.parse(ok)).toEqual(ok);
    expect(() => BaselineSchema.parse({ ...ok, extra: 1 })).toThrow();
    expect(() => BaselineSchema.parse({ ...ok, passages: [{ ...ok.passages[0], system: "gpt" }] })).toThrow();
  });
  it("needs a plain key name, the review pile, and a scale row with no stored total", () => {
    const noLabel = Object.fromEntries(Object.entries(ok.passages[0]).filter(([k]) => k !== "keyLabel"));
    expect(() => BaselineSchema.parse({ ...ok, passages: [noLabel] })).toThrow();
    expect(() => BaselineSchema.parse({ ...ok, scale: [{ ...ok.scale[0], totalUsd: 18 }] })).toThrow();
    expect(() => BaselineSchema.parse({ ...ok, scale: [{ ...ok.scale[0], laws: "some" }] })).toThrow();
  });
});

describe("round 2 helpers", () => {
  it("names every answer key in plain words and refuses an unnamed one", () => {
    expect(keyLabel("ca-recess-hidden-100", "planner")).toMatch(/not fully blind/);
    expect(keyLabel("il", "codex")).toBe("Codex's blind key");
    expect(keyLabel("defiance2", "claude")).toBe("Claude's key");
    expect(() => keyLabel("il", "person")).toThrow(/No plain name/);
  });
  it("builds the engine's recording file name", () => {
    expect(recordingName("0a0c4158d52cc930", 18, "pupil-fees", "36e6e0ab49f72da0")).toBe("0a0c4158d52cc930%3A18%3Apupil-fees%3A36e6e0ab49f72da0.json");
  });
  it("counts clear calls whose quote is not word-for-word, apart from clear calls with no quote", () => {
    expect(clearQuoteCounts([
      { level: "clear", quote: "Loss of recess", text: "Discipline: loss of  recess." },
      { level: "clear", quote: "Students lose lunch", text: "Discipline: loss of recess." },
      { level: "clear", quote: null, text: "x" },
      { level: "possible", quote: "made up", text: "x" },
    ])).toEqual({ clear: 3, notInText: 1, withoutQuote: 1 });
  });
  it("multiplies cost per handbook by a whole count only", () => {
    expect(atScale(0.002, 1000)).toBeCloseTo(2);
    expect(() => atScale(0.002, 10.5)).toThrow();
    expect(() => atScale(-1, 10)).toThrow();
  });
  it("reads By the Book's real quotes from its saved recordings (and fails loudly if one is missing)", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "btb-quotes-"));
    await mkdir(join(dataDir, "recordings"));
    const save = (docId: string, page: number, id: string, quote: string) =>
      writeFile(join(dataDir, "recordings", recordingName(docId, page, "r", id)), JSON.stringify({ reading: { verdict: "conflict", quote } }));
    await save("d1", 3, "p1", "may lose recess");
    await save("d1", 4, "p2", "will lose all recess forever");
    const set = {
      dataDir, ruleId: "r",
      scored: [
        { passageId: "p1", docId: "d1", page: 3, text: "Students may lose recess." },
        { passageId: "p2", docId: "d1", page: 4, text: "Students may lose recess." },
        { passageId: "p3", docId: "d1", page: 5, text: "Lunch is at noon." },
      ],
      byTheBook: new Map([["p1", "clear"], ["p2", "clear"], ["p3", "none"]] as const),
    };
    expect(await byTheBookQuotes(set)).toEqual({ clear: 2, notInText: 1, withoutQuote: 0, notInTextIds: ["p2"] });
    await expect(byTheBookQuotes({ ...set, byTheBook: new Map([["p1", "clear"], ["p2", "clear"], ["p3", "clear"]] as const) })).rejects.toThrow(/missing/);
  });
  const doc = (group: "known" | "clean", docId: string, flags: Array<{ onPage: boolean; matchesKnown: boolean }>, extra = {}) =>
    ({ docId, group, stopReason: "end_turn", usd: 0.02, seconds: 5, flags, ...extra });
  const picked = { known: [{ docId: "k1", title: "", url: "" }], clean: [{ docId: "c1", title: "", url: "" }] };
  it("scores a whole-handbook run the same way for both plain prompts", () => {
    expect(handbookRow("plain-ai-with-law", [doc("known", "k1", [{ onPage: true, matchesKnown: true }, { onPage: false, matchesKnown: false }]), doc("clean", "c1", [])]))
      .toEqual({ system: "plain-ai-with-law", foundKnown: 1, ofKnown: 1, quoteOnPage: 1, quotesGiven: 2, flagsOnClean: 0, ofClean: 1, usd: 0.02, seconds: 5 });
  });
  it("refuses a partial, stopped or cut-off whole-handbook run", () => {
    const full = { seed: "s", stopped: null, docs: [doc("known", "k1", []), doc("clean", "c1", [])] };
    expect(() => checkHandbookRun(full, picked, "t")).not.toThrow();
    expect(() => checkHandbookRun({ ...full, docs: full.docs.slice(0, 1) }, picked, "t")).toThrow(/incomplete/);
    expect(() => checkHandbookRun({ ...full, stopped: "cap" }, picked, "t")).toThrow(/incomplete/);
    expect(() => checkHandbookRun({ ...full, docs: [doc("known", "k1", [], { stopReason: "max_tokens" }), doc("clean", "c1", [])] }, picked, "t")).toThrow(/cut off/);
  });
});
