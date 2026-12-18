// "Did schools fix it?": what the saved copies of one handbook say about one flagged sentence. Pure code, no AI,
// no network. Word-for-word marks come from scripts/history.ts (docs/HISTORY.md); this file only reads them.
import type { HistoryFixOutcome, HistoryFixReason, HistoryMark } from "@/lib/schema";

export interface CheckedCopy {
  date: string; // yyyy-mm-dd
  timestamp: string; // yyyyMMddhhmmss, for ordering
  mark: HistoryMark;
}

export interface Classification {
  outcome: HistoryFixOutcome;
  reason: HistoryFixReason | null;
  copiesRead: number;
  firstSeen: string | null;
  lastSeen: string | null;
  firstCopyWithout: string | null;
  lastCopyWithout: string | null;
  newestReadableDate: string | null;
  thereBeforeLaw: "yes" | "no" | "no copy before the law";
  changeOnOrAfterLaw: boolean | null;
  olderCopyLackedIt: boolean;
}

const EMPTY: Omit<Classification, "outcome" | "reason" | "copiesRead" | "thereBeforeLaw" | "newestReadableDate"> = {
  firstSeen: null,
  lastSeen: null,
  firstCopyWithout: null,
  lastCopyWithout: null,
  changeOnOrAfterLaw: null,
  olderCopyLackedIt: false,
};

/**
 * Rules, on the readable copies in date order ("could not read" copies are never counted either way):
 *  - none readable                                   → can't tell (no saved copy / none readable)
 *  - none has the sentence                           → can't tell (never in a readable copy)
 *  - newest readable has it, the oldest readable did not, and the first copy that has it is dated on or after the
 *    law's start                                     → added after the law took effect
 *  - newest readable has it                          → still there
 *  - newest readable lacks it, an older one has it   → removed (date of the first copy without it)
 */
export function classifyCopies(copies: readonly CheckedCopy[], copiesSaved: number, lawStart: string): Classification {
  const readable = copies.filter((c) => c.mark !== "could not read").sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const thereBeforeLaw = beforeLaw(readable, lawStart);
  const base = { copiesRead: readable.length, thereBeforeLaw, newestReadableDate: readable.at(-1)?.date ?? null };
  if (readable.length === 0) {
    return { ...EMPTY, ...base, outcome: "cant-tell", reason: copiesSaved === 0 ? "no-saved-copy" : "none-readable" };
  }
  const present = readable.filter((c) => c.mark === "present");
  if (present.length === 0) return { ...EMPTY, ...base, outcome: "cant-tell", reason: "never-in-a-readable-copy" };

  const firstPresent = present[0];
  const lastPresent = present[present.length - 1];
  const newest = readable[readable.length - 1];
  const seen = { firstSeen: firstPresent.date, lastSeen: lastPresent.date };

  if (newest.mark === "not present") {
    const firstWithout = readable.find((c) => c.timestamp > lastPresent.timestamp && c.mark === "not present");
    return {
      ...EMPTY, ...base, ...seen,
      outcome: "removed",
      reason: null,
      firstCopyWithout: firstWithout?.date ?? null,
      changeOnOrAfterLaw: firstWithout ? firstWithout.date >= lawStart : null,
    };
  }

  const lackedBefore = readable.filter((c) => c.timestamp < firstPresent.timestamp && c.mark === "not present");
  const lastWithout = lackedBefore.at(-1) ?? null;
  const addedAfterLaw = readable[0].mark === "not present" && firstPresent.date >= lawStart;
  return {
    ...EMPTY, ...base, ...seen,
    outcome: addedAfterLaw ? "added-after-law" : "still-there",
    reason: null,
    lastCopyWithout: addedAfterLaw ? (lastWithout?.date ?? null) : null,
    olderCopyLackedIt: readable.some((c) => c.mark === "not present"),
  };
}

function beforeLaw(readable: readonly CheckedCopy[], lawStart: string): Classification["thereBeforeLaw"] {
  const before = readable.filter((c) => c.date < lawStart);
  if (before.length === 0) return "no copy before the law";
  return before.some((c) => c.mark === "present") ? "yes" : "no";
}
