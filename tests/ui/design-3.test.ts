// Design pass 3: the saved-copies timeline (Internet Archive), read from the real files in public-data/archive.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TimelineSchema, type Timeline } from "@/engine/archive/timeline";
import { historySentence, SavedCopies } from "@/components/saved-copies";
import { inEveryCopy, quoteYears, savedHistory, STACK_GAP, STACK_GAP_WIDE } from "@/lib/ui/archive";
import { t } from "@/lib/ui/i18n";

const read = (file: string): Timeline =>
  TimelineSchema.parse(JSON.parse(readFileSync(path.join("public-data", "archive", file), "utf8")));

const CAMPBELL = "43693936046536_efa01c0388b56fba_recess-punishment_p20.json";
const TWIN_RIVERS = "34765056033476_fb5610dc4b8cfb01_recess-punishment_p45.json";
const BERKELEY = "01611430141655_8c69e02bafec65d5_recess-punishment_p67.json";

describe("savedHistory", () => {
  it("shows Campbell: 24 copies, every one with the sentence, before and after the law", () => {
    const h = savedHistory(read(CAMPBELL));
    expect(h).not.toBeNull();
    expect(h!.dots).toHaveLength(24);
    expect(h!.dots.every((d) => d.state === "present")).toBe(true);
    expect(inEveryCopy(h!)).toBe(true);
    expect(quoteYears(h!)).toEqual({ from: "2021", to: "2026" });
    expect(historySentence(h!)).toBe(
      "The Internet Archive saved this page 24 times. The sentence was in every copy — before the law took effect on Jul 1, 2024 and in every copy since.",
    );
  });

  it("never tells Twin Rivers as a story (no readable copy from before the law)", () => {
    expect(read(TWIN_RIVERS).summary.story).toBe("after-only");
    expect(savedHistory(read(TWIN_RIVERS))).toBeNull();
  });

  it("hides timelines with fewer than 2 readable copies", () => {
    expect(savedHistory(read(BERKELEY))).toBeNull();
  });

  it("places dots on the line in date order and stacks ones that would touch", () => {
    const h = savedHistory(read(CAMPBELL))!;
    const xs = h.dots.map((d) => d.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(xs.every((x) => x >= 0 && x <= 100)).toBe(true);
    expect(h.lawX).toBeGreaterThan(0);
    expect(h.lawX).toBeLessThan(100);
    for (const [key, gap, rows] of [
      ["row", STACK_GAP, h.rows],
      ["rowWide", STACK_GAP_WIDE, h.rowsWide],
    ] as const) {
      for (let row = 0; row < rows; row++) {
        const inRow = h.dots.filter((d) => d[key] === row).map((d) => d.x);
        for (let i = 1; i < inRow.length; i++) expect(inRow[i] - inRow[i - 1]).toBeGreaterThanOrEqual(gap);
      }
    }
    expect(h.rowsWide).toBeLessThanOrEqual(h.rows);
  });

  it("says when the sentence is gone from the newest copy", () => {
    const base = read(CAMPBELL);
    const copies = base.copies.map((c, i) => (i >= base.copies.length - 3 ? { ...c, quotePresent: false } : c));
    const h = savedHistory({ ...base, copies })!;
    expect(h.story).toBe("removed");
    expect(inEveryCopy(h)).toBe(false);
    expect(quoteYears(h)).toBeNull();
    expect(historySentence(h)).toContain("it is not in the newest copy that could be read");
  });
});

describe("SavedCopies", () => {
  it("renders a list of links for keyboard and screen readers, and credits the Internet Archive", () => {
    const h = savedHistory(read(CAMPBELL))!;
    const html = renderToStaticMarkup(createElement(SavedCopies, { history: h }));
    expect(html.match(/Open the copy saved/g) ?? []).toHaveLength(24);
    expect(html).toContain('href="https://web.archive.org/web/20210122225254/');
    expect(html).toContain("Internet Archive Wayback Machine");
    // The drawing's links are out of the tab order (the list holds the same links).
    expect(html.match(/tabindex="-1"/g) ?? []).toHaveLength(24);
    expect(html).toContain(t("history.lawMark", { date: "Jul 1, 2024" }));
    expect(html).not.toMatch(/illegal|violat|broke the law/i);
  });
});
