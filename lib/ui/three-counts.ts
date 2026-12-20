// The three numbers judges kept mixing up (mock judges round 4, Dec 17): handbooks on the home page, school-level clear
// findings on /method and /how-we-check, and the California + Illinois part the census card counts. One source for all.
import type { SchoolResult } from "@/lib/schema";
import { loadAllResults } from "@/lib/ui/data";
import { isStateLive, loadStateResults, stateSummaries, totalHeadline } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";

export interface ThreeCounts {
  /** Handbooks with at least one clear finding (the home-page number). */
  handbooks: number;
  /** Clear findings counted school by school, every live state. */
  rows: number;
  /** The California and Illinois part of `rows`: the set the census card checks. */
  caIlRows: number;
  /** The rest of `rows` (Minnesota and Oklahoma). */
  otherRows: number;
}

const clearIn = (results: readonly SchoolResult[]) =>
  results.reduce((sum, r) => sum + r.findings.filter((f) => f.level === "clear").length, 0);

/** Pure: the three counts from a headline handbook total and each live state's clear rows. */
export function threeCountsFrom(handbooks: number, rowsByState: Readonly<Record<string, number>>): ThreeCounts {
  const caIlRows = (rowsByState.CA ?? 0) + (rowsByState.IL ?? 0);
  const rows = Object.values(rowsByState).reduce((a, b) => a + b, 0);
  return { handbooks, rows, caIlRows, otherRows: rows - caIlRows };
}

export function loadThreeCounts(): ThreeCounts {
  const rowsByState: Record<string, number> = { CA: clearIn(loadAllResults()) };
  for (const code of OTHER_STATES.filter(isStateLive)) rowsByState[code] = clearIn(loadStateResults(code));
  return threeCountsFrom(totalHeadline(stateSummaries()).handbooksWithConflict, rowsByState);
}
