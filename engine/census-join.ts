// The census step of the public build (prompts/confirmed-claude-d.md, docs/CENSUS.md). Decided Nov 29, 2026 (option B):
// a finding is published as clear only when the engine says clear AND both blind census readers say "conflict". A clear
// finding on a census row without that becomes "possible" with CENSUS_NOTE. It is not hidden. A clear finding with no
// census row (a handbook read after the census was drawn) stays as the engine decided, and the build counts those.
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { labelsFromRows, parseCsv, type Answer, type KeyRow } from "@/scripts/census-lib";

/** Word for word messages/en.json findingNote.twoReaders, so lib/ui/i18n noteText shows the Spanish on /es. */
export const CENSUS_NOTE = "Two separate readers did not both agree this conflicts with the law. Treat it as a maybe.";

/** One handbook page under one rule: the place a census row and a raw finding share. */
export const placeKey = (docId: string, ruleId: string, page: number) => `${docId}\0${ruleId}\0${page}`;

export type CensusVerdicts = {
  /** Places of clear census rows that both readers call conflict. */
  confirmed: Set<string>;
  /** Places of clear census rows that are not "conflict" from both readers. */
  unconfirmed: Set<string>;
};

/** A published finding id is "<cds>:<docId>:<ruleId>:p<page>" (read from the end, so a cds with ":" still works). */
export function placeOfFindingId(id: string): string {
  const parts = id.split(":");
  const page = Number(parts.at(-1)?.replace(/^p/, ""));
  const ruleId = parts.at(-2);
  const docId = parts.at(-3);
  if (parts.length < 4 || !docId || !ruleId || !Number.isInteger(page) || page < 1) throw new Error(`census: cannot read finding id ${id}`);
  return placeKey(docId, ruleId, page);
}

/** Joins the private key (rows → finding ids) to both readers' answers. Pure: the caller reads the files. */
export function censusVerdicts(key: readonly KeyRow[], toLabelIds: ReadonlySet<string>, readerA: ReadonlyMap<string, Answer>, readerB: ReadonlyMap<string, Answer>): CensusVerdicts {
  const confirmed = new Set<string>();
  const unconfirmed = new Set<string>();
  for (const row of key) {
    if (!toLabelIds.has(row.id)) throw new Error(`census: key row ${row.id} is not in to-label.csv`);
    if (row.kind !== "clear") continue;
    const a = readerA.get(row.id);
    const b = readerB.get(row.id);
    if (!a || !b) throw new Error(`census: clear row ${row.id} is missing an answer from a reader`);
    const target = a === "conflict" && b === "conflict" ? confirmed : unconfirmed;
    for (const id of row.findingIds) target.add(placeOfFindingId(id));
  }
  // A place on both lists (two rows for one page, read differently) is not confirmed by both readers.
  for (const place of unconfirmed) confirmed.delete(place);
  return { confirmed, unconfirmed };
}

/** Whether a census row covers this finding's page (either answer). */
export function hasCensusRow(verdicts: CensusVerdicts, finding: { docId: string; ruleId: string; page: number }): boolean {
  const place = placeKey(finding.docId, finding.ruleId, finding.page);
  return verdicts.confirmed.has(place) || verdicts.unconfirmed.has(place);
}

type Leveled = {
  docId: string; ruleId: string; page: number; level: "clear" | "possible"; note?: string;
  alsoOnPage?: { quote: string; level: "clear" | "possible"; note?: string }[];
};

/**
 * Applies the rule to the deduplicated findings (one per page) before they are copied to schools. A demoted finding's
 * page is "possible" as a whole. Returns new objects only (inputs untouched) and
 * how many clear findings were demoted, kept as confirmed, or had no census row.
 */
export function applyCensus<T extends Leveled>(findings: readonly T[], verdicts: CensusVerdicts): { findings: T[]; demoted: number; confirmed: number; noRow: number } {
  let demoted = 0;
  let confirmed = 0;
  let noRow = 0;
  const out = findings.map((finding) => {
    if (finding.level !== "clear") return finding;
    const place = placeKey(finding.docId, finding.ruleId, finding.page);
    if (verdicts.unconfirmed.has(place)) {
      demoted += 1;
      // The whole page: another sentence the engine flagged on it (alsoOnPage) was not shown to the readers either. Each
      // sentence without its own reason carries the note, since the per-school merge (engine/decide onePerPage) may make
      // any of them the page's lead quote.
      const alsoOnPage = finding.alsoOnPage?.map((other) => ({ ...other, level: "possible" as const, note: other.note ?? CENSUS_NOTE }));
      return { ...finding, level: "possible" as const, note: CENSUS_NOTE, ...(alsoOnPage ? { alsoOnPage } : {}) };
    }
    if (verdicts.confirmed.has(place)) confirmed += 1;
    else noRow += 1;
    return finding;
  });
  return { findings: out, demoted, confirmed, noRow };
}

/**
 * The census files: the private key in <root DATA_DIR>/census/KEY-PRIVATE.json (a state folder DATA_DIR/states/<s> uses
 * its root's), the set and both label files in bench/census/live/. null when there is no key (a test's data folder):
 * then nothing changes. With a key, every file must be there, or the build stops instead of publishing unchecked.
 */
export function readCensusVerdicts(dataDir: string, benchDir = join(process.cwd(), "bench/census/live")): CensusVerdicts | null {
  const root = basename(dirname(dataDir)) === "states" ? dirname(dirname(dataDir)) : dataDir;
  const keyFile = join(root, "census", "KEY-PRIVATE.json");
  if (!existsSync(keyFile)) return null;
  const files = ["to-label.csv", "labels-claude.csv", "labels-codex.csv"].map((name) => join(benchDir, name));
  for (const file of files) if (!existsSync(file)) throw new Error(`census: ${file} is missing; the build will not publish clear findings without both readers.`);
  const key = (JSON.parse(readFileSync(keyFile, "utf8")) as { rows: KeyRow[] }).rows;
  const toLabelIds = new Set(parseCsv(readFileSync(files[0], "utf8")).map((row) => row.id));
  const keyIds = new Set(key.map((row) => row.id));
  for (const id of toLabelIds) if (!keyIds.has(id)) throw new Error(`census: to-label.csv row ${id} is not in the key`);
  const readerA = labelsFromRows(parseCsv(readFileSync(files[1], "utf8")), keyIds, files[1]);
  const readerB = labelsFromRows(parseCsv(readFileSync(files[2], "utf8")), keyIds, files[2]);
  return censusVerdicts(key, toLabelIds, readerA, readerB);
}
