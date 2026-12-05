// The census check helpers, on a made-up set (no real handbook rows, no engine, no network).
import { describe, expect, it } from "vitest";
import {
  benchPagesFrom, benchTextsFrom, blindIds, bothDecider, bothRule, cohensKappa, decisionsFromJsonl, drawOthers, keyFromFindings, labelsFromRows, scoreDeciders, unconfirmedClear, looseText, maskContacts, mergeNear, nearSame, normalizeAnswer, parseCsv, score, seededRandom, shuffled, toCsv,
  type Answer, type Candidate, type Decider, type KeyRow, type RowKind,
} from "@/scripts/census-lib";

const candidate = (kind: Candidate["kind"], n: number): Candidate => ({
  kind, state: "CA", rule: "recess-punishment", docId: `${kind}doc${n}`, page: n, passageId: `p${kind}${n}`, text: `Passage ${kind} ${n}`,
  grades: "K–5", schoolYear: "2026-27", url: "https://example.org/handbook.pdf", findingIds: kind === "clear" ? [`f${n}`] : [], inBench: false,
});

describe("the blind set", () => {
  it("the same seed gives the same shuffle and ids; another seed does not", () => {
    const items = Array.from({ length: 30 }, (_, i) => i);
    expect(shuffled(items, seededRandom(7))).toEqual(shuffled(items, seededRandom(7)));
    expect(shuffled(items, seededRandom(7))).not.toEqual(shuffled(items, seededRandom(8)));
    expect(shuffled(items, seededRandom(7)).sort((a, b) => a - b)).toEqual(items);
    expect(blindIds(50, seededRandom(1))).toEqual(blindIds(50, seededRandom(1)));
  });

  it("ids are unique, the same length, and say nothing about the row", () => {
    const ids = blindIds(500, seededRandom(3));
    expect(new Set(ids).size).toBe(500);
    for (const id of ids) expect(id).toMatch(/^c[0-9a-z]{5}$/);
  });

  it("masks e-mail addresses and phone numbers, not law section ranges or years", () => {
    const text = "Call the office at (555) 010-0199 or 555-010-0123, or write office@example.org. See Education Code 48900-48926 and the 2026-2027 calendar.";
    expect(maskContacts(text)).toBe("Call the office at [phone] or [phone], or write [email]. See Education Code 48900-48926 and the 2026-2027 calendar.");
  });

  it("draws half possible and half none, and fills from the other pool when one runs short", () => {
    const possible = Array.from({ length: 10 }, (_, i) => candidate("possible", i));
    const none = Array.from({ length: 40 }, (_, i) => candidate("none", i));
    const both = drawOthers(possible, none, 9, seededRandom(1));
    expect(both).toHaveLength(9);
    expect(both.filter((c) => c.kind === "possible")).toHaveLength(5);
    const shortPossible = drawOthers(possible.slice(0, 2), none, 9, seededRandom(1));
    expect(shortPossible.filter((c) => c.kind === "possible")).toHaveLength(2);
    expect(shortPossible.filter((c) => c.kind === "none")).toHaveLength(7);
    const shortNone = drawOthers(possible, none.slice(0, 1), 9, seededRandom(1));
    expect(shortNone.filter((c) => c.kind === "possible")).toHaveLength(8);
    expect(drawOthers(possible.slice(0, 1), none.slice(0, 1), 9, seededRandom(1))).toHaveLength(2);
  });

  it("never shows a reader the same passage twice (codex review P1)", () => {
    const a = "Students who do not finish their work will stay in at recess to complete it with the teacher.";
    expect(nearSame(a, `${a} Parents will be told.`)).toBe(true);
    expect(nearSame(a, "The library is open every morning before school for quiet reading.")).toBe(false);
    const clear = [{ ...candidate("clear", 1), text: a }, { ...candidate("clear", 2), text: `${a} Parents will be told.` }];
    const merged = mergeNear(clear);
    expect(merged).toHaveLength(1);
    expect(merged[0].findingIds).toEqual(["f1", "f2"]);
    expect(merged[0].mergedPassageIds).toEqual(["pclear1", "pclear2"]);
    const samePage = { ...candidate("none", 7), docId: merged[0].docId, page: merged[0].page };
    const repeat = { ...candidate("none", 8), text: `Note: ${a}` };
    const fresh = [candidate("none", 9), candidate("none", 10)];
    const drawn = drawOthers([], [samePage, repeat, ...fresh], 4, seededRandom(2), merged);
    expect(drawn.map((c) => c.passageId).sort()).toEqual(["pnone10", "pnone9"]);
  });

  it("matches a quote inside its passage across curly quotes, HTML entities and line breaks", () => {
    expect(looseText("The student&rsquo;s recess\nmay be  taken.")).toContain(looseText("student’s recess may be taken"));
  });

  it("finds passage texts in every bench file shape (codex review P2)", () => {
    expect(benchTextsFrom("a.csv", "passageId,text\nabc,Old passage one\n")).toEqual(["Old passage one"]);
    expect(benchTextsFrom("b.csv", "id,passage_text\nx,Old passage two\n")).toEqual(["Old passage two"]);
    expect(benchTextsFrom("c.json", JSON.stringify({ cases: [{ id: "t", text: "Old passage three", nested: { passageText: "Four" } }] }))).toEqual(["Old passage three", "Four"]);
    expect(benchTextsFrom("d.jsonl", `${JSON.stringify({ passage: "Five" })}\n${JSON.stringify({ other: 1 })}\n`)).toEqual(["Five"]);
    expect(benchTextsFrom("e.json", "not json")).toEqual([]);
    expect(benchPagesFrom("f.csv", "passageId,docId,page,text\nabc,d1,7,Old\n")).toEqual(["d1:7"]);
    expect(benchPagesFrom("g.json", JSON.stringify([{ docId: "d2", page: 3 }, { docId: "d3" }]))).toEqual(["d2:3"]);
  });

  it("writes CSV that reads back the same, with commas, quotes and new lines in a cell", () => {
    const rows = [["c00001", 'He said "no recess", then left.\nNext line'], ["c00002", "plain"]];
    expect(parseCsv(toCsv(["id", "passage_text"], rows))).toEqual([
      { id: "c00001", passage_text: 'He said "no recess", then left.\nNext line' },
      { id: "c00002", passage_text: "plain" },
    ]);
  });
});

