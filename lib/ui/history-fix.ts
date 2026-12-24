// "Did they fix it?" on a school page and the /fixed page, read from public-data/live/history-fix (docs/HISTORY-FIX.md).
// Pure helpers plus the file loaders. Words: "still there", "not in a later saved copy", "added after the law",
// "can't tell". Never "fixed" as a claim: a saved copy shows what a file said that day, never why it changed.
import path from "node:path";
import { publicRoot, readOptional } from "@/lib/ui/data";
import {
  HistoryFixStateSchema,
  HistoryFixSummarySchema,
  type HistoryFixCounts,
  type HistoryFixOutcome,
  type HistoryFixReason,
  type HistoryFixRow,
  type HistoryFixState,
  type HistoryFixSummary,
} from "@/lib/schema/history-fix";

export type FixStateCode = HistoryFixState["state"];
export const FIX_STATES: readonly FixStateCode[] = ["CA", "IL"];
export const OUTCOMES: readonly HistoryFixOutcome[] = [
  "still-there",
  "removed",
  "added-after-law",
  "cant-tell",
];
export const REASONS: readonly HistoryFixReason[] = [
  "no-saved-copy",
  "none-readable",
  "never-in-a-readable-copy",
  "other-file",
];

export function loadFixState(code: FixStateCode): HistoryFixState | null {
  return readOptional(
    path.join(
      publicRoot(),
      "live",
      "history-fix",
      `${code.toLowerCase()}.json`,
    ),
    HistoryFixStateSchema,
  );
}

export function loadFixSummary(): HistoryFixSummary | null {
  return readOptional(
    path.join(publicRoot(), "live", "history-fix", "summary.json"),
    HistoryFixSummarySchema,
  );
}

/** One dated saved copy the block links to. `has` = the sentence is in it, word for word. */
export interface FixCopy {
  date: string;
  url: string;
  has: boolean;
}

export interface FixView {
  outcome: HistoryFixOutcome;
  reason: HistoryFixReason | null;
  /** The older copy and the newer copy the answer rests on; null when there is no such copy to show. */
  older: FixCopy | null;
  newer: FixCopy | null;
  quote: string;
  lawStart: string;
  copiesRead: number;
  /** The handbook link whose saved copies this answer counts. */
  linkUsed: string;
  /** still-there: an older readable copy did not have the sentence. */
  olderCopyLackedIt: boolean;
}

/** The readable saved copy from `date` with the given mark (the link the page shows), or null. */
function copyOn(
  row: HistoryFixRow,
  date: string | null,
  has: boolean,
): FixCopy | null {
  if (!date) return null;
  const mark = has ? "present" : "not present";
  const copy = row.copies.find((c) => c.date === date && c.mark === mark);
  return copy ? { date, url: copy.archiveUrl, has } : null;
}

/** Older and newer copy for each answer (docs/HISTORY-FIX.md, "The four answers"). */
export function fixView(row: HistoryFixRow): FixView {
  const base = {
    outcome: row.outcome,
    reason: row.reason,
    quote: row.quote,
    lawStart: row.lawStart,
    copiesRead: row.copiesRead,
    linkUsed: row.linkUsed,
    olderCopyLackedIt: row.olderCopyLackedIt,
  };
  switch (row.outcome) {
    case "still-there": {
      const newer = copyOn(row, row.newestReadableDate, true);
      // One readable copy: nothing older to compare with, so no "then" copy.
      const older =
        row.firstSeen && row.firstSeen !== row.newestReadableDate
          ? copyOn(row, row.firstSeen, true)
          : null;
      return { ...base, older, newer };
    }
    case "removed":
      return {
        ...base,
        older: copyOn(row, row.lastSeen, true),
        newer: copyOn(row, row.firstCopyWithout, false),
      };
    case "added-after-law":
      return {
        ...base,
        older: copyOn(row, row.lastCopyWithout, false),
        newer: copyOn(row, row.firstSeen, true),
      };
    case "cant-tell":
      // "other-file" copies are of a different file: what they say is no answer about this sentence's file.
      return { ...base, older: null, newer: null };
  }
}

