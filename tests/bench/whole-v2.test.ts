import { describe, expect, it } from "vitest";
import {
  agreedItems, allocate, candidatePages, classifyFlag, gradesOverlap, hexIds, keyDisagreements, mcnemarExact, mergeRepeats, pairedTests,
  parseKeyAnswer, quotesOnPage, sameSentence, scopeItems, scoreDoc, summarize, wilson, type KeyItem,
} from "@/engine/bench/whole-v2";

const TAKEN = "Students who do not finish their homework will lose their lunch recess for the day.";
const MINUTES = "Recess is fifteen minutes long every single day for every grade level here.";
const CLEAN = "Students line up quietly at the bell after recess ends and walk to class.";

describe("grades", () => {
  it("overlaps when the school span touches the law span", () => {
    expect(gradesOverlap("K", "8", "TK", "6")).toBe(true);
    expect(gradesOverlap("6", "12", "TK", "6")).toBe(true);
    expect(gradesOverlap("7", "12", "TK", "6")).toBe(false);
    expect(gradesOverlap("PK", "PK", "K", "5")).toBe(false);
    expect(gradesOverlap("UG", "UG", "K", "5")).toBe(false);
    expect(gradesOverlap("01", "05", "K", "5")).toBe(true);
  });
});

describe("hexIds", () => {
  it("finds unique 16-hex ids only", () => {
    expect(hexIds("a 0123456789abcdef b 0123456789abcdef c 0123456789abcdefg 0123")).toEqual(["0123456789abcdef"]);
  });
});

describe("allocate", () => {
  it("splits in proportion and never exceeds a pool", () => {
    expect(allocate(40, { CA: 17, IL: 6 })).toEqual({ CA: 17, IL: 6 });
    expect(allocate(77, { CA: 302, IL: 115 })).toEqual({ CA: 56, IL: 21 });
    const out = allocate(10, { A: 1, B: 100 });
    expect(out.A + out.B).toBe(10);
    expect(allocate(5, { A: 0 })).toEqual({ A: 0 });
  });
});

describe("wilson", () => {
  it("matches the textbook interval", () => {
    const r = wilson(8, 10);
    expect(r.rate).toBeCloseTo(0.8);
    expect(r.low).toBeCloseTo(0.4902, 3);
    expect(r.high).toBeCloseTo(0.9433, 3);
    expect(wilson(0, 0).rate).toBeNull();
    expect(wilson(0, 20).low).toBe(0);
  });
});

describe("mcnemarExact", () => {
  it("is the two-sided binomial tail", () => {
    expect(mcnemarExact(0, 0).p).toBe(1);
    expect(mcnemarExact(0, 6).p).toBeCloseTo(0.03125, 6);
    expect(mcnemarExact(3, 3).p).toBe(1);
    expect(mcnemarExact(1, 9).p).toBeCloseTo(0.021484, 5);
  });
});

describe("parseKeyAnswer", () => {
  it("reads labeled lines and ignores the rest", () => {
    const items = parseKeyAnswer(`Here you go\n1. PAGE: 4 | LABEL: conflict | PART: recess-taken-away | QUOTE: "${TAKEN}"\nPAGE: 5 | LABEL: unsure | PART: other | QUOTE: ${MINUTES}\nPAGE: 6 | LABEL: fine | PART: other | QUOTE: x`);
    expect(items).toEqual([
      { page: 4, status: "conflict", part: "recess-taken-away", quote: TAKEN },
      { page: 5, status: "unsure", part: "other", quote: MINUTES },
    ]);
    expect(parseKeyAnswer("NONE")).toEqual([]);
  });
});

const keyA: KeyItem[] = [
  { page: 4, status: "conflict", part: "recess-taken-away", quote: TAKEN },
  { page: 5, status: "conflict", part: "other", quote: MINUTES },
];

