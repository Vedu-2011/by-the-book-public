// The census step of the public build (engine/census-join, prompts/confirmed-claude-d.md). Made-up rows only.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { noteText } from "@/lib/ui/i18n";
import { CENSUS_NOTE, applyCensus, censusVerdicts, hasCensusRow, placeKey, placeOfFindingId, readCensusVerdicts } from "@/engine/census-join";
import type { Answer, KeyRow } from "@/scripts/census-lib";

const key: KeyRow[] = [
  { id: "r1", kind: "clear", state: "CA", rule: "recess-punishment", findingIds: ["111:aaaa:recess-punishment:p3", "222:aaaa:recess-punishment:p3"] },
  { id: "r2", kind: "clear", state: "CA", rule: "recess-punishment", findingIds: ["111:bbbb:recess-punishment:p7"] },
  { id: "r3", kind: "possible", state: "CA", rule: "recess-punishment", findingIds: [] },
];
const ids = new Set(["r1", "r2", "r3"]);
const answers = (pairs: Record<string, Answer>) => new Map(Object.entries(pairs));
type Made = { docId: string; ruleId: string; page: number; level: "clear" | "possible"; quote: string; note?: string; alsoOnPage?: { quote: string; level: "clear" | "possible"; note?: string }[] };
const finding = (docId: string, page: number, extra: Partial<Made> = {}): Made => ({ docId, ruleId: "recess-punishment", page, level: "clear", quote: "q", ...extra });

describe("census verdicts", () => {
  it("reads a finding id from its end", () => {
    expect(placeOfFindingId("111:aaaa:recess-punishment:p3")).toBe(placeKey("aaaa", "recess-punishment", 3));
    expect(() => placeOfFindingId("aaaa:p3")).toThrow(/cannot read/);
  });

  it("confirms a place only when both readers say conflict", () => {
    const v = censusVerdicts(key, ids, answers({ r1: "conflict", r2: "conflict", r3: "no conflict" }), answers({ r1: "conflict", r2: "cannot tell", r3: "no conflict" }));
    expect([...v.confirmed]).toEqual([placeKey("aaaa", "recess-punishment", 3)]);
    expect([...v.unconfirmed]).toEqual([placeKey("bbbb", "recess-punishment", 7)]);
  });

  it("refuses a key row missing from to-label.csv or a clear row a reader skipped", () => {
    expect(() => censusVerdicts(key, new Set(["r1", "r2"]), answers({ r1: "conflict", r2: "conflict" }), answers({ r1: "conflict", r2: "conflict" }))).toThrow(/not in to-label/);
    expect(() => censusVerdicts(key, ids, answers({ r1: "conflict" }), answers({ r1: "conflict", r2: "conflict" }))).toThrow(/missing an answer/);
  });
});

describe("applying the census to findings", () => {
  const v = censusVerdicts(key, ids, answers({ r1: "conflict", r2: "no conflict" }), answers({ r1: "conflict", r2: "conflict" }));

  it("keeps confirmed clear, makes unconfirmed possible with the note, leaves pages the census never saw", () => {
    const input = [finding("aaaa", 3), finding("bbbb", 7, { alsoOnPage: [{ quote: "other", level: "clear" }, { quote: "maybe", level: "possible", note: "own reason" }, { quote: "bare", level: "possible" }] }), finding("cccc", 1), finding("bbbb", 7, { level: "possible" })];
    const out = applyCensus(input, v);
    expect(out.findings.map((f) => f.level)).toEqual(["clear", "possible", "clear", "possible"]);
    expect(out.findings[1].note).toBe(CENSUS_NOTE);
    // The whole page is a maybe; a sentence keeps its own reason, and one without gets the note.
    expect(out.findings[1].alsoOnPage).toEqual([{ quote: "other", level: "possible", note: CENSUS_NOTE }, { quote: "maybe", level: "possible", note: "own reason" }, { quote: "bare", level: "possible", note: CENSUS_NOTE }]);
    expect(out.findings[3].note).toBeUndefined(); // already possible: its own reason stays
    expect({ demoted: out.demoted, confirmed: out.confirmed, noRow: out.noRow }).toEqual({ demoted: 1, confirmed: 1, noRow: 1 });
    expect(input[1].level).toBe("clear"); // inputs untouched
    expect(hasCensusRow(v, finding("cccc", 1))).toBe(false);
  });

  it("the note has English and Spanish words on the site", () => {
    expect(en.findingNote.twoReaders).toBe(CENSUS_NOTE);
    expect(noteText(CENSUS_NOTE, "es")).toEqual({ text: es.findingNote.twoReaders, lang: "es" });
  });
});

describe("reading the census files", () => {
  const setup = (labels: boolean) => {
    const root = mkdtempSync(join(tmpdir(), "census-join-"));
    const data = join(root, "data");
    const bench = join(root, "bench");
    mkdirSync(join(data, "census"), { recursive: true });
    mkdirSync(join(data, "states", "il"), { recursive: true });
    mkdirSync(bench, { recursive: true });
    writeFileSync(join(data, "census", "KEY-PRIVATE.json"), JSON.stringify({ rows: key }));
    writeFileSync(join(bench, "to-label.csv"), "id,state\nr1,CA\nr2,CA\nr3,CA\n");
    if (labels) {
      writeFileSync(join(bench, "labels-claude.csv"), "id,answer,words\nr1,conflict,x\nr2,conflict,x\nr3,no conflict,x\n");
      writeFileSync(join(bench, "labels-codex.csv"), "id,answer,words\nr1,conflict,x\nr2,cannot tell,x\nr3,no conflict,x\n");
    }
    return { data, bench };
  };

  it("no key: no census step", () => {
    expect(readCensusVerdicts(mkdtempSync(join(tmpdir(), "census-none-")))).toBeNull();
  });

  it("a key without both label files stops the build", () => {
    const { data, bench } = setup(false);
    expect(() => readCensusVerdicts(data, bench)).toThrow(/missing/);
  });

  it("a state folder uses its root's key", () => {
    const { data, bench } = setup(true);
    const v = readCensusVerdicts(join(data, "states", "il"), bench);
    expect(v && [...v.unconfirmed]).toEqual([placeKey("bbbb", "recess-punishment", 7)]);
  });
});
