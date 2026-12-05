// The time row (ui-2 step 2): dated saved copies from public-data/live/history, each linked, never "fixed"/"origin".
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TimeRow } from "@/components/time-row";
import { HistorySchema, type History } from "@/lib/schema";
import { loadHistoryRow } from "@/lib/ui/data";
import { timeRow } from "@/lib/ui/history";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const DIR = path.join(process.cwd(), "public-data", "live", "history");
const rows: History[] = readdirSync(DIR)
  .filter((f) => f !== "index.json" && f.endsWith(".json"))
  .map((f) => HistorySchema.parse(JSON.parse(readFileSync(path.join(DIR, f), "utf8"))))
  .filter((h) => h.kind === "finding");

describe("timeRow", () => {
  it("no row when the Archive has no saved copy", () => {
    const none = rows.find((h) => h.copies.length === 0)!;
    expect(timeRow(none)).toBeNull();
    expect(timeRow(null)).toBeNull();
  });

  it("one mark per saved copy, oldest first, earliest = the first copy, law date from the file", () => {
    const many = [...rows].sort((a, b) => b.copies.length - a.copies.length)[0];
    const row = timeRow(many)!;
    expect(row.marks).toHaveLength(many.copies.length);
    const dates = row.marks.map((m) => m.date);
    expect(dates).toEqual([...dates].sort());
    expect(row.earliest).toBe(dates[0]);
    expect(row.lawStart).toBe(many.lawStart);
    for (const m of row.marks) expect(m.url).toMatch(/^https:\/\/web\.archive\.org\/web\/\d{14}\//);
  });

  it("says 'before the law' only when the file says yes", () => {
    for (const h of rows.filter((r) => r.copies.length > 0)) {
      expect(timeRow(h)!.beforeLaw).toBe(h.thereBeforeLaw === "yes");
    }
  });

  it("finds a finding's row through the index (Capri, page 31)", () => {
    const capri = loadHistoryRow({ id: "43693936046536:3a281f5099871b09:recess-punishment:p31" });
    expect(capri?.findingIds).toContain("43693936046536:3a281f5099871b09:recess-punishment:p31");
    expect(loadHistoryRow({ id: "no-such-finding" })).toBeNull();
    // A recheck can renumber a finding: its former id still finds the row.
    expect(loadHistoryRow({ id: "renumbered", formerIds: ["43693936046536:3a281f5099871b09:recess-punishment:p31"] })).not.toBeNull();
  });
});

describe("<TimeRow>", () => {
  it("links each copy and says there / not there / could not read in words", () => {
    const h = rows.find((r) => r.copies.some((c) => c.mark === "could not read") && r.copies.length > 1)!;
    const html = renderToStaticMarkup(createElement(TimeRow, { row: timeRow(h)! }));
    expect(html.match(/href="https:\/\/web\.archive\.org/g)).toHaveLength(h.copies.length);
    expect(html).toContain(en.timeRow.unreadable);
    expect(html).toContain("Earliest copy we found");
    expect(html).not.toMatch(/fixed|origin/i);
  });

  it("Spanish has every key, and no banned words in either language", () => {
    for (const k of Object.keys(en.timeRow)) expect(es.timeRow).toHaveProperty(k);
    expect(JSON.stringify([en.timeRow, es.timeRow])).not.toMatch(/fixed|origin|arregl|corregid/i);
  });
});
