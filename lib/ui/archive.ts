// Saved copies of a handbook page from the Internet Archive (public-data/archive, written by the time-machine lane).
// Pure functions: turn one timeline file into what the page draws, and decide whether it is a story worth showing.
// Rule (prompts/design-3-claude-b.md): show it only when 2+ copies could be read AND one of them is from before the
// law started. That keeps out timelines whose early copies were not the handbook text (they count as "unreadable").
import { summarize, type Timeline } from "@/engine/archive/timeline";

export type CopyState = "present" | "absent" | "unreadable";

export interface TimelineDot {
  date: string;
  archiveUrl: string;
  state: CopyState;
  note: string | null;
  /** 0–100: where the dot sits on the line. */
  x: number;
  /** 0, 1, 2…: dots that would touch on a phone are stacked upward. */
  row: number;
  /** The same on a wide screen (lg+), where the line is long enough for most dots to sit on it. */
  rowWide: number;
}

export interface SavedHistory {
  cds: string;
  sourceUrl: string;
  lawStart: string;
  /** x of the law's start on the line (0–100). */
  lawX: number;
  /** Jan 1 of each year inside the line, with its x. */
  years: { year: number; x: number }[];
  dots: TimelineDot[];
  rows: number;
  rowsWide: number;
  copies: number;
  readable: number;
  beforeLaw: { readable: number; withQuote: number };
  afterLaw: { readable: number; withQuote: number };
  firstWithQuote: string | null;
  lastWithQuote: string | null;
  story: "still-there" | "removed";
}

const DAY_MS = 86_400_000;
const time = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Dots closer than this (in % of the line) are stacked so each one stays visible: ~300px line on a phone. */
export const STACK_GAP = 4.2;
/** The same for a ~1,000px line (lg+). */
export const STACK_GAP_WIDE = 1.4;

function placeDots(xs: number[], gap: number): number[] {
  const lastXInRow: number[] = [];
  return xs.map((x) => {
    let row = lastXInRow.findIndex((last) => x - last >= gap);
    if (row === -1) row = lastXInRow.length;
    lastXInRow[row] = x;
    return row;
  });
}

function stateOf(present: boolean | "unreadable"): CopyState {
  if (present === "unreadable") return "unreadable";
  return present ? "present" : "absent";
}

/** The view for one timeline, or null when it isn't a story we show. */
export function savedHistory(timeline: Timeline): SavedHistory | null {
  const copies = [...timeline.copies].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  if (copies.length === 0) return null;
  const summary = summarize(copies, timeline.lawStart);
  if (summary.readable < 2 || summary.beforeLaw.readable === 0) return null;
  if (summary.story !== "still-there" && summary.story !== "removed") return null;

  // The line runs from Jan 1 of the first copy's year to Jan 1 after the newest copy's year.
  const firstYear = Number(copies[0].date.slice(0, 4));
  const endYear = Number(copies.at(-1)!.date.slice(0, 4)) + 1;
  const start = time(`${firstYear}-01-01`);
  const span = time(`${endYear}-01-01`) - start || DAY_MS;
  const xOf = (day: string) => Math.round(((time(day) - start) / span) * 1000) / 10;

  const xs = copies.map((c) => xOf(c.date));
  const rows = placeDots(xs, STACK_GAP);
  const rowsWide = placeDots(xs, STACK_GAP_WIDE);
  const dots = copies.map((c, i) => ({
    date: c.date,
    archiveUrl: c.archiveUrl,
    state: stateOf(c.quotePresent),
    note: c.note,
    x: xs[i],
    row: rows[i],
    rowWide: rowsWide[i],
  }));
  const years = Array.from({ length: endYear - firstYear + 1 }, (_, i) => firstYear + i).map((year) => ({
    year,
    x: xOf(`${year}-01-01`),
  }));

  return {
    cds: timeline.cds,
    sourceUrl: timeline.sourceUrl,
    lawStart: timeline.lawStart,
    lawX: xOf(timeline.lawStart),
    years,
    dots,
    rows: Math.max(...rows) + 1,
    rowsWide: Math.max(...rowsWide) + 1,
    copies: summary.copies,
    readable: summary.readable,
    beforeLaw: summary.beforeLaw,
    afterLaw: summary.afterLaw,
    firstWithQuote: summary.firstWithQuote,
    lastWithQuote: summary.lastWithQuote,
    story: summary.story,
  };
}

/** True when every saved copy could be read and every one has the sentence, on both sides of the law's start. */
export function inEveryCopy(h: SavedHistory): boolean {
  return (
    h.story === "still-there" &&
    h.readable === h.copies &&
    h.beforeLaw.withQuote === h.beforeLaw.readable &&
    h.afterLaw.withQuote === h.afterLaw.readable &&
    h.afterLaw.readable > 0
  );
}

/** "2021" and "2026" for the home line: the years of the first and last copy with the sentence. */
export function quoteYears(h: SavedHistory): { from: string; to: string } | null {
  if (h.story !== "still-there" || !h.firstWithQuote || !h.lastWithQuote) return null;
  return { from: h.firstWithQuote.slice(0, 4), to: h.lastWithQuote.slice(0, 4) };
}
