// "How this was checked" on a finding (public-data/live/logic/*.json, docs/LOGIC.md "Six lines for the design lane").
// Only the fields the panel shows are read. A panel only where today's decision AND the logic check both say clear and
// the second checker agreed: no panel where the two paths differ. Never "proof", "proved" or "guaranteed".
import { z } from "zod";
import { gradeRank } from "@/lib/ui/laws";

export const LogicCheckSchema = z.object({
  findingId: z.string(),
  findingIds: z.array(z.string()),
  cardId: z.string(),
  lawFile: z.string(),
  lawHash: z.string(),
  page: z.number().int(),
  verdict: z.enum(["clear", "possible", "none"]),
  todaysDecision: z.enum(["clear", "possible", "none"]),
  solverAgrees: z.boolean(),
  testCase: z
    .object({
      grade: z.string(),
      whatHappened: z.string(),
      handbookSays: z.string(),
      handbookWords: z.string(),
      lawSays: z.string(),
      lawWords: z.array(z.string()),
      assumptions: z.array(z.string()),
    })
    .nullable(),
  defender: z.object({
    asked: z.boolean(),
    searchedPages: z.array(z.number().int()),
    returned: z.array(z.object({ words: z.string(), page: z.number().int() })),
    note: z.string().nullable().optional(),
  }),
});
export type LogicCheck = z.infer<typeof LogicCheckSchema>;

export interface HowChecked {
  /** The id the replay command takes (the check file's own finding id). */
  replayId: string;
  page: number;
  handbookWords: string;
  lawWords: string[];
  whatHappened: string;
  handbookSays: string;
  assumptions: string[];
  pagesSearched: number[];
  wordsFound: { words: string; page: number }[];
}

/**
 * Does the school teach the made-up student's grade ("TK", "kindergarten", "grade 3" from engine/logic/vocab gradeName)?
 * True when either side can't be read, so an odd grade never hides a panel by itself.
 */
export function schoolHasCaseGrade(caseGrade: string, school: { gradeLow: string; gradeHigh: string }): boolean {
  const named = /^grade (\d{1,2})$/.exec(caseGrade);
  const grade = caseGrade === "TK" || caseGrade === "kindergarten" ? 0 : named ? Number(named[1]) : NaN;
  const [low, high] = [gradeRank(school.gradeLow), gradeRank(school.gradeHigh)];
  if (![grade, low, high].every(Number.isFinite)) return true;
  return grade >= low && grade <= high;
}

/**
 * The panel for a published finding, or null (not clear today, no check file, the paths differ, or no test case).
 * With a school: also null when the test case's student is in a grade the school doesn't have. One check is shared by
 * every school that uses the same handbook passage, so its case can take a grade from another school (review B8:
 * "takes grade 3" on a grade 5–12 page). The finding's level still shows; only the walk-through is left out.
 */
export function howChecked(
  checks: readonly LogicCheck[],
  finding: { id: string; formerIds?: readonly string[]; level: string; status: string; quote?: string },
  school?: { gradeLow: string; gradeHigh: string },
): HowChecked | null {
  if (finding.level !== "clear" || finding.status !== "open") return null;
  const ids = new Set([finding.id, ...(finding.formerIds ?? [])]);
  const check = checks.find((c) => c.findingIds.some((id) => ids.has(id)) || ids.has(c.findingId));
  if (!check || check.verdict !== "clear" || check.todaysDecision !== "clear" || !check.solverAgrees) return null;
  if (!check.testCase) return null;
  if (school && !schoolHasCaseGrade(check.testCase.grade, school)) return null;
  return {
    replayId: check.findingId,
    page: check.page,
    // The whole handbook sentence when it holds the checked words: a trimmed quote can look cut to sound worse.
    handbookWords:
      finding.quote && finding.quote.includes(check.testCase.handbookWords) ? finding.quote : check.testCase.handbookWords,
    lawWords: check.testCase.lawWords,
    whatHappened: check.testCase.whatHappened,
    handbookSays: check.testCase.handbookSays,
    assumptions: check.testCase.assumptions,
    pagesSearched: check.defender.searchedPages,
    wordsFound: check.defender.returned.map((r) => ({ words: r.words, page: r.page })),
  };
}

