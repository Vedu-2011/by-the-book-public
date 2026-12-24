// Writes docs/data/district-demographics-codebook.md from the build's own numbers (nothing typed by hand).
import type { DemographicsRow, Source, Unmatched } from "./join";

export interface SourceMeta {
  name: string;
  file: string;
  url: string;
  page: string;
  year: string;
  bytes: number;
  sha256: string;
  retrievedAt: string;
}

interface Input {
  rows: readonly DemographicsRow[];
  rates: ReadonlyArray<{ state: string; source: Source; wanted: number; matched: number }>;
  unmatched: readonly Unmatched[];
  sources: readonly SourceMeta[];
}

const SOURCE_LABEL: Record<Source, string> = {
  handbook_dataset: "Research dataset handbooks (live states)",
  state_crawl: "State crawls (not yet live)",
  national_sample: "National 1,000-district sample",
};

const FIELDS: Array<[string, string, string]> = [
  ["leaid", "string", "NCES LEA id (7 digits). The join key. Keep as text: leading zeros matter."],
  ["st_leaid", "string", "The state's own district id as NCES records it (CCD `ST_LEAID`)."],
  ["state", "string", "Two-letter state code (CCD `ST`)."],
  ["lea_name", "string", "District name in the CCD directory (`LEA_NAME`)."],
  ["our_name", "string", "District name as our own files spell it (empty for the national sample, which only stores ids)."],
  ["lea_type", "string", "CCD agency type (`LEA_TYPE_TEXT`), e.g. regular district, charter agency, county office."],
  ["charter_lea", "string", "CCD charter agency flag (`CHARTER_LEA_TEXT`)."],
  ["operational_schools", "integer", "Number of operational schools the district reports (CCD `OPERATIONAL_SCHOOLS`). Empty if not reported."],
  ["enrollment", "integer", "Students in the 2024-25 CCD membership file: the district total minus adult education, else the education-unit total (same rule as our national frame). Empty if NCES has no total."],
  ["size_band", "string", "Enrollment band: `under 1,000`, `1,000-4,999`, `5,000-24,999`, `25,000+`. Empty when enrollment is empty."],
  ["locale_code", "string", "NCES EDGE locale code (11-43). 1x city, 2x suburb, 3x town, 4x rural."],
  ["locale_group", "string", "`city`, `suburb`, `town` or `rural` from the first digit of `locale_code`. Empty when EDGE has no code."],
  ["in_handbook_dataset", "boolean", "True if at least one handbook in our research dataset belongs to this district."],
  ["handbooks_in_dataset", "integer", "Handbook rows in `handbooks.csv` for this district (0 if none)."],
  ["handbooks_with_clear_finding", "integer", "Of those, how many have at least one clear finding (`findings_clear` > 0)."],
  ["in_state_crawl", "boolean", "True if we saved at least one handbook document for the district in a crawled, not-yet-live state (CT, ME, SC, TN, WV)."],
  ["in_national_sample", "boolean", "True if the district is in the national 1,000-district sample (`pipeline/national/sample-public.csv`)."],
  ["join_method", "string", "`nces_id` (our file had the NCES id), `state_id` (matched through `st_leaid`), or `name` (unique exact name in the state)."],
];

const pct = (n: number, d: number) => (d === 0 ? "—" : `${((100 * n) / d).toFixed(1)}%`);
const esc = (s: string) => s.replace(/\|/g, "\\|");

export function codebookMarkdown({ rows, rates, unmatched, sources }: Input): string {
  const byMethod = (m: string) => rows.filter((r) => r.join_method === m).length;
  const lines = [
    "# District demographics — codebook",
    "",
    "File: `data/derived/district-demographics.csv` (served on /data as `district-demographics.csv`).",
    "Status: **next version, unreleased** — an add-on file on /data, not part of the 1.2.0 research release zip.",
    "Built by `npx tsx pipeline/demographics/build.ts`. This page is written by that script; do not edit it by hand.",
    "",
    `One row per school district (NCES LEA). **${rows.length.toLocaleString("en-US")} rows.** Joined on the NCES LEA id.`,
    `Join methods: ${byMethod("nces_id")} by NCES id, ${byMethod("state_id")} by state district id, ${byMethod("name")} by exact name.`,
    "",
    "Free or reduced-price lunch: **not included.** NCES publishes lunch counts only in the school-level CCD file, and this job uses district-level files only. A later version could sum school-level counts or add Census SAIPE child poverty.",
    "",
    "These are descriptive facts about districts. They say nothing about why a handbook does or does not conflict with state law.",
    "",
    "## Sources (public federal data, no key, $0)",
    "",
    "| Source | School year | File | Downloaded (UTC) | Bytes | SHA-256 |",
    "|---|---|---|---|---:|---|",
    ...sources.map((s) => `| [${s.name}](${s.page}) | ${s.year} | [\`${s.file}\`](${s.url}) | ${s.retrievedAt.slice(0, 10)} | ${s.bytes.toLocaleString("en-US")} | \`${s.sha256}\` |`),
    "",
    "## Fields",
    "",
    "| Field | Type | Meaning |",
    "|---|---|---|",
    ...FIELDS.map(([f, t, m]) => `| \`${f}\` | ${t} | ${m} |`),
    "",
    "## Join rate per state",
    "",
    "Counted in distinct districts as our files name them. A district in several groups is one row in the CSV.",
    "",
    "| Group | State | Districts in our data | Matched to NCES | Join rate |",
    "|---|---|---:|---:|---:|",
    ...rates.map((r) => `| ${SOURCE_LABEL[r.source]} | ${r.state} | ${r.wanted} | ${r.matched} | ${pct(r.matched, r.wanted)} |`),
    "",
    "## Unmatched districts",
    "",
    unmatched.length === 0 ? "None." : `${unmatched.length} district(s) could not be matched. They are left out of the CSV.`,
    "",
    ...(unmatched.length === 0 ? [] : [
      "| Group | State | Our id | Our name | Why |",
      "|---|---|---|---|---|",
      ...unmatched.map((u) => `| ${SOURCE_LABEL[u.source]} | ${u.state} | \`${esc(u.id)}\` | ${esc(u.name)} | ${esc(u.reason)} |`),
      "",
    ]),
  ];
  return lines.join("\n");
}
