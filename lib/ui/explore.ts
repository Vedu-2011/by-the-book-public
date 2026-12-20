// /explore, the server side: every published finding as one slim row (for the page) and one full row (for the CSV in
// /explore/rows.json). Reads the same files as the school pages: California's results plus every live state's, and
// California's own defiance-only suspension counts. Hidden findings are left out, as in /data/findings.csv.
import "server-only";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { RuleCard, School, SchoolResult } from "@/lib/schema";
import { FINDINGS_CSV_COLUMNS } from "@/lib/ui/csv";
import { loadAllResults, loadRules, loadSchools, publicRoot } from "@/lib/ui/data";
import {
  bandOf,
  schoolLevelOf,
  type CsvCells,
  type ExploreRow,
  type ExploreState,
} from "@/lib/ui/explore-core";
import { isStateLive, loadStateResults, loadStateSchools } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";
import { loadSuspension } from "@/lib/ui/suspension";

const DEFIANCE_RULE = "defiance-suspension";

export interface ExploreData {
  rows: ExploreRow[];
  /** Same order as rows. */
  cells: CsvCells[];
}

interface StateSource {
  state: ExploreState;
  results: SchoolResult[];
  schools: readonly School[];
}

function sources(): StateSource[] {
  const ca: StateSource = { state: "CA", results: loadAllResults(), schools: loadSchools() };
  const others = OTHER_STATES.filter(isStateLive).map<StateSource>((state) => ({
    state,
    results: loadStateResults(state),
    schools: loadStateSchools(state),
  }));
  return [ca, ...others];
}

export const CSV_COLUMNS: readonly string[] = [...FINDINGS_CSV_COLUMNS, "state"];

export function loadExplore(): ExploreData {
  const suspension = loadSuspension();
  const per100 = new Map(suspension?.rows.map((r) => [r.cds, r.defianceOnlySuspensionsPer100]) ?? []);
  const rows: ExploreRow[] = [];
  const cells: CsvCells[] = [];

  for (const { state, results, schools } of sources()) {
    const byId = new Map(schools.map((s) => [s.cds, s]));
    for (const result of [...results].sort((a, b) => a.cds.localeCompare(b.cds))) {
      const school = byId.get(result.cds);
      if (!school) continue;
      for (const f of result.findings) {
        if (f.status === "hidden") continue;
        const doc = result.docs.find((d) => d.id === f.docId);
        const band =
          state === "CA" && f.ruleId === DEFIANCE_RULE && suspension ? bandOf(per100.get(f.cds) ?? null) : null;
        rows.push({
          id: f.id,
          state,
          schoolId: f.cds,
          school: school.name,
          district: school.district,
          ruleId: f.ruleId,
          level: f.level,
          page: f.page,
          schoolLevel: schoolLevelOf(school.gradeLow, school.gradeHigh),
          band,
        });
        cells.push([
          f.cds,
          school.name,
          school.district,
          school.city,
          school.county,
          f.ruleId,
          f.level,
          f.status,
          f.quote,
          f.page,
          f.schoolYear,
          doc?.scope === "district",
          f.sourceUrl,
          f.firstSeen,
          f.lastSeen,
          f.humanChecked,
          state,
        ]);
      }
    }
  }
  return { rows, cells };
}

/** The rule cards that have at least one row. */
export function exploreRules(rows: readonly ExploreRow[]): RuleCard[] {
  const used = new Set(rows.map((r) => r.ruleId));
  return loadRules().filter((c) => used.has(c.id));
}

export interface ExploreCsv {
  columns: readonly string[];
  /** Same order as the rows it was built for. */
  cells: CsvCells[];
  /** "research" = the columns of the research dataset (public-data/research); "data" = the Data page's findings file. */
  kind: "research" | "data";
}

interface ResearchFile {
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
}

function readResearch(state: ExploreState): ResearchFile | null {
  const file = path.join(publicRoot(), "research", `findings-${state.toLowerCase()}.json`);
  if (!existsSync(file)) return null;
  const parsed = JSON.parse(readFileSync(file, "utf8")) as Partial<ResearchFile>;
  return Array.isArray(parsed.columns) && Array.isArray(parsed.rows) ? (parsed as ResearchFile) : null;
}

/**
 * What the CSV holds. When the research dataset is published and has every finding on the page, the CSV uses its
 * columns and values exactly (so a downloaded slice joins to the full release). Otherwise it falls back to the
 * Data page's columns for all rows, so one file never mixes two layouts.
 */
export function exploreCsv(data: ExploreData): ExploreCsv {
  const fallback: ExploreCsv = { columns: CSV_COLUMNS, cells: data.cells, kind: "data" };
  const states = [...new Set(data.rows.map((r) => r.state))];
  const files = states.map((s) => readResearch(s));
  if (files.some((f) => f === null)) return fallback;
  const columns = (files[0] as ResearchFile).columns;
  if (files.some((f) => (f as ResearchFile).columns.join() !== columns.join())) return fallback;
  const byId = new Map<string, ResearchFile["rows"][number]>();
  for (const f of files) for (const row of (f as ResearchFile).rows) byId.set(String(row.finding_id), row);
  const cells: CsvCells[] = [];
  for (const r of data.rows) {
    const row = byId.get(r.id);
    if (!row) return fallback;
    cells.push(columns.map((c) => row[c] ?? null));
  }
  return { columns, cells, kind: "research" };
}
