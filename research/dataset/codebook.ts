// The codebook: every column of every research file, written once. build.ts turns it into CODEBOOK.md and the
// /data/codebook page renders the same object, so the two can never drift apart. Pure data, safe anywhere.
import { FINDING_COLUMNS, PANEL_COLUMNS } from "./rows";
import { ALL_FINDING_COLUMNS, HANDBOOK_COLUMNS, LAW_COLUMNS, READER_MODEL } from "./tables";
import { STATE_LAW_COLUMNS, STATE_LAW_DOCS, STATE_LAW_FILE, STATE_LAW_NOTE } from "./state-laws";

export type ColumnType = "string" | "integer" | "decimal" | "boolean" | "date";

export interface ColumnDoc {
  type: ColumnType;
  meaning: string;
  allowed: string;
  missing: string;
}

const NEVER = "Never empty.";
const UNKNOWN = "Empty when the source does not give it.";

const KEY_DOC = (n: 1 | 2): Record<string, ColumnDoc> => ({
  [`key${n}_id`]: { type: "string", meaning: `Name of AI answer key ${n} used in the law's accuracy test (labelled the same passages the engine read).`, allowed: "For example `planner`, `codex`, `claude`.", missing: "Empty when the law has no accuracy test yet." },
  [`key${n}_decided`]: { type: "integer", meaning: `Hidden-set passages where key ${n} gave a yes/no answer (not "can't tell").`, allowed: "0 or more.", missing: "Empty when the law has no accuracy test yet." },
  [`key${n}_clear_calls`]: { type: "integer", meaning: `Of those, passages the engine called \`clear\`.`, allowed: "0 or more.", missing: "Empty when the law has no accuracy test yet." },
  [`key${n}_clear_correct`]: { type: "integer", meaning: `Of the engine's \`clear\` calls, how many key ${n} also called a conflict.`, allowed: `0 to key${n}_clear_calls.`, missing: "Empty when the law has no accuracy test yet." },
  [`key${n}_clear_precision`]: { type: "decimal", meaning: `key${n}_clear_correct ÷ key${n}_clear_calls, rounded to 4 places.`, allowed: "0 to 1.", missing: "Empty when the law has no accuracy test yet, or the engine made no clear call." },
});