describe("score", () => {
  it("reads the three answers in the spellings readers use", () => {
    expect(normalizeAnswer("Conflict")).toBe("conflict");
    expect(normalizeAnswer("no-conflict")).toBe("no conflict");
    expect(normalizeAnswer("cannot tell from these words")).toBe("cannot tell");
    expect(normalizeAnswer("maybe")).toBeNull();
  });

  it("refuses a label file with a repeated id, an id not in the set, or a bad answer (codex review P2)", () => {
    const ids = new Set(["a", "b"]);
    expect(labelsFromRows([{ id: "a", answer: "conflict" }, { id: "b", answer: "no conflict" }], ids, "x").get("b")).toBe("no conflict");
    expect(() => labelsFromRows([{ id: "a", answer: "conflict" }, { id: "a", answer: "no conflict" }], ids, "x")).toThrow(/answered twice/);
    expect(() => labelsFromRows([{ id: "z", answer: "conflict" }], ids, "x")).toThrow(/not in the census set/);
    expect(() => labelsFromRows([{ id: "a", answer: "maybe" }], ids, "x")).toThrow(/bad answer/);
  });

  it("Cohen's kappa: 1 when the readers always agree, 0 at chance, negative below chance", () => {
    const c = "conflict" as const;
    const n = "no conflict" as const;
    expect(cohensKappa([[c, c], [n, n], [c, c], [n, n]])).toBe(1);
    expect(cohensKappa([[c, c], [c, n], [n, c], [n, n]])).toBeCloseTo(0);
    expect(cohensKappa([[c, n], [n, c]])).toBeCloseTo(-1);
    expect(cohensKappa([])).toBeNull();
    // 20 rows, agree on 15 (10 conflict, 5 no conflict): po 0.75; reader A 15 conflict / 5 not, B 10 / 10 → pe 0.5.
    const pairs: [Answer, Answer][] = [
      ...Array.from({ length: 10 }, (): [Answer, Answer] => [c, c]),
      ...Array.from({ length: 5 }, (): [Answer, Answer] => [n, n]),
      ...Array.from({ length: 5 }, (): [Answer, Answer] => [c, n]),
    ];
    expect(cohensKappa(pairs)).toBeCloseTo(0.5);
  });

  it("counts both / one / neither reader saying conflict per state, rule and engine kind", () => {
    const key: KeyRow[] = [
      { id: "a", kind: "clear", state: "CA", rule: "r", findingIds: ["f1", "f2"] },
      { id: "b", kind: "clear", state: "CA", rule: "r", findingIds: ["f3"] },
      { id: "c", kind: "clear", state: "CA", rule: "r", findingIds: ["f4"] },
      { id: "d", kind: "none", state: "CA", rule: "r", findingIds: [] },
      { id: "e", kind: "possible", state: "IL", rule: "q", findingIds: [] },
    ];
    const a = new Map<string, Answer>([["a", "conflict"], ["b", "conflict"], ["c", "no conflict"], ["d", "conflict"], ["e", "cannot tell"]]);
    const b = new Map<string, Answer>([["a", "conflict"], ["b", "cannot tell"], ["c", "no conflict"], ["d", "conflict"]]);
    const { table, missing } = score(key, a, b);
    expect(missing).toEqual(["e"]);
    expect(table.map((t) => `${t.state} ${t.rule} ${t.kind}`)).toEqual(["CA r clear", "CA r none"]);
    expect(table[0]).toMatchObject({ rows: 3, findings: 4, bothConflict: 1, oneConflict: 1, neitherConflict: 1, anyCannotTell: 1 });
    expect(table[0].agreement).toBeCloseTo(2 / 3);
    expect(table[1]).toMatchObject({ rows: 1, bothConflict: 1 });
  });
});

