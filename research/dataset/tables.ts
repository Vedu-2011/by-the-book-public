// Pure builders for the three combined research tables on /data (handbooks.csv, findings.csv, laws.csv).
// No files, no network: build.ts loads the published data and passes it in. Same counting rules as rows.ts and the
// public API: a finding counts only when it is not hidden, its handbook file is in the same result, and its law is on.
import type { RuleCard, School, SchoolResult } from "@/lib/schema";
import { lawCoversSchool } from "@/lib/ui/laws";
import { DATASET_VERSION, proofUrl, readerAgreement, type StateCode } from "./rows";

/** The model behind every saved reader answer in the four published states (their ai-ledger.jsonl files). */
export const READER_MODEL = "claude-haiku-5-5";

export const HANDBOOK_COLUMNS = [
  "dataset_version", "state", "nces_school_id", "nces_district_id", "state_school_id", "school_name", "district_name",
  "grade_span", "charter", "handbook_id", "handbook_scope", "school_year", "pages", "handbook_url", "archive_url",
  "read_date", "laws_checked", "findings_clear", "findings_possible",
] as const;

export const ALL_FINDING_COLUMNS = [
  "dataset_version", "state", "nces_school_id", "nces_district_id", "state_school_id", "school_name", "district_name",
  "grade_span", "school_year", "handbook_id", "handbook_url", "archive_url", "read_date", "finding_id", "page", "quote",
  "law_citation", "law_url", "rule_id", "decision", "status", "engine_version", "reader_agreement", "checked_by_person",
  "proof_page_url",
] as const;

export const LAW_COLUMNS = [
  "dataset_version", "rule_id", "state", "citation", "law_url", "effective_date", "first_school_year", "grades",
  "charters", "type", "recess_law_type", "accuracy_test_set", "accuracy_test_passed",
  "key1_id", "key1_decided", "key1_clear_calls", "key1_clear_correct", "key1_clear_precision",
  "key2_id", "key2_decided", "key2_clear_calls", "key2_clear_correct", "key2_clear_precision",
] as const;

type Cell = string | number | boolean;
export type HandbookRow = Record<(typeof HANDBOOK_COLUMNS)[number], Cell>;
export type AllFindingRow = Record<(typeof ALL_FINDING_COLUMNS)[number], Cell>;
export type LawRow = Record<(typeof LAW_COLUMNS)[number], Cell>;

export type TableSchool = Pick<School, "name" | "district" | "gradeLow" | "gradeHigh" | "charter"> & {
  cds: string;
  ncesId?: string | null;
};

export interface NcesIds {
  school: string;
  district: string;
}

export interface TableInput {
  state: StateCode;
  schools: readonly TableSchool[];
  results: readonly SchoolResult[];
  /** Only the laws switched on for this state. */
  rules: readonly RuleCard[];
  /** When the state published this data (index.json generatedAt); part of engine_version. */
  generatedAt: string;
  /** California's NCES ids by CDS code (the CDE school file); other states carry ncesId on the school. */
  ncesByCds?: ReadonlyMap<string, NcesIds>;
  /** Newest Internet Archive copy of a handbook, by handbook id or by its link. */
  archive?: ReadonlyMap<string, string>;
}

const NCES_SCHOOL = /^\d{12}$/;

/** NCES school id (12 digits) and district id (its first 7 digits, the LEA id). Empty when not known. */
export function ncesIds(school: TableSchool | undefined, state: StateCode, ncesByCds?: ReadonlyMap<string, NcesIds>): NcesIds {
  if (!school) return { school: "", district: "" };
  if (state === "CA") {
    const ids = ncesByCds?.get(school.cds);
    return ids ? { school: NCES_SCHOOL.test(ids.school) ? ids.school : "", district: /^\d{7}$/.test(ids.district) ? ids.district : "" } : { school: "", district: "" };
  }
  const id = school.ncesId ?? "";
  return NCES_SCHOOL.test(id) ? { school: id, district: id.slice(0, 7) } : { school: "", district: "" };
}

export const gradeSpan = (school: TableSchool | undefined): string => (school ? `${school.gradeLow}-${school.gradeHigh}` : "");

export const engineVersion = (generatedAt: string): string => `${generatedAt.slice(0, 10)}/${READER_MODEL}`;

/**
 * The laws the engine applies to one handbook at one school: the law covers the school's grades (and charters), and the
 * handbook's school year is not before the law's first school year. A handbook with no year is checked.
 */
export function lawsChecked(rules: readonly RuleCard[], school: TableSchool | undefined, schoolYear: string | null): string[] {
  if (!school) return [];
  return rules
    .filter((rule) => lawCoversSchool(rule, school))
    .filter((rule) => schoolYear === null || schoolYear >= rule.appliesFrom)
    .map((rule) => rule.id)
    .sort();
}

function archiveFor(archive: ReadonlyMap<string, string> | undefined, docId: string, url: string): string {
  return archive?.get(docId) ?? archive?.get(url) ?? "";
}

function schoolCells(input: TableInput, school: TableSchool | undefined, schoolId: string) {
  const nces = ncesIds(school, input.state, input.ncesByCds);
  return {
    dataset_version: DATASET_VERSION,
    state: input.state,
    nces_school_id: nces.school,
    nces_district_id: nces.district,
    state_school_id: schoolId,
    school_name: school?.name ?? "",
    district_name: school?.district ?? "",
    grade_span: gradeSpan(school),
  };
}

