// "Did schools fix it?": turns the time machine's checked copies into one answer per flagged sentence, per state.
// Pure functions: the caller reads the files (scripts/history-fix.ts). No network, no AI.
import {
  HistoryFixStateSchema,
  HistoryFixSummarySchema,
  type HistoryFixCounts,
  type HistoryFixOutcome,
  type HistoryFixReason,
  type HistoryFixRow,
  type HistoryFixState,
  type HistoryFixSummary,
  type HistoryCopy,
} from "@/lib/schema";
import type { HistoryTarget } from "@/pipeline/history/targets";
import { classifyCopies } from "./classify";

export type CheckedRow = { copies: HistoryCopy[]; copiesSaved: number; linkUsed: string; otherLink: boolean };
export type StateCode = HistoryFixRow["state"];
export const STATES: readonly StateCode[] = ["CA", "IL"];
const OUTCOMES: readonly HistoryFixOutcome[] = ["still-there", "removed", "added-after-law", "cant-tell"];
const REASONS: readonly HistoryFixReason[] = ["no-saved-copy", "none-readable", "never-in-a-readable-copy", "other-file"];

export const METHOD =
  "Each flagged sentence is looked up word for word in up to five dated copies of the same handbook link that the Internet Archive saved " +
  "(oldest, last before the law, first after, one from the middle, newest). No AI. A copy that could not be read never counts as there or gone. " +
  "If the Archive has no readable copy of that exact link, we do not borrow the school's other file: the answer is can't tell. " +
  "We never say a school fixed anything: we only say whether the sentence is in an older or newer saved copy.";

const zero = (): Record<HistoryFixOutcome, number> => ({ "still-there": 0, removed: 0, "added-after-law": 0, "cant-tell": 0 });

export function rowOf(t: HistoryTarget, c: CheckedRow, checkedAt: string): HistoryFixRow {
  const found = classifyCopies(c.copies, c.copiesSaved, t.lawStart);
  // The Archive had no readable copy of this exact link, so the time machine read the school's other handbook file.
  // What that file says (older year, landing page) is not an answer about this sentence's file: keep the facts, but can't tell.
  const k = c.otherLink && found.outcome !== "cant-tell" ? { ...found, outcome: "cant-tell" as const, reason: "other-file" as const } : found;
  return {
    id: t.id, kind: t.kind, state: t.state, ruleId: t.ruleId, docId: t.docId, page: t.page, quote: t.quote,
    sourceUrl: t.sourceUrl, linkUsed: c.linkUsed, otherLink: c.otherLink, findingIds: [...t.findingIds].sort(), lawStart: t.lawStart,
    ...k,
    copiesSaved: c.copiesSaved,
    copies: [...c.copies].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).map(({ date, archiveUrl, mark }) => ({ date, archiveUrl, mark })),
    checkedAt,
  };
}

export function countsOf(rows: readonly HistoryFixRow[]): HistoryFixCounts {
  const finding = rows.filter((r) => r.kind === "finding");
  const tally = (list: readonly HistoryFixRow[], weight: (r: HistoryFixRow) => number): Record<HistoryFixOutcome, number> =>
    list.reduce((acc, r) => ({ ...acc, [r.outcome]: acc[r.outcome] + weight(r) }), zero());
  const reasons = Object.fromEntries(REASONS.map((x) => [x, 0])) as Record<HistoryFixReason, number>;
  const cantTellFindingsBy = finding
    .filter((r) => r.reason !== null)
    .reduce((acc, r) => ({ ...acc, [r.reason as HistoryFixReason]: acc[r.reason as HistoryFixReason] + r.findingIds.length }), reasons);
  return {
    rows: tally(finding, () => 1),
    findings: tally(finding, (r) => r.findingIds.length),
    cantTellFindingsBy,
    repealedRuleRows: tally(rows.filter((r) => r.kind === "repealed-rule"), () => 1),
  };
}

const sum = (a: Record<string, number>, b: Record<string, number>): Record<string, number> =>
  Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + b[k]]));

export function addCounts(a: HistoryFixCounts, b: HistoryFixCounts): HistoryFixCounts {
  return {
    rows: sum(a.rows, b.rows) as HistoryFixCounts["rows"],
    findings: sum(a.findings, b.findings) as HistoryFixCounts["findings"],
    cantTellFindingsBy: sum(a.cantTellFindingsBy, b.cantTellFindingsBy) as HistoryFixCounts["cantTellFindingsBy"],
    repealedRuleRows: sum(a.repealedRuleRows, b.repealedRuleRows) as HistoryFixCounts["repealedRuleRows"],
  };
}

export function buildHistoryFix(
  targets: readonly HistoryTarget[],
  checks: Readonly<Record<string, CheckedRow>>,
  checkedAt: string,
  statesNotCovered: readonly string[],
): { states: HistoryFixState[]; summary: HistoryFixSummary } {
  const missing = targets.filter((t) => !checks[t.id]);
  if (missing.length) throw new Error(`${missing.length} rows have no checked copies yet — run: npx tsx scripts/history.ts cdx && npx tsx scripts/history.ts check`);
  const rows = targets.map((t) => rowOf(t, checks[t.id], checkedAt));
  const states = STATES.map((state) => {
    const mine = rows.filter((r) => r.state === state).sort((a, b) => a.id.localeCompare(b.id));
    const byFinding = Object.fromEntries(
      mine.flatMap((r) => r.findingIds.map((id) => [id, { rowId: r.id, outcome: r.outcome }] as const)).sort(([a], [b]) => a.localeCompare(b)),
    );
    return HistoryFixStateSchema.parse({ state, generatedAt: checkedAt, counts: countsOf(mine), byFinding, rows: mine });
  });
  const total = states.map((s) => s.counts).reduce(addCounts);
  const summary = HistoryFixSummarySchema.parse({
    generatedAt: checkedAt,
    counts: total,
    byState: Object.fromEntries(states.map((s) => [s.state, s.counts])),
    statesNotCovered: [...statesNotCovered],
    method: METHOD,
  });
  return { states, summary };
}

export const OUTCOME_LIST = OUTCOMES;
