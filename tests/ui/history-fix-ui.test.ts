// "Is the sentence still there?" block + /fixed page (job 200-bythebook-history-fix-ui). Numbers are recomputed from
// the rows in public-data/live/history-fix and must equal summary.json; the words never claim a fix, a cause or a who.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  HistoryFixStateSchema,
  HistoryFixSummarySchema,
  type HistoryFixRow,
  type HistoryFixState,
} from "@/lib/schema/history-fix";
import {
  addCounts,
  countsAnotherLink,
  countsFromRows,
  fixForFinding,
  fixView,
  removedEntries,
  singleCopyStillThere,
} from "@/lib/ui/history-fix";
import { FixCheck } from "@/components/fix-check";
import { SavedCopies } from "@/components/saved-copies";
import { loadSavedHistory } from "@/lib/ui/data";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

vi.mock("server-only", () => ({}));

const DIR = path.join(process.cwd(), "public-data", "live", "history-fix");
const read = (f: string) => JSON.parse(readFileSync(path.join(DIR, f), "utf8"));
const ca = HistoryFixStateSchema.parse(read("ca.json"));
const il = HistoryFixStateSchema.parse(read("il.json"));
const summary = HistoryFixSummarySchema.parse(read("summary.json"));

const A = "https://web.archive.org/web/20220101000000/https://example.org/h.pdf";
const B = "https://web.archive.org/web/20250101000000/https://example.org/h.pdf";
function row(over: Partial<HistoryFixRow>): HistoryFixRow {
  return {
    ...ca.rows.find((r) => r.kind === "finding")!,
    findingIds: ["11111111111111:doc:recess-punishment:p3"],
    reason: null,
    ...over,
  };
}
const removedRow = row({
  outcome: "removed",
  firstSeen: "2022-01-01",
  lastSeen: "2022-01-01",
  firstCopyWithout: "2025-01-01",
  newestReadableDate: "2025-01-01",
  copies: [
    { date: "2022-01-01", archiveUrl: A, mark: "present" },
    { date: "2025-01-01", archiveUrl: B, mark: "not present" },
  ],
});
const addedRow = row({
  outcome: "added-after-law",
  firstSeen: "2025-01-01",
  lastSeen: "2025-01-01",
  lastCopyWithout: "2022-01-01",
  newestReadableDate: "2025-01-01",
  copies: [
    { date: "2022-01-01", archiveUrl: A, mark: "not present" },
    { date: "2025-01-01", archiveUrl: B, mark: "present" },
  ],
});

describe("/fixed numbers come from the rows", () => {
  it("per-state counts recomputed from rows equal the file's own counts and summary.json", () => {
    expect(countsFromRows(ca)).toEqual(ca.counts);
    expect(countsFromRows(il)).toEqual(il.counts);
    expect(countsFromRows(ca)).toEqual(summary.byState.CA);
    expect(countsFromRows(il)).toEqual(summary.byState.IL);
    expect(addCounts(countsFromRows(ca), countsFromRows(il))).toEqual(summary.counts);
  });

  it("the removed list has one entry per published finding on a 'removed' row", () => {
    const expected = [ca, il].flatMap((f) =>
      f.rows.filter((r) => r.kind === "finding" && r.outcome === "removed").flatMap((r) => r.findingIds),
    );
    expect([ca, il].flatMap(removedEntries).map((e) => e.findingId).sort()).toEqual(expected.sort());
    expect(summary.counts.findings.removed).toBe(expected.length);
  });

  it("single-copy 'still there' rows are counted from copiesRead", () => {
    const still = [ca, il].flatMap((f) => f.rows).filter((r) => r.kind === "finding" && r.outcome === "still-there");
    const got = [ca, il].map(singleCopyStillThere).reduce((a, b) => ({ rows: a.rows + b.rows, of: a.of + b.of }));
    expect(got).toEqual({ rows: still.filter((r) => r.copiesRead === 1).length, of: still.length });
    expect(got.of).toBe(summary.counts.rows["still-there"]);
  });

  it("a made-up removed row shows up in the list with both dates and both links", () => {
    const file: HistoryFixState = { ...ca, rows: [removedRow] };
    expect(removedEntries(file)).toEqual([
      expect.objectContaining({
        schoolId: "11111111111111",
        older: { date: "2022-01-01", url: A, has: true },
        newer: { date: "2025-01-01", url: B, has: false },
      }),
    ]);
  });
});