/** The view for one published finding (its id or a former id), or null when the files don't cover it. */
export function fixForFinding(
  file: HistoryFixState | null,
  finding: { id: string; formerIds?: readonly string[] },
): FixView | null {
  if (!file) return null;
  const hit = [finding.id, ...(finding.formerIds ?? [])]
    .map((id) => file.byFinding[id])
    .find(Boolean);
  if (!hit) return null;
  const row = file.rows.find((r) => r.id === hit.rowId);
  return row ? fixView(row) : null;
}

/** The same address, ignoring a trailing slash, a "?..." and a "#...". */
const bareLink = (url: string): string => url.replace(/[?#].*$/, "").replace(/\/+$/, "");

/**
 * True when the saved-copies list under a finding is of another handbook link than this box counts (a district can post
 * one handbook as a PDF and as a web page). Then both say which link they count, so "one copy" and "24 copies" don't clash.
 */
export function countsAnotherLink(view: FixView, history: { sourceUrl: string }): boolean {
  return bareLink(view.linkUsed) !== bareLink(history.sourceUrl);
}

const zero = (): Record<HistoryFixOutcome, number> => ({
  "still-there": 0,
  removed: 0,
  "added-after-law": 0,
  "cant-tell": 0,
});

/** Counts recomputed from the rows themselves (the /fixed page shows these; a test checks them against summary.json). */
export function countsFromRows(file: HistoryFixState): HistoryFixCounts {
  const findingRows = file.rows.filter((r) => r.kind === "finding");
  const rows = zero();
  for (const r of findingRows) rows[r.outcome] += 1;
  const findings = zero();
  const cantTellFindingsBy: Record<HistoryFixReason, number> = {
    "no-saved-copy": 0,
    "none-readable": 0,
    "never-in-a-readable-copy": 0,
    "other-file": 0,
  };
  const byId = new Map(file.rows.map((r) => [r.id, r]));
  for (const { rowId, outcome } of Object.values(file.byFinding)) {
    findings[outcome] += 1;
    const reason = byId.get(rowId)?.reason;
    if (outcome === "cant-tell" && reason) cantTellFindingsBy[reason] += 1;
  }
  const repealedRuleRows = zero();
  for (const r of file.rows.filter((x) => x.kind === "repealed-rule"))
    repealedRuleRows[r.outcome] += 1;
  return { rows, findings, cantTellFindingsBy, repealedRuleRows };
}

export function addCounts(
  a: HistoryFixCounts,
  b: HistoryFixCounts,
): HistoryFixCounts {
  const add = <K extends string>(x: Record<K, number>, y: Record<K, number>) =>
    Object.fromEntries(
      Object.keys(x).map((k) => [k, x[k as K] + y[k as K]]),
    ) as Record<K, number>;
  return {
    rows: add(a.rows, b.rows),
    findings: add(a.findings, b.findings),
    cantTellFindingsBy: add(a.cantTellFindingsBy, b.cantTellFindingsBy),
    repealedRuleRows: add(a.repealedRuleRows, b.repealedRuleRows),
  };
}

/** One school whose flagged sentence is not in a later saved copy (outcome "removed"), with both dates. */
export interface RemovedEntry {
  state: FixStateCode;
  schoolId: string;
  findingId: string;
  ruleId: string;
  quote: string;
  older: FixCopy;
  newer: FixCopy;
}

/** Every school (one entry per published finding) whose row says "removed", oldest change first. */
export function removedEntries(file: HistoryFixState): RemovedEntry[] {
  const out: RemovedEntry[] = [];
  for (const row of file.rows) {
    if (row.kind !== "finding" || row.outcome !== "removed") continue;
    const view = fixView(row);
    if (!view.older || !view.newer) continue;
    for (const findingId of row.findingIds) {
      out.push({
        state: row.state,
        schoolId: findingId.split(":")[0],
        findingId,
        ruleId: row.ruleId,
        quote: row.quote,
        older: view.older,
        newer: view.newer,
      });
    }
  }
  return out.sort(
    (a, b) =>
      a.newer.date.localeCompare(b.newer.date) ||
      a.schoolId.localeCompare(b.schoolId),
  );
}

/** "Still there" finding rows that rest on a single readable saved copy (the page says so out loud). */
export function singleCopyStillThere(file: HistoryFixState): {
  rows: number;
  of: number;
} {
  const still = file.rows.filter(
    (r) => r.kind === "finding" && r.outcome === "still-there",
  );
  return {
    rows: still.filter((r) => r.copiesRead === 1).length,
    of: still.length,
  };
}
