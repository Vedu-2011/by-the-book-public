// Time machine: which saved copies to read, and what they add up to. Pure functions, no network (docs/HISTORY.md).
import type { HistoryCopy, HistoryPick } from "@/lib/schema";

export const MAX_COPIES = 5;

export interface DatedSnapshot {
  timestamp: string; // yyyyMMddhhmmss, UTC
}

export interface PickedSnapshot<S extends DatedSnapshot> {
  snapshot: S;
  picks: HistoryPick[];
}

/** "20240630120000" → "2024-06-30" */
export function dayOf(timestamp: string): string {
  if (!/^\d{14}$/.test(timestamp)) throw new Error(`Bad timestamp ${timestamp}`);
  return `${timestamp.slice(0, 4)}-${timestamp.slice(4, 6)}-${timestamp.slice(6, 8)}`;
}

const msOf = (timestamp: string): number =>
  Date.UTC(+timestamp.slice(0, 4), +timestamp.slice(4, 6) - 1, +timestamp.slice(6, 8), +timestamp.slice(8, 10), +timestamp.slice(10, 12));

/**
 * At most five copies: the oldest, the last one before the law took effect, the first one on or after it,
 * one from the middle of the time since the law (nearest to halfway between the law's start and the newest copy),
 * and the newest. A copy can fill several roles; the result is in date order.
 */
export function pickCopies<S extends DatedSnapshot>(snapshots: readonly S[], lawStart: string): PickedSnapshot<S>[] {
  const sorted = [...snapshots].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  if (sorted.length === 0) return [];
  const roles = new Map<S, HistoryPick[]>();
  const add = (s: S | undefined, role: HistoryPick): void => {
    if (s) roles.set(s, [...(roles.get(s) ?? []), role]);
  };
  const before = sorted.filter((s) => dayOf(s.timestamp) < lawStart);
  const after = sorted.filter((s) => dayOf(s.timestamp) >= lawStart);
  const newest = sorted[sorted.length - 1];
  add(sorted[0], "oldest");
  add(before.at(-1), "last-before-law");
  add(after[0], "first-after-law");
  const inner = after.slice(1, -1); // not the first-after copy, not the newest
  if (inner.length > 0) {
    const half = (Date.parse(`${lawStart}T00:00:00Z`) + msOf(newest.timestamp)) / 2;
    const distance = (s: S) => Math.abs(msOf(s.timestamp) - half);
    add(inner.reduce((best, s) => (distance(s) < distance(best) ? s : best)), "middle");
  }
  add(newest, "newest");
  return sorted.filter((s) => roles.has(s)).map((snapshot) => ({ snapshot, picks: roles.get(snapshot) ?? [] }));
}

export interface HistoryVerdict {
  firstSeen: string | null;
  lastSeen: string | null;
  thereBeforeLaw: "yes" | "no" | "no copy before the law";
  newestCopy: "present" | "not present" | "could not read" | "no copy";
  removedInLaterCopy: boolean;
}

type CheckedCopy = Pick<HistoryCopy, "date" | "timestamp" | "mark">;

/** What the checked copies add up to. A "could not read" copy never counts as present or as not present. */
export function verdictOf(copies: readonly CheckedCopy[], lawStart: string): HistoryVerdict {
  const sorted = [...copies].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const readable = sorted.filter((c) => c.mark !== "could not read");
  const present = readable.filter((c) => c.mark === "present");
  const readableBefore = readable.filter((c) => c.date < lawStart);
  const lastPresent = present.at(-1);
  const newest = sorted.at(-1);
  let thereBeforeLaw: HistoryVerdict["thereBeforeLaw"] = "no copy before the law";
  if (readableBefore.length > 0) thereBeforeLaw = readableBefore.some((c) => c.mark === "present") ? "yes" : "no";
  return {
    firstSeen: present[0]?.date ?? null,
    lastSeen: lastPresent?.date ?? null,
    thereBeforeLaw,
    newestCopy: newest ? newest.mark : "no copy",
    removedInLaterCopy: lastPresent !== undefined && readable.some((c) => c.timestamp > lastPresent.timestamp && c.mark === "not present"),
  };
}