describe("fixView: older and newer copy", () => {
  it("still there with several copies: oldest with it, then the newest readable one, both linked", () => {
    const many = ca.rows.find((r) => r.kind === "finding" && r.outcome === "still-there" && r.copiesRead > 1)!;
    const v = fixView(many);
    expect(v.older).toMatchObject({ date: many.firstSeen, has: true });
    expect(v.newer).toMatchObject({ date: many.newestReadableDate, has: true });
    expect(v.older!.url).toMatch(/^https:\/\/web\.archive\.org\/web\/\d{14}\//);
    expect(v.newer!.url).toMatch(/^https:\/\/web\.archive\.org\/web\/\d{14}\//);
  });

  it("still there with one readable copy: no older copy", () => {
    const one = ca.rows.find((r) => r.kind === "finding" && r.outcome === "still-there" && r.copiesRead === 1)!;
    expect(fixView(one).older).toBeNull();
    expect(fixView(one).newer).toMatchObject({ date: one.newestReadableDate, has: true });
  });

  it("can't tell (any reason, including the school's other file): no copies shown", () => {
    for (const r of [...ca.rows, ...il.rows].filter((x) => x.outcome === "cant-tell")) {
      const v = fixView(r);
      expect(v.older).toBeNull();
      expect(v.newer).toBeNull();
      expect(v.reason).toBe(r.reason);
    }
  });

  it("removed: last copy with it, first copy without it; added: last copy without it, first copy with it", () => {
    expect(fixView(removedRow)).toMatchObject({
      older: { date: "2022-01-01", has: true },
      newer: { date: "2025-01-01", has: false },
    });
    expect(fixView(addedRow)).toMatchObject({
      older: { date: "2022-01-01", has: false },
      newer: { date: "2025-01-01", has: true },
    });
  });

  it("fixForFinding finds a finding by its id or a former id, and nothing for an unknown id", () => {
    const [id, hit] = Object.entries(ca.byFinding)[0];
    expect(fixForFinding(ca, { id })?.outcome).toBe(hit.outcome);
    expect(fixForFinding(ca, { id: "nope", formerIds: [id] })?.outcome).toBe(hit.outcome);
    expect(fixForFinding(ca, { id: "nope" })).toBeNull();
    expect(fixForFinding(null, { id })).toBeNull();
  });
});

describe("FixCheck block", () => {
  it("renders every outcome with its answer and the links it rests on", () => {
    const html = renderToStaticMarkup(createElement(FixCheck, { view: fixView(removedRow) }));
    expect(html).toContain(en.fixCheck.answer.removed);
    expect(html).toContain(`href="${A}"`);
    expect(html).toContain(`href="${B}"`);
    const cant = ca.rows.find((r) => r.outcome === "cant-tell")!;
    const cantHtml = renderToStaticMarkup(createElement(FixCheck, { view: fixView(cant) }));
    expect(cantHtml).toContain(en.fixCheck.answer["cant-tell"].replace("'", "&#x27;"));
    expect(cantHtml).not.toContain("web.archive.org");
    expect(renderToStaticMarkup(createElement(FixCheck, { view: fixView(addedRow) }))).toContain(
      en.fixCheck.answer["added-after-law"],
    );
  });
});

describe("the box and the saved-copies list count different links", () => {
  const CAPRI = "43693936046536";
  const finding = { id: `${CAPRI}:3a281f5099871b09:recess-punishment:p31`, cds: CAPRI };
  const fix = fixForFinding(ca, finding)!;
  const history = loadSavedHistory([finding])!;

  it("one PDF copy and 24 web-page copies are both true, and each says what it counts", () => {
    expect(fix.copiesRead).toBe(1);
    expect(history.copies).toBe(24);
    expect(countsAnotherLink(fix, history)).toBe(true);
    const box = renderToStaticMarkup(
      createElement(FixCheck, { view: fix, otherList: { copies: history.copies, id: "saved-copies" } }),
    );
    expect(box).toContain(en.fixCheck.otherLink);
    expect(box).toContain('href="#saved-copies"');
    expect(box).toContain("See the 24 saved copies of that link");
    const list = renderToStaticMarkup(createElement(SavedCopies, { history, otherLink: true }));
    expect(list).toContain(en.history.whichLink);
    expect(list).toContain("campbellusd.org/docs/parent-handbook</a>");
  });

  it("the same link (slash or ? aside) needs no extra words", () => {
    expect(countsAnotherLink({ ...fix, linkUsed: `${history.sourceUrl}/?x=1` }, history)).toBe(false);
    expect(renderToStaticMarkup(createElement(FixCheck, { view: fix }))).not.toContain(en.fixCheck.otherLink);
    expect(renderToStaticMarkup(createElement(SavedCopies, { history }))).not.toContain(en.history.whichLink);
  });
});

describe("wording", () => {
  // Never "fixed"/"corrected" as a claim, never why or who, never "because of us" (EN + ES).
  const BLAME = /\bfix(ed|es)?\b|correct(ed)?\b|because|thanks to|violat|illegal|corrigi|arregl|gracias a|debido a|ilegal|viola/i;
  const strings = (node: unknown): string[] =>
    typeof node === "string" ? [node] : node && typeof node === "object" ? Object.values(node).flatMap(strings) : [];
  for (const [lang, m] of [
    ["en", en],
    ["es", es],
  ] as const) {
    it(`${lang}: no blame or cause words in fixCheck / fixed`, () => {
      const bad = [...strings(m.fixCheck), ...strings(m.fixed)].filter((s) => BLAME.test(s));
      expect(bad).toEqual([]);
    });
  }
});