export const COLUMNS: Record<string, ColumnDoc> = {
  dataset_version: { type: "string", meaning: "Version of this dataset release.", allowed: "Semantic version, e.g. `1.2.0`.", missing: NEVER },
  state: { type: "string", meaning: "US state (two-letter code).", allowed: "`CA`, `IL`, `MN`, `OK`.", missing: NEVER },
  nces_school_id: { type: "string", meaning: "NCES school id (12 digits): the federal id used by the Common Core of Data. Kept as text so leading zeros survive.", allowed: "12 digits.", missing: "Empty when the state file gives none. Oklahoma's school file has no NCES ids, so Oklahoma rows are always empty." },
  nces_district_id: { type: "string", meaning: "NCES district (LEA) id: the first 7 digits of the NCES school id (California: the CDE file's NCESDist).", allowed: "7 digits.", missing: "Empty when not known (always for Oklahoma)." },
  state_school_id: { type: "string", meaning: "The state's own school id: California CDS (14 digits), Illinois RCDTS (15 digits), Minnesota (14 digits), Oklahoma OSDE (e.g. `01-C019:105`). Minnesota ids look like California's: always read it with `state`.", allowed: "Text, unique within a state.", missing: NEVER },
  school_id: { type: "string", meaning: "Same as `state_school_id` (name used in the per-state files).", allowed: "Text, unique within a state.", missing: NEVER },
  school_name: { type: "string", meaning: "School name from the state's public school file.", allowed: "Text.", missing: UNKNOWN },
  district_name: { type: "string", meaning: "District name from the state's public school file.", allowed: "Text.", missing: UNKNOWN },
  district: { type: "string", meaning: "Same as `district_name` (per-state files).", allowed: "Text.", missing: UNKNOWN },
  county: { type: "string", meaning: "County from the state file.", allowed: "Text.", missing: UNKNOWN },
  city: { type: "string", meaning: "City from the state file.", allowed: "Text.", missing: UNKNOWN },
  grade_span: { type: "string", meaning: "Lowest and highest grade the school serves, as in the state file, joined by `-`.", allowed: "For example `K-5`, `6-8`, `PK-12`, `EC-6`.", missing: UNKNOWN },
  grade_low: { type: "string", meaning: "Lowest grade the school serves, as in the state file.", allowed: "For example `PK`, `K`, `1`…`12`.", missing: UNKNOWN },
  grade_high: { type: "string", meaning: "Highest grade the school serves, as in the state file.", allowed: "For example `5`, `8`, `12`.", missing: UNKNOWN },
  charter: { type: "boolean", meaning: "The state file marks the school a charter.", allowed: "`true`, `false`.", missing: NEVER },
  handbook_id: { type: "string", meaning: "First 16 hex characters of the SHA-256 of the handbook file we saved. Two rows with the same id came from byte-identical files. Count distinct ids to count handbook files.", allowed: "16 hex characters.", missing: NEVER },
  saved_copy_id: { type: "string", meaning: "Same as `handbook_id` (per-state files).", allowed: "16 hex characters.", missing: NEVER },
  handbook_scope: { type: "string", meaning: "Whose file it is. A district file is shared by its schools, so one file can appear on many rows.", allowed: "`school`, `district`.", missing: NEVER },
  school_year: { type: "string", meaning: "School year the handbook is for, read from its title, link or text.", allowed: "`YYYY-YY`, e.g. `2026-27`.", missing: "Empty when the file does not say." },
  handbook_year: { type: "string", meaning: "Same as `school_year` (per-state files).", allowed: "`YYYY-YY`.", missing: "Empty when the file does not say." },
  pages: { type: "integer", meaning: "Pages in the saved file. For Word and web files a page is a part of about 3,000 characters.", allowed: "0 or more.", missing: NEVER },
  handbook_url: { type: "string", meaning: "The school's or district's own link to the file. Schools can change or remove it: check before you quote.", allowed: "`http(s)://` URL.", missing: NEVER },
  handbook_title: { type: "string", meaning: "The file's title as read.", allowed: "Text.", missing: "Empty when the file has no title." },
  archive_url: { type: "string", meaning: "Newest Internet Archive (Wayback Machine) copy of the same link that we found and checked.", allowed: "`https://web.archive.org/web/<timestamp>/<link>`.", missing: "Empty when we have not looked up or found a saved copy (most rows). Empty never means the file was not archived." },
  read_date: { type: "date", meaning: "Day we downloaded and read the file (for a finding: the last day we re-read it).", allowed: "`YYYY-MM-DD`.", missing: NEVER },
  laws_checked: { type: "string", meaning: "Laws (`rule_id`s) the engine applies to this handbook at this school: the law covers the school's grades (and charters), and the handbook's school year is not before the law's first school year. A handbook with no year is checked. Finer grade rules inside a law (e.g. California 48900(k) grade bands) can narrow it further.", allowed: "`rule_id`s joined by `;`.", missing: "Empty when no published law applies (e.g. a high school in a state whose only law covers grades K-5)." },
  findings_clear: { type: "integer", meaning: "Visible `clear` findings in this row's school and handbook (handbooks.csv) or school and law (panel files).", allowed: "0 or more.", missing: NEVER },
  findings_possible: { type: "integer", meaning: "Visible `possible` findings in this row's school and handbook (handbooks.csv) or school and law (panel files).", allowed: "0 or more.", missing: NEVER },
  finding_id: { type: "string", meaning: "Stable finding id: `<state_school_id>:<handbook_id>:<rule_id>:p<page>`. Unique within a state.", allowed: "Text.", missing: NEVER },
  page: { type: "integer", meaning: "Page of the saved file where the quote is.", allowed: "1 or more.", missing: NEVER },
  quote: { type: "string", meaning: "The flagged sentence plus a little context, at most 60 words. E-mail addresses and phone numbers are rejected before publishing.", allowed: "Text.", missing: NEVER },
  law_citation: { type: "string", meaning: "The law's citation as shown on the site.", allowed: "Text.", missing: NEVER },
  citation: { type: "string", meaning: "Same as `law_citation` (laws.csv).", allowed: "Text.", missing: NEVER },
  law_url: { type: "string", meaning: "Official source of the law text.", allowed: "`https://` URL.", missing: NEVER },
  rule_id: { type: "string", meaning: "The law card the engine used. Join to laws.csv.", allowed: "`recess-punishment`, `defiance-suspension` (CA), `il-recess`, `mn-recess`, `ok-recess`.", missing: NEVER },
  decision: { type: "string", meaning: "`clear` = the AI reader said conflict, every code check passed, and (for clear) two more AI readers confirmed it. `possible` = a maybe: show it, do not count it as a finding. Handbooks read with no finding have no row here (see handbooks.csv).", allowed: "`clear`, `possible`.", missing: NEVER },
  level: { type: "string", meaning: "Findings files: same as `decision`. Panel files: the strongest visible finding for that school and law, or `none`.", allowed: "`clear`, `possible`, `none` (panel only).", missing: NEVER },
  status: { type: "string", meaning: "`open` = still in the newest copy we read. `fixed` = a newer copy no longer has the sentence. Hidden findings are never published.", allowed: "`open`, `fixed`.", missing: NEVER },
  engine_version: { type: "string", meaning: `Publish date of the state's results and the AI reader model: \`<YYYY-MM-DD>/${READER_MODEL}\`. The code rules are the repository at that date.`, allowed: "`YYYY-MM-DD/<model>`.", missing: NEVER },
  reader_agreement: { type: "string", meaning: "`both_confirmed` = two separate AI readers who did not see the engine's answer both said conflict (every `clear` row). `readers_disagreed` = the engine said clear but the two readers did not both agree, so it was lowered to `possible`. `not_second_read` = a `possible` row the second readers were not asked about.", allowed: "`both_confirmed`, `readers_disagreed`, `not_second_read`.", missing: NEVER },
  checked_by_person: { type: "boolean", meaning: "A person has checked this finding by hand.", allowed: "`true`, `false`.", missing: NEVER },
  first_seen: { type: "date", meaning: "First day the sentence was seen.", allowed: "`YYYY-MM-DD`.", missing: NEVER },
  last_seen: { type: "date", meaning: "Last day the sentence was seen.", allowed: "`YYYY-MM-DD`.", missing: NEVER },
  proof_page_url: { type: "string", meaning: "The school's page on the site, with the quote, the file link and the law text.", allowed: "`https://` URL.", missing: NEVER },
  note: { type: "string", meaning: "Plain-words reason a finding is only `possible`.", allowed: "Text.", missing: "Empty when there is no note." },
  handbook_state: { type: "string", meaning: "What we found for the school. Schools with no handbook, or one we could not read, are left out of the panel.", allowed: "`findings`, `none_found`.", missing: NEVER },
  effective_date: { type: "date", meaning: "Day the law took effect, when the law names a calendar day.", allowed: "`YYYY-MM-DD`.", missing: "Empty when the law names a school year instead (see `first_school_year`)." },
  first_school_year: { type: "string", meaning: "First school year whose handbooks the engine checks against this law. Older handbooks are not checked against it.", allowed: "`YYYY-YY`.", missing: NEVER },
  grades: { type: "string", meaning: "Grades the law covers, as the rule card reads it.", allowed: "For example `K-5`, `K-8`, `PK-12`.", missing: NEVER },
  charters: { type: "boolean", meaning: "The law covers charter schools.", allowed: "`true`, `false`.", missing: NEVER },
  type: { type: "string", meaning: "What the engine checks: `conflict` = flags handbook text that appears to conflict with the law.", allowed: "`conflict`.", missing: NEVER },
  recess_law_type: { type: "string", meaning: "For recess laws, the kind of law in the 50-state list (data/laws/recess-withholding-states.csv): BAN = may not take recess away as punishment (with listed exceptions); LIMIT = allowed only within limits, or schools must discourage it; POLICY_ONLY = the state requires recess or a district policy, but does not limit taking recess away; NONE = no state rule.", allowed: "`BAN`, `LIMIT`, `POLICY_ONLY`, `NONE`.", missing: "Empty for laws that are not about recess (defiance-suspension)." },
  accuracy_test_set: { type: "string", meaning: "Which passages the key columns are scored on. `hidden` = a frozen set the engine was never tuned on.", allowed: "`hidden`.", missing: "Empty when the law has no accuracy test yet." },
  accuracy_test_passed: { type: "boolean", meaning: "The law passed the site's bar: precision of `clear` ≥ 0.9 against both AI keys on the hidden set, with at least 10 clear calls both keys decided.", allowed: "`true`, `false`.", missing: "Empty when the law has no accuracy test yet." },
  ...KEY_DOC(1),
  ...KEY_DOC(2),
};