describe("four ways of deciding", () => {
  const key: KeyRow[] = [
    { id: "a", kind: "clear", state: "MN", rule: "mn-recess", findingIds: ["f1", "f2"] },
    { id: "b", kind: "clear", state: "MN", rule: "mn-recess", findingIds: ["f3"] },
    { id: "c", kind: "possible", state: "MN", rule: "mn-recess", findingIds: [] },
    { id: "d", kind: "none", state: "MN", rule: "mn-recess", findingIds: [] },
    { id: "e", kind: "none", state: "MN", rule: "mn-recess", findingIds: [] },
  ];
  const readerA = new Map<string, Answer>([["a", "conflict"], ["b", "no conflict"], ["c", "conflict"], ["d", "conflict"], ["e", "no conflict"]]);
  const readerB = new Map<string, Answer>([["a", "conflict"], ["b", "cannot tell"], ["c", "conflict"], ["d", "no conflict"], ["e", "no conflict"]]);
  const today: Decider = { name: "today", calls: new Map(key.map((k) => [k.id, k.kind])) };

  it("the BOTH rule: clear only when both say clear; one clear or both possible is possible; the rest none", () => {
    const k: RowKind[] = ["clear", "possible", "none"];
    const table = k.map((t) => k.map((l) => bothRule(t, l)).join(" "));
    expect(table).toEqual(["clear possible possible", "possible possible none", "possible none none"]);
  });

  it("reads a logic file: skips rows it did not run, refuses repeats, unknown ids and bad answers", () => {
    const ids = new Set(["a", "b", "c"]);
    const calls = decisionsFromJsonl('{"id":"a","answer":"clear","facts":["x"]}\n\n{"id":"b","answer":"not run"}\n{"id":"c","answer":"Possible"}\n', ids, "v1");
    expect([...calls]).toEqual([["a", "clear"], ["c", "possible"]]);
    expect(() => decisionsFromJsonl('{"id":"a","answer":"clear"}\n{"id":"a","answer":"none"}', ids, "v1")).toThrow(/answered twice/);
    expect(() => decisionsFromJsonl('{"id":"z","answer":"clear"}', ids, "v1")).toThrow(/not in the census set/);
    expect(() => decisionsFromJsonl('{"id":"a","answer":"conflict"}', ids, "v1")).toThrow(/bad answer/);
    expect(() => decisionsFromJsonl("not json", ids, "v1")).toThrow(/not JSON/);
  });

  it("per way of deciding: how the readers judged its clear calls, and the conflicts it missed", () => {
    const logic: Decider = { name: "v1", calls: new Map<string, RowKind>([["a", "clear"], ["b", "none"], ["c", "clear"], ["d", "clear"]]) };
    const rows = scoreDeciders(key, [today, logic, bothDecider("both", today, logic)], readerA, readerB);
    expect(rows.map((r) => r.decider)).toEqual(["today", "v1", "both"]);
    // today: clear a (both conflict) + b (neither, one "cannot tell"); missed c (both readers) and d (one reader).
    expect(rows[0]).toMatchObject({ rowsRun: 5, clearCalls: 2, clearFindings: 3, bothConflict: 1, oneConflict: 0, neitherConflict: 1, anyCannotTell: 1, missedBoth: 1, missedOne: 1 });
    // v1 did not run on e: clear a, c (both) and d (one); nothing missed.
    expect(rows[1]).toMatchObject({ rowsRun: 4, clearCalls: 3, clearFindings: 2, bothConflict: 2, oneConflict: 1, missedBoth: 0, missedOne: 0 });
    // BOTH: a clear+clear → clear; b clear+none → possible; c possible+clear → possible; d none+clear → possible.
    expect(rows[2]).toMatchObject({ rowsRun: 4, clearCalls: 1, bothConflict: 1, missedBoth: 1, missedOne: 1 });
  });

  it("lists today's clear rows that did not get conflict from both readers", () => {
    expect(unconfirmedClear(key, readerA, readerB).map((k) => k.id)).toEqual(["b"]);
  });

  it("builds a state set's key from saved findings by handbook link and page", () => {
    const rows = [{ id: "r1", link: "https://example.org/h.pdf", page: "4" }, { id: "r2", link: "https://example.org/h.pdf", page: "9" }, { id: "r3", link: "https://example.org/other.pdf", page: "4" }];
    const findings = [
      { id: "s1:h:mn-recess:p4", sourceUrl: "https://example.org/h.pdf", page: 4, level: "clear", ruleId: "mn-recess" },
      { id: "s2:h:mn-recess:p4", sourceUrl: "https://example.org/h.pdf", page: 4, level: "clear", ruleId: "mn-recess" },
      { id: "s1:h:mn-recess:p9", sourceUrl: "https://example.org/h.pdf", page: 9, level: "possible", ruleId: "mn-recess" },
      { id: "s1:o:ok-recess:p4", sourceUrl: "https://example.org/other.pdf", page: 4, level: "clear", ruleId: "ok-recess" },
    ];
    const read = new Set(["https://example.org/h.pdf", "https://example.org/other.pdf"]);
    expect(() => keyFromFindings(rows, findings, "MN", "mn-recess", new Set(["https://example.org/h.pdf"]))).toThrow(/no saved engine read/);
    expect(keyFromFindings(rows, findings, "MN", "mn-recess", read)).toEqual([
      { id: "r1", kind: "clear", state: "MN", rule: "mn-recess", findingIds: ["s1:h:mn-recess:p4", "s2:h:mn-recess:p4"] },
      { id: "r2", kind: "possible", state: "MN", rule: "mn-recess", findingIds: [] },
      { id: "r3", kind: "none", state: "MN", rule: "mn-recess", findingIds: [] },
    ]);
  });
});