describe("scoping and agreement", () => {
  it("turns other-part conflicts into 'other' for the recess scope only", () => {
    expect(scopeItems(keyA, "recess").map((i) => i.status)).toEqual(["conflict", "other"]);
    expect(scopeItems(keyA, "any").map((i) => i.status)).toEqual(["conflict", "conflict"]);
  });
  it("keeps a conflict only when both keys say so", () => {
    const keyB: KeyItem[] = [{ page: 4, status: "conflict", part: "recess-taken-away", quote: TAKEN.slice(0, 60) }, { page: 9, status: "conflict", part: "recess-taken-away", quote: CLEAN }];
    const agreed = agreedItems(scopeItems(keyA, "recess"), scopeItems(keyB, "recess"));
    expect(agreed.map((i) => i.status)).toEqual(["conflict", "unsure", "unsure"]);
    expect(keyDisagreements(keyA, keyB).map((d) => [d.keyA, d.keyB])).toEqual([["conflict/other", "none"], ["none", "conflict/recess-taken-away"]]);
  });
});

describe("scoring", () => {
  const items = scopeItems(keyA, "recess");
  it("classifies flags", () => {
    expect(sameSentence("lose their lunch recess for the day", TAKEN)).toBe(true);
    expect(classifyFlag({ page: 4, quote: TAKEN }, items)).toBe("right");
    expect(classifyFlag({ page: 5, quote: MINUTES }, items)).toBe("other");
    expect(classifyFlag({ page: 6, quote: CLEAN }, items)).toBe("wrong");
  });
  it("scores a handbook and sums with Wilson ranges", () => {
    const hit = scoreDoc([{ page: 4, quote: TAKEN }, { page: 6, quote: CLEAN }], items);
    expect(hit).toMatchObject({ right: 1, wrong: 1, conflicts: 1, caught: [true], positive: true, correct: true });
    const miss = scoreDoc([], items);
    expect(miss.correct).toBe(false);
    const cleanOk = scoreDoc([], []);
    const cleanBad = scoreDoc([{ page: 1, quote: CLEAN }], []);
    expect(cleanOk.correct).toBe(true);
    expect(cleanBad.correct).toBe(false);
    const s = summarize([hit, miss, cleanOk, cleanBad]);
    expect(s.precision.k).toBe(1);
    expect(s.precision.n).toBe(3);
    expect(s.recall).toMatchObject({ k: 1, n: 2 });
    expect(s.misses).toBe(1);
    expect(s.cleanFlagged).toMatchObject({ k: 1, n: 2 });
    expect(s.handbooksCorrect).toMatchObject({ k: 2, n: 4 });
    const t = pairedTests([hit, miss, cleanOk, cleanBad], [miss, miss, cleanOk, cleanOk]);
    expect(t.handbooks).toMatchObject({ b: 1, c: 1 });
    expect(t.conflicts).toMatchObject({ b: 1, c: 0 });
  });
  it("checks quotes on the cited page and picks candidate pages", () => {
    const pages = [{ page: 1, text: CLEAN }, { page: 2, text: "Nothing here." }, { page: 3, text: TAKEN }];
    expect(quotesOnPage([{ page: 3, quote: TAKEN }, { page: 1, quote: TAKEN }, { page: null, quote: TAKEN }], pages)).toBe(1);
    expect(candidatePages(pages, [/\brecess\b/i], [2, 99])).toEqual([1, 2, 3]);
  });
});

describe("mergeRepeats", () => {
  it("counts a sentence repeated on several pages once, and a mixed label as unsure", () => {
    const merged = mergeRepeats([
      { quote: TAKEN, page: 3, status: "conflict" },
      { quote: TAKEN, page: 9, status: "conflict" },
      { quote: MINUTES, page: 4, status: "other" },
      { quote: MINUTES, page: 8, status: "conflict" },
    ]);
    expect(merged).toEqual([
      { quote: TAKEN, page: 3, status: "conflict" },
      { quote: MINUTES, page: 4, status: "unsure" },
    ]);
    expect(scoreDoc([{ page: 9, quote: TAKEN }], merged).conflicts).toBe(1);
  });
});