export interface TableDoc {
  file: string;
  title: string;
  row: string;
  columns: readonly string[];
  /** Column docs for this file only, when its column names mean something else here than in COLUMNS. */
  docs?: Readonly<Record<string, ColumnDoc>>;
  /** A caution to read before using the file, shown above its columns. */
  notes?: string;
}

/** The doc for one column of one table: the table's own doc first, then the shared COLUMNS. */
export function columnDoc(table: TableDoc, name: string): ColumnDoc | undefined {
  return table.docs?.[name] ?? COLUMNS[name];
}

export const TABLES: readonly TableDoc[] = [
  { file: "handbooks.csv", title: "Handbooks", row: "One school × one handbook file we could read (text found), with or without findings. This is the denominator for rates. For one law, keep only rows whose `laws_checked` lists that `rule_id` (a law is checked only when it covers the school's grades and the handbook's school year); other rows were not checked for that law and are not negatives. Count flagged rows in the same unit: rows of that subset with a finding for that law in findings.csv (join on `state`, `state_school_id`, `handbook_id`).", columns: HANDBOOK_COLUMNS },
  { file: "findings.csv", title: "Findings", row: "One visible finding: a quote on one page of one handbook that appears to conflict with one law, at one school.", columns: ALL_FINDING_COLUMNS },
  { file: "laws.csv", title: "Laws", row: "One law the engine checks (a switched-on rule card), with its accuracy test.", columns: LAW_COLUMNS },
  { file: STATE_LAW_FILE, title: "Recess laws in all 50 states and DC", row: "One state (or DC): whether its law or state policy lets schools take recess away as punishment, with the official text and link. Added in version 1.2.0. Only California, Illinois, Minnesota and Oklahoma are checked against handbooks.", columns: STATE_LAW_COLUMNS, docs: STATE_LAW_DOCS, notes: STATE_LAW_NOTE },
  { file: "findings-<st>.csv / .json", title: "Per-state findings (v1.0 layout)", row: "One visible finding, one file per state.", columns: FINDING_COLUMNS },
  { file: "panel-<st>.csv / .json", title: "Per-state school × law panel (v1.0 layout)", row: "One school whose handbook we could read × one law switched on for that state.", columns: PANEL_COLUMNS },
];

