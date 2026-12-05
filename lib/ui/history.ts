// The time row on a finding card: the dated saved copies of the handbook (public-data/live/history, docs/HISTORY.md).
// Pure: no file reads. Words: "there", "not there", "could not read". Never "fixed", never "origin".
import type { History } from "@/lib/schema";

export type TimeMark = "there" | "not-there" | "unreadable";

export interface TimeRowData {
  marks: { date: string; url: string; mark: TimeMark }[];
  /** The earliest saved copy we read (any mark). */
  earliest: string;
  /** The law's start date, as the history file has it. */
  lawStart: string;
  /** The sentence was in a readable copy dated before the law started. */
  beforeLaw: boolean;
  /** The copies come from another published handbook link of the same school. */
  otherLink: boolean;
}

const MARK: Record<History["copies"][number]["mark"], TimeMark> = {
  present: "there",
  "not present": "not-there",
  "could not read": "unreadable",
};

/** The row to draw, oldest copy first, or null when the Archive has no saved copy (then no row is shown). */
export function timeRow(history: History | null): TimeRowData | null {
  if (!history || history.copies.length === 0) return null;
  const marks = [...history.copies]
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .map((c) => ({ date: c.date, url: c.archiveUrl, mark: MARK[c.mark] }));
  return {
    marks,
    earliest: marks[0].date,
    lawStart: history.lawStart,
    beforeLaw: history.thereBeforeLaw === "yes",
    otherLink: history.otherLink,
  };
}