/** Visible findings of a result whose file is listed in the same result and whose law is on. */
function countedFindings(result: SchoolResult, ruleIds: ReadonlySet<string>) {
  return result.findings.filter((f) => f.status !== "hidden" && ruleIds.has(f.ruleId) && result.docs.some((d) => d.id === f.docId));
}

/** One row per school × handbook file we could read (text found), with or without findings. */
export function handbookRows(input: TableInput): HandbookRow[] {
  const schools = new Map(input.schools.map((s) => [s.cds, s]));
  const ruleIds = new Set(input.rules.map((r) => r.id));
  const rows: HandbookRow[] = [];
  for (const result of input.results) {
    const school = schools.get(result.cds);
    const findings = countedFindings(result, ruleIds);
    for (const doc of result.docs) {
      if (doc.textStatus !== "ok") continue;
      const mine = findings.filter((f) => f.docId === doc.id);
      rows.push({
        ...schoolCells(input, school, result.cds),
        charter: school?.charter ?? false,
        handbook_id: doc.id,
        handbook_scope: doc.scope,
        school_year: doc.schoolYear ?? "",
        pages: doc.pages,
        handbook_url: doc.url,
        archive_url: archiveFor(input.archive, doc.id, doc.url),
        read_date: doc.fetchedAt.slice(0, 10),
        laws_checked: lawsChecked(input.rules, school, doc.schoolYear).join(";"),
        findings_clear: mine.filter((f) => f.level === "clear").length,
        findings_possible: mine.filter((f) => f.level === "possible").length,
      });
    }
  }
  return rows.sort((a, b) => `${a.state_school_id}|${a.handbook_id}`.localeCompare(`${b.state_school_id}|${b.handbook_id}`));
}

/** One row per visible finding (a quote in one handbook for one law). */
export function allFindingRows(input: TableInput): AllFindingRow[] {
  const schools = new Map(input.schools.map((s) => [s.cds, s]));
  const rules = new Map(input.rules.map((r) => [r.id, r]));
  const rows: AllFindingRow[] = [];
  for (const result of input.results) {
    const school = schools.get(result.cds);
    for (const f of countedFindings(result, new Set(rules.keys()))) {
      const doc = result.docs.find((d) => d.id === f.docId)!;
      const rule = rules.get(f.ruleId)!;
      const url = f.sourceUrl || doc.url;
      rows.push({
        ...schoolCells(input, school, f.cds),
        school_year: f.handbookYear ?? f.schoolYear ?? doc.schoolYear ?? "",
        handbook_id: doc.id,
        handbook_url: url,
        archive_url: archiveFor(input.archive, doc.id, url),
        read_date: (f.lastChecked ?? doc.fetchedAt).slice(0, 10),
        finding_id: f.id,
        page: f.page,
        quote: f.quote,
        law_citation: rule.law.cite,
        law_url: rule.law.url,
        rule_id: f.ruleId,
        decision: f.level,
        status: f.status,
        engine_version: engineVersion(input.generatedAt),
        reader_agreement: readerAgreement(f),
        checked_by_person: f.humanChecked,
        proof_page_url: proofUrl(input.state, f.cds),
      });
    }
  }
  return rows.sort((a, b) => String(a.finding_id).localeCompare(String(b.finding_id)));
}

/** The accuracy test of one law, read loosely from its bench.json (the two AI answer keys on the hidden set). */
export interface LawBench {
  passed: boolean | null;
  keys: { id: string; kind: string }[];
  scores: Record<string, { frozen?: { decided: number; clear: { predicted: number; truePositive: number; precision: number | null } } }>;
}

export interface LawInput {
  rule: RuleCard;
  bench: LawBench | null;
  /** BAN / LIMIT / POLICY_ONLY / NONE from data/laws/recess-withholding-states.csv; empty for other laws. */
  recessLawType: string;
}

function keyCells(bench: LawBench | null, n: 1 | 2): Record<string, Cell> {
  const key = bench?.keys.filter((k) => k.kind === "ai")[n - 1];
  const score = key ? bench?.scores[key.id]?.frozen : undefined;
  const prefix = `key${n}`;
  if (!key || !score || score.decided === 0) {
    return { [`${prefix}_id`]: "", [`${prefix}_decided`]: "", [`${prefix}_clear_calls`]: "", [`${prefix}_clear_correct`]: "", [`${prefix}_clear_precision`]: "" };
  }
  return {
    [`${prefix}_id`]: key.id,
    [`${prefix}_decided`]: score.decided,
    [`${prefix}_clear_calls`]: score.clear.predicted,
    [`${prefix}_clear_correct`]: score.clear.truePositive,
    [`${prefix}_clear_precision`]: score.clear.precision === null ? "" : Math.round(score.clear.precision * 10000) / 10000,
  };
}

export function lawRows(laws: readonly LawInput[]): LawRow[] {
  return laws
    .map(({ rule, bench, recessLawType }) => ({
      dataset_version: DATASET_VERSION,
      rule_id: rule.id,
      state: rule.jurisdiction,
      citation: rule.law.cite,
      law_url: rule.law.url,
      effective_date: rule.effectiveDate ?? "",
      first_school_year: rule.appliesFrom,
      grades: `${rule.scope.gradeLow}-${rule.scope.gradeHigh}`,
      charters: rule.scope.charters,
      type: rule.kind,
      recess_law_type: recessLawType,
      accuracy_test_set: bench ? "hidden" : "",
      accuracy_test_passed: bench?.passed ?? "",
      ...keyCells(bench, 1),
      ...keyCells(bench, 2),
    }) as LawRow)
    .sort((a, b) => `${a.state}|${a.rule_id}`.localeCompare(`${b.state}|${b.rule_id}`));
}
