// The committed files under public-data/live/history-fix/ must agree with themselves and with the rules in classify.ts.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HistoryFixStateSchema, HistoryFixSummarySchema, type HistoryFixState } from "@/lib/schema";
import { addCounts, countsOf } from "@/pipeline/history-fix/build";
import { classifyCopies } from "@/pipeline/history-fix/classify";

const DIR = path.join(process.cwd(), "public-data", "live", "history-fix");
const read = (name: string): unknown => JSON.parse(fs.readFileSync(path.join(DIR, name), "utf8"));
const states: HistoryFixState[] = ["ca.json", "il.json"].map((f) => HistoryFixStateSchema.parse(read(f)));
const summary = HistoryFixSummarySchema.parse(read("summary.json"));

describe("public-data/live/history-fix", () => {
  it("every row's outcome follows from its own saved copies", () => {
    for (const s of states)
      for (const r of s.rows) {
        const k = classifyCopies(r.copies.map((c) => ({ ...c, timestamp: c.date.replace(/-/g, "") })), r.copiesSaved, r.lawStart);
        const borrowed = r.otherLink && k.outcome !== "cant-tell"; // copies of the school's other file never answer for this link
        const want = borrowed ? { outcome: "cant-tell", reason: "other-file" } : { outcome: k.outcome, reason: k.reason };
        expect({ id: r.id, outcome: r.outcome, reason: r.reason }).toEqual({ id: r.id, ...want });
      }
  });

  it("a row can only claim what its copies show", () => {
    for (const s of states)
      for (const r of s.rows) {
        const marks = new Set(r.copies.map((c) => c.mark));
        if (r.outcome === "cant-tell" && r.reason === "no-saved-copy") expect(r.copies).toHaveLength(0);
        if (r.outcome === "removed") expect(r.firstCopyWithout).not.toBeNull();
        if (r.outcome !== "cant-tell") expect(marks.has("present")).toBe(true);
        if (r.outcome === "cant-tell" && r.reason !== "other-file") expect(r.firstSeen).toBeNull();
        if (r.otherLink) expect(r.outcome).toBe("cant-tell");
        expect(r.reason !== null).toBe(r.outcome === "cant-tell");
      }
  });

  it("each state file only holds its own state, with unique rows", () => {
    for (const s of states) {
      expect(s.rows.every((r) => r.state === s.state)).toBe(true);
      expect(new Set(s.rows.map((r) => r.id)).size).toBe(s.rows.length);
    }
  });

  it("byFinding covers every finding id of every finding row, once, with the row's outcome", () => {
    for (const s of states) {
      const ids = s.rows.filter((r) => r.kind === "finding").flatMap((r) => r.findingIds);
      expect(new Set(ids).size).toBe(ids.length);
      expect(Object.keys(s.byFinding).sort()).toEqual([...ids].sort());
      for (const r of s.rows) for (const id of r.findingIds) expect(s.byFinding[id]).toEqual({ rowId: r.id, outcome: r.outcome });
    }
  });

  it("counts are the sum of the rows, and the summary is the sum of the states", () => {
    for (const s of states) expect(s.counts).toEqual(countsOf(s.rows));
    expect(summary.counts).toEqual(states.map((s) => s.counts).reduce(addCounts));
    const total = Object.values(summary.counts.findings).reduce((a, b) => a + b, 0);
    expect(total).toBe(states.reduce((n, s) => n + Object.keys(s.byFinding).length, 0));
    expect(Object.values(summary.counts.cantTellFindingsBy).reduce((a, b) => a + b, 0)).toBe(summary.counts.findings["cant-tell"]);
  });

  it("the method text says we never claim a school fixed anything", () => {
    expect(summary.method.toLowerCase()).toContain("never say a school fixed");
    expect(summary.method.toLowerCase()).not.toMatch(/broke the law|is illegal|violat/);
  });

  it("every archive link points at the Internet Archive", () => {
    for (const s of states) for (const r of s.rows) for (const c of r.copies) expect(c.archiveUrl.startsWith("https://web.archive.org/web/")).toBe(true);
  });
});
