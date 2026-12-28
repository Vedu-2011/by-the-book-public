// Pure builders for the research dataset: no files, no network. build.ts loads the published data and writes the files.
// Rules that mirror the public API (lib/api/data.ts): a finding counts only when it is not hidden, its handbook file
// is listed in the same result, and its rule card is switched on. That is why the row counts equal /api/v1/stats.
import type { Finding, RuleCard, School, SchoolResult } from "@/lib/schema";

export const DATASET_VERSION = "1.2.5";
/** The day this version was released. Bump it together with DATASET_VERSION; CITATION.cff and MANIFEST.json both take it from here. */
export const RELEASE_DATE = "2026-12-28";
/** Older zips the site still serves, so a link someone saved keeps giving the same bytes. Never rebuilt: the SHA-256 is pinned here. */
export const EARLIER_ZIPS = [
  { version: "1.2.3", released: "2026-12-25", sha256: "a586507b39abf90135983b1e4008eaeae005cef5f5ae90727158a0c888234769" },
  { version: "1.2.4", released: "2026-12-28", sha256: "f58e5bd1c32eafa781f7d230dbfa3598323637ad8ebb5a76e3c78c8e2b0bf2e4" },
] as const;
export const SITE = "https://getbythebook.vercel.app";

export type StateCode = "CA" | "IL" | "MN" | "OK";
export type ReaderAgreement = "both_confirmed" | "readers_disagreed" | "not_second_read";

/** The note the build writes on a finding that two separate AI readers did not both confirm (messages/en.json findingNote.twoReaders). */
export const TWO_READERS_NOTE = "Two separate readers did not both agree this conflicts with the law. Treat it as a maybe.";

export const FINDING_COLUMNS = [
  "dataset_version", "state", "school_id", "school_name", "district", "county", "city", "grade_low", "grade_high", "charter",
  "finding_id", "rule_id", "law_citation", "law_url", "level", "status", "reader_agreement", "quote", "page",
  "handbook_url", "handbook_title", "handbook_year", "handbook_scope", "saved_copy_id", "read_date", "first_seen", "last_seen",
  "checked_by_person", "proof_page_url", "note",
] as const;

export const PANEL_COLUMNS = [
  "dataset_version", "state", "school_id", "school_name", "district", "county", "city", "grade_low", "grade_high", "charter",
  "rule_id", "law_citation", "handbook_state", "level", "findings_clear", "findings_possible", "read_date",
] as const;

export type FindingRow = Record<(typeof FINDING_COLUMNS)[number], string | number | boolean>;
export type PanelRow = Record<(typeof PANEL_COLUMNS)[number], string | number | boolean>;

type SchoolLike = Pick<School, "name" | "district" | "county" | "city" | "gradeLow" | "gradeHigh" | "charter"> & { cds: string };
type RuleLike = Pick<RuleCard, "id" | "law">;

export interface StateInput {
  state: StateCode;
  schools: readonly SchoolLike[];
  results: readonly SchoolResult[];
  rules: readonly RuleLike[];
}

/** Proof page of a school on the site (the page that shows the quote, the file link and the law text). */
export function proofUrl(state: StateCode, schoolId: string): string {
  const base = state === "CA" ? "school" : `${state.toLowerCase()}/school`;
  return `${SITE}/${base}/${encodeURIComponent(schoolId)}`;
}

export function readerAgreement(finding: Pick<Finding, "level" | "note">): ReaderAgreement {
  if (finding.note === TWO_READERS_NOTE) return "readers_disagreed";
  return finding.level === "clear" ? "both_confirmed" : "not_second_read";
}

function schoolColumns(school: SchoolLike | undefined) {
  return {
    school_name: school?.name ?? "",
    district: school?.district ?? "",
    county: school?.county ?? "",
    city: school?.city ?? "",
    grade_low: school?.gradeLow ?? "",
    grade_high: school?.gradeHigh ?? "",
    charter: school?.charter ?? false,
  };
}

export function findingRows(input: StateInput): FindingRow[] {
  const schools = new Map(input.schools.map((s) => [s.cds, s]));
  const rules = new Map(input.rules.map((r) => [r.id, r]));
  const rows: FindingRow[] = [];
  for (const result of input.results) {
    for (const f of result.findings) {
      if (f.status === "hidden") continue;
      const doc = result.docs.find((d) => d.id === f.docId);
      const rule = rules.get(f.ruleId);
      if (!doc || !rule) continue;
      rows.push({
        dataset_version: DATASET_VERSION,
        state: input.state,
        school_id: f.cds,
        ...schoolColumns(schools.get(f.cds)),
        finding_id: f.id,
        rule_id: f.ruleId,
        law_citation: rule.law.cite,
        law_url: rule.law.url,
        level: f.level,
        status: f.status,
        reader_agreement: readerAgreement(f),
        quote: f.quote,
        page: f.page,
        handbook_url: f.sourceUrl || doc.url,
        handbook_title: doc.title,
        handbook_year: f.handbookYear ?? f.schoolYear ?? doc.schoolYear ?? "",
        handbook_scope: doc.scope,
        saved_copy_id: doc.id,
        read_date: (f.lastChecked ?? doc.fetchedAt).slice(0, 10),
        first_seen: f.firstSeen.slice(0, 10),
        last_seen: f.lastSeen.slice(0, 10),
        checked_by_person: f.humanChecked,
        proof_page_url: proofUrl(input.state, f.cds),
        note: f.note ?? "",
      });
    }
  }
  return rows.sort((a, b) => String(a.finding_id).localeCompare(String(b.finding_id)));
}

/**
 * One row per school whose handbook we could read × each law that is switched on for the state. `level` is the strongest
 * visible finding ("clear" > "possible") or "none". Schools with no handbook, or one we could not read, are left out:
 * "none" means "we read it and found nothing", never "we could not look".
 */
export function panelRows(input: StateInput): PanelRow[] {
  const schools = new Map(input.schools.map((s) => [s.cds, s]));
  const rows: PanelRow[] = [];
  for (const result of input.results) {
    if (result.state !== "findings" && result.state !== "none_found") continue;
    const readDates = result.docs.map((d) => d.fetchedAt.slice(0, 10)).sort();
    for (const rule of input.rules) {
      const mine = result.findings.filter((f) => f.status !== "hidden" && f.ruleId === rule.id && result.docs.some((d) => d.id === f.docId));
      const clear = mine.filter((f) => f.level === "clear").length;
      const possible = mine.filter((f) => f.level === "possible").length;
      rows.push({
        dataset_version: DATASET_VERSION,
        state: input.state,
        school_id: result.cds,
        ...schoolColumns(schools.get(result.cds)),
        rule_id: rule.id,
        law_citation: rule.law.cite,
        handbook_state: result.state,
        level: clear > 0 ? "clear" : possible > 0 ? "possible" : "none",
        findings_clear: clear,
        findings_possible: possible,
        read_date: readDates.at(-1) ?? result.checkedAt.slice(0, 10),
      });
    }
  }
  return rows.sort((a, b) => `${a.school_id}|${a.rule_id}`.localeCompare(`${b.school_id}|${b.rule_id}`));
}

/** Quotes a CSV cell. A cell that starts like a spreadsheet formula gets a leading apostrophe (same rule as lib/ui/csv.ts). */
export function csvCell(value: string | number | boolean): string {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv<K extends string>(columns: readonly K[], rows: readonly Record<K, string | number | boolean>[]): string {
  const lines = [columns.join(",")];
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c])).join(","));
  return `${lines.join("\n")}\n`;
}

/** A small CSV reader (quoted cells with commas, LF or CRLF line ends). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
