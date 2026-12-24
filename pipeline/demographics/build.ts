// Builds data/derived/district-demographics.csv (+ the served copy in public-data/derived/) and its codebook.
// Downloads three public NCES files into memory (never to disk), joins them on NCES LEA id to every district in our
// data, and writes the join rate per state. No AI, no paid API, $0.
// Run from the repo root:  npx tsx pipeline/demographics/build.ts
import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../lib/paths";
import { downloadSource, parseDelimited, parseLocaleRows, readMembershipTotals, zipTable, type CsvRow } from "../national/import";
import { joinDemographics, joinRates, toCsv, type NcesDistrict, type WantedDistrict } from "./join";
import { codebookMarkdown, type SourceMeta } from "./codebook";

const SOURCES = {
  directory: { url: "https://nces.ed.gov/ccd/Data/zip/ccd_lea_029_2425_w_1a_073025.zip", hint: "ccd_lea_029_2425", year: "2024-25 (v1a)", page: "https://nces.ed.gov/ccd/files.asp" },
  membership: { url: "https://nces.ed.gov/ccd/Data/zip/ccd_lea_052_2425_l_1a_073025.zip", hint: "ccd_lea_052_2425", year: "2024-25 (v1a)", page: "https://nces.ed.gov/ccd/files.asp" },
  locale: { url: "https://nces.ed.gov/programs/edge/data/EDGE_GEOCODE_PUBLICLEA_2425.zip", hint: "EDGE_GEOCODE_PUBLICLEA_2425", year: "2024-25", page: "https://nces.ed.gov/programs/edge/Geographic/SchoolLocations" },
} as const;

/** States we crawled for handbooks but have not published as live states. Their codes are NCES ids except WV. */
const CRAWLED_STATES = ["ct", "me", "sc", "tn", "wv"] as const;
const ROOT = process.cwd();
const OUT_CSV = path.join(ROOT, "data", "derived", "district-demographics.csv");
const SERVED_CSV = path.join(ROOT, "public-data", "derived", "district-demographics.csv");
const OUT_META = path.join(ROOT, "data", "derived", "district-demographics-meta.json");
const OUT_CODEBOOK = path.join(ROOT, "docs", "data", "district-demographics-codebook.md");
const NCES_ID = /^\d{7}$/;

function readJsonl<T>(file: string): T[] {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as T);
}

/** Every district behind a handbook in the published research dataset (live states CA, IL, MN, OK). */
export function handbookDistricts(rows: readonly CsvRow[]): WantedDistrict[] {
  return rows.map((r) => {
    const leaid = NCES_ID.test(r.nces_district_id ?? "") ? r.nces_district_id : null;
    // Oklahoma has no NCES ids in our data: its state school id is "<district code>:<site>".
    const stateCode = leaid ? null : (r.state_school_id ?? "").split(":")[0] || null;
    return {
      state: r.state, leaid, stateCode, name: r.district_name, source: "handbook_dataset" as const,
      handbooks: 1, handbooksWithClear: Number(r.findings_clear) > 0 ? 1 : 0,
    };
  });
}

/** Districts with at least one handbook document saved in a crawled (not yet live) state. */
function crawledDistricts(): WantedDistrict[] {
  return CRAWLED_STATES.flatMap((s) => {
    const dir = path.join(dataDir(), "states", s);
    const names = new Map(readJsonl<{ cds: string; name: string }>(path.join(dir, "districts.jsonl")).map((d) => [d.cds, d.name]));
    const ids = new Set(readJsonl<{ districtCds: string | null }>(path.join(dir, "documents.jsonl")).map((d) => d.districtCds).filter((x): x is string => !!x));
    return [...ids].map((id) => ({
      state: s.toUpperCase(), leaid: NCES_ID.test(id) ? id : null, stateCode: NCES_ID.test(id) ? null : id,
      name: names.get(id) ?? "", source: "state_crawl" as const, handbooks: 0, handbooksWithClear: 0,
    }));
  });
}

/** The 1,000-district national sample (public list in the repo). */
function nationalDistricts(): WantedDistrict[] {
  const rows = parseDelimited(fs.readFileSync(path.join(ROOT, "pipeline", "national", "sample-public.csv"), "utf8"));
  return rows.map((r) => ({ state: r.state, leaid: r.leaid, stateCode: null, name: "", source: "national_sample" as const, handbooks: 0, handbooksWithClear: 0 }));
}

function toNces(row: CsvRow): NcesDistrict {
  const schools = Number(row.OPERATIONAL_SCHOOLS);
  return {
    leaid: row.LEAID, stLeaid: row.ST_LEAID, state: row.ST, name: row.LEA_NAME, leaType: row.LEA_TYPE_TEXT,
    charterLea: row.CHARTER_LEA_TEXT, operationalSchools: row.OPERATIONAL_SCHOOLS === "" || !Number.isFinite(schools) ? null : schools,
  };
}

async function main(): Promise<void> {
  const [dirSrc, membership, localeSrc] = await Promise.all([
    downloadSource(SOURCES.directory.url),
    readMembershipTotals(),
    downloadSource(SOURCES.locale.url),
  ]);
  const directory = parseDelimited(zipTable(dirSrc.buffer, SOURCES.directory.hint).text).map(toNces);
  const locale = new Map(parseLocaleRows(zipTable(localeSrc.buffer, SOURCES.locale.hint).text).map((r) => [r.LEAID, r.LOCALE]));
  const handbooks = parseDelimited(fs.readFileSync(path.join(ROOT, "public-data", "research", "handbooks.csv"), "utf8"));
  const wanted = [...handbookDistricts(handbooks), ...crawledDistricts(), ...nationalDistricts()];
  const { rows, unmatched } = joinDemographics(wanted, directory, membership.enrollment, locale);
  const rates = joinRates(wanted, directory);
  const sources: SourceMeta[] = [
    { name: "CCD LEA directory", file: path.basename(SOURCES.directory.url), url: SOURCES.directory.url, page: SOURCES.directory.page, year: SOURCES.directory.year, bytes: dirSrc.bytes, sha256: dirSrc.sha256, retrievedAt: dirSrc.retrievedAt },
    { name: "CCD LEA membership", file: path.basename(SOURCES.membership.url), url: SOURCES.membership.url, page: SOURCES.membership.page, year: SOURCES.membership.year, ...membership.source },
    { name: "EDGE public LEA geocodes (locale)", file: path.basename(SOURCES.locale.url), url: SOURCES.locale.url, page: SOURCES.locale.page, year: SOURCES.locale.year, bytes: localeSrc.bytes, sha256: localeSrc.sha256, retrievedAt: localeSrc.retrievedAt },
  ];
  const csv = toCsv(rows);
  for (const file of [OUT_CSV, SERVED_CSV, OUT_META, OUT_CODEBOOK]) fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(OUT_CSV, csv);
  fs.writeFileSync(SERVED_CSV, csv);
  fs.writeFileSync(OUT_META, JSON.stringify({ rows: rows.length, sources, rates, unmatched }, null, 2) + "\n");
  fs.writeFileSync(OUT_CODEBOOK, codebookMarkdown({ rows, rates, unmatched, sources }));
  process.stdout.write(`Rows: ${rows.length}\nUnmatched: ${unmatched.length}\n${rates.map((r) => `${r.source} ${r.state}: ${r.matched}/${r.wanted}`).join("\n")}\n`);
}

if (process.argv[1]?.endsWith("build.ts")) main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