export const MISSING_RULE = "In CSV a missing value is an empty cell. In Parquet it is NULL. Ids are text: never let a spreadsheet turn them into numbers.";

export const KNOWN_LIMITS: readonly string[] = [
  "A sample of handbooks we could find and read online, not a census of every school. Schools that publish no handbook online are missing.",
  "`clear` precision was measured on small double-labelled samples (laws.csv, /method). It is not 100%.",
  "Oklahoma has not passed the accuracy test (too few clear calls); Minnesota passed a small one on Dec 23. Both states' `clear` rows are only those both second readers confirmed.",
  "A sentence can be softened by a later page. The readers see one passage at a time.",
  "District handbooks repeat across schools, so rows are not independent. Cluster by `handbook_id` or district.",
  "Spanish and English copies of the same handbook are separate files.",
  "The site's headline counts documents I pulled text from, most of them student or family handbooks: files for the same schools with the same title and file name count once. An older year or a copy counts on its own only if its name differs by more than the year or the language. handbooks.csv lists every readable file attached to a school, so its distinct `handbook_id` count differs from the headline (it can be higher or lower; MANIFEST.json gives both numbers per state).",
];

export const WORDING_RULE = "Every row is a sentence that appears to conflict with a state law, found by an AI reader and checked by code. It is never a legal finding. Do not write \"illegal\", \"violation\" or \"broke the law\" about a school from this data. Not legal advice.";

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

/** CODEBOOK.md, made from the object above. */
export function codebookMarkdown(version: string): string {
  const out: string[] = [
    `# By the Book research dataset — codebook (version ${version})`,
    "",
    "Made by `npx tsx --conditions=react-server research/dataset/build.ts` from the published data in `public-data/live/`.",
    "No AI runs in that step. `MANIFEST.json` lists every file with its row count, size and SHA-256; `SHA256SUMS.txt` is",
    "the same list for `shasum -a 256 -c SHA256SUMS.txt`. This file is generated from `research/dataset/codebook.ts`.",
    "",
    `**What a row means.** ${WORDING_RULE}`,
    "",
    `**Missing values.** ${MISSING_RULE}`,
    "",
    "## Files",
    "",
    "| File | One row is |",
    "|---|---|",
    ...TABLES.map((t) => `| \`${t.file}\` | ${cell(t.row)} |`),
    "",
    `Each of the three main CSVs also has a Parquet copy with the same name and columns (typed: integers, booleans and decimals are numbers). \`${STATE_LAW_FILE}\` is CSV only, with Windows (CRLF) line ends.`,
    "`by-the-book-data-<version>.zip` holds the three main CSVs, their Parquet copies, the 50-state recess law list, the change log (`CHANGELOG.md`), this codebook, the license and the citation file.",
    "Row counts of the findings tables equal `clearFindings + possibleFindings` from `GET /api/v1/stats` (checked by a test on every build).",
  ];
  for (const table of TABLES) {
    out.push("", `## ${table.title} — \`${table.file}\``, "", table.row, ...(table.notes ? ["", `**Notes.** ${table.notes}`] : []), "", "| Column | Type | Meaning | Allowed values | Missing |", "|---|---|---|---|---|");
    for (const name of table.columns) {
      const doc = columnDoc(table, name)!;
      out.push(`| \`${name}\` | ${doc.type} | ${cell(doc.meaning)} | ${cell(doc.allowed)} | ${cell(doc.missing)} |`);
    }
  }
  out.push("", "## Known limits (read before you publish a number)", "", ...KNOWN_LIMITS.map((l) => `- ${l}`));
  out.push("", "## Reuse", "", "Data: CC BY 4.0 (see `LICENSE.md`). Quote the school's own file and link to it. Not legal advice.", "");
  return out.join("\n");
}