/**
 * Only the check files built on today's law text: the file's lawHash must equal the hash of the law file its logic rule
 * reads now (by card id). A check made against older law words is not repeatable today, so it shows no panel.
 */
export function withCurrentLaw(checks: readonly LogicCheck[], lawHashByCard: ReadonlyMap<string, string>): LogicCheck[] {
  return checks.filter((c) => {
    const today = lawHashByCard.get(c.cardId);
    return today !== undefined && today === c.lawHash;
  });
}

/** "1–85" for a run of pages, "3, 5, 9–12" otherwise. */
export function pageRanges(pages: readonly number[]): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(i === j ? `${sorted[i]}` : `${sorted[i]}–${sorted[j]}`);
    i = j + 1;
  }
  return parts.join(", ");
}

/**
 * The published findings that get the panel (for /how-we-check, the handoff and the tests). With `schoolOf`, each
 * finding is counted the way its school page shows it (no panel when the case's grade isn't one the school has).
 */
export function findingsWithPanel(
  checks: readonly LogicCheck[],
  findings: readonly { id: string; cds?: string; formerIds?: readonly string[]; level: string; status: string }[],
  schoolOf?: (cds: string) => { gradeLow: string; gradeHigh: string } | undefined,
): number {
  return findings.filter((f) => howChecked(checks, f, f.cds && schoolOf ? schoolOf(f.cds) : undefined) !== null).length;
}

export interface TwoWaysRow {
  set: string;
  key: string;
  /** "clear right / clear calls (range) · conflicts caught (range) · false flags", as the report writes it. */
  today: string;
  logic: string;
}

/**
 * The hidden-passage table from bench/logic/REPORT.md (generated by `npx tsx scripts/logic.ts report`): today's
 * decision against the logic check (its last column, "+ defender"), for both answer keys. Read, never typed.
 */
export function twoWaysTable(report: string | null): TwoWaysRow[] {
  if (!report) return [];
  const start = report.indexOf("## Hidden passages against both answer keys");
  if (start < 0) return [];
  const rows: TwoWaysRow[] = [];
  for (const line of report.slice(start).split("\n").slice(1)) {
    if (line.startsWith("## ")) break;
    if (!line.startsWith("|") || line.startsWith("|---") || line.startsWith("| set")) continue;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length < 8) continue;
    rows.push({ set: cells[0], key: cells[1], today: cells[4], logic: cells[7] });
  }
  return rows;
}

/** docs/LOGIC.md's "Where it is worse, plainly:" sentences, in full (bold markers removed). */
export function whereWorse(doc: string | null): string[] {
  if (!doc) return [];
  const start = doc.indexOf("Where it is worse, plainly:");
  if (start < 0) return [];
  const out: string[] = [];
  for (const line of doc.slice(start).split("\n").slice(1)) {
    if (line.trim() === "") {
      if (out.length > 0) break;
      continue;
    }
    if (!line.startsWith("- ")) break;
    out.push(line.slice(2).replace(/\*\*/g, ""));
  }
  return out;
}

/**
 * The both-must-agree counts compare against "today's" findings as they were when consensus.json was built. Show them
 * only when that file is at least as new as every findings index it counts; an older file would print stale numbers.
 */
export function consensusIsCurrent(consensusGeneratedAt: string, indexGeneratedAt: readonly (string | undefined)[]): boolean {
  const built = Date.parse(consensusGeneratedAt);
  if (Number.isNaN(built)) return false;
  return indexGeneratedAt.every((at) => at === undefined || Date.parse(at) <= built);
}
