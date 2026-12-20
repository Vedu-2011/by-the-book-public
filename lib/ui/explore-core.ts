// /explore: the pure part (no file reads, safe in the browser). One row per published finding; the filter and the
// chart counts below are the only logic the page has, so a test can check them against the data files.
export type ExploreState = "CA" | "IL" | "MN" | "OK";
export type ExploreLevel = "clear" | "possible";
export type SchoolLevel = "elementary" | "middle" | "high" | "mixed";
export type SuspensionBand = "zero" | "under1" | "oneTo5" | "fiveUp" | "noNumber";

export const SCHOOL_LEVELS: readonly SchoolLevel[] = ["elementary", "middle", "high", "mixed"];
export const SUSPENSION_BANDS: readonly SuspensionBand[] = ["zero", "under1", "oneTo5", "fiveUp", "noNumber"];
export const PAGE_SIZE = 50;

/** What the page needs to draw a row. The quote stays out (it is in rows.json, fetched only for the CSV). */
export interface ExploreRow {
  /** The finding's own id (also the key into rows.json). */
  id: string;
  state: ExploreState;
  schoolId: string;
  school: string;
  district: string;
  ruleId: string;
  level: ExploreLevel;
  page: number;
  schoolLevel: SchoolLevel;
  /** Only California defiance rows: where the school's own defiance-only suspension count falls. */
  band: SuspensionBand | null;
}

export interface Filters {
  state: "" | ExploreState;
  ruleId: string;
  level: "" | ExploreLevel;
  district: string;
  schoolLevel: "" | SchoolLevel;
  band: "" | SuspensionBand;
}

export const NO_FILTERS: Filters = { state: "", ruleId: "", level: "", district: "", schoolLevel: "", band: "" };

/** Grade word → number (PK/K = 0). NaN for anything that is not a grade (adult, ungraded). */
function gradeNumber(grade: string): number {
  const g = grade.trim().toUpperCase();
  if (["PK", "EC", "TK", "K", "KG", "P"].includes(g)) return 0;
  const n = Number(g);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : Number.NaN;
}

/** Elementary = ends by grade 6 and starts at K–3; middle = inside 5–8; high = starts at 9+; any other span = mixed. */
export function schoolLevelOf(gradeLow: string, gradeHigh: string): SchoolLevel {
  const low = gradeNumber(gradeLow);
  const high = gradeNumber(gradeHigh);
  if (Number.isNaN(low) || Number.isNaN(high)) return "mixed";
  if (low >= 9) return "high";
  if (low >= 5 && high <= 8) return "middle";
  if (low <= 3 && high <= 6) return "elementary";
  return "mixed";
}

/** The band for a defiance-only suspension rate per 100 students; null rate = the state gave no number. */
export function bandOf(per100: number | null): SuspensionBand {
  if (per100 === null) return "noNumber";
  if (per100 === 0) return "zero";
  if (per100 < 1) return "under1";
  if (per100 < 5) return "oneTo5";
  return "fiveUp";
}

const norm = (s: string) => s.trim().toLowerCase();

export function filterRows(rows: readonly ExploreRow[], f: Filters): ExploreRow[] {
  const district = norm(f.district);
  return rows.filter(
    (r) =>
      (!f.state || r.state === f.state) &&
      (!f.ruleId || r.ruleId === f.ruleId) &&
      (!f.level || r.level === f.level) &&
      (!district || norm(r.district).includes(district)) &&
      (!f.schoolLevel || r.schoolLevel === f.schoolLevel) &&
      (!f.band || r.band === f.band),
  );
}

export function countSchools(rows: readonly ExploreRow[]): number {
  return new Set(rows.map((r) => `${r.state}:${r.schoolId}`)).size;
}

export interface ChartBar {
  state: ExploreState;
  ruleId: string;
  clear: number;
  possible: number;
}

/** Findings by state and rule (clear / possible), in the order the rules first appear. */
export function chartBars(rows: readonly ExploreRow[]): ChartBar[] {
  const bars = new Map<string, ChartBar>();
  for (const r of rows) {
    const key = `${r.state}:${r.ruleId}`;
    const bar = bars.get(key) ?? { state: r.state, ruleId: r.ruleId, clear: 0, possible: 0 };
    bars.set(key, { ...bar, [r.level]: bar[r.level] + 1 });
  }
  return [...bars.values()];
}

export function schoolHref(state: ExploreState, id: string): string {
  return `${state === "CA" ? "" : `/${state.toLowerCase()}`}/school/${id}`;
}

/** The columns and cells of one finding in rows.json: the same columns as /data/findings.csv, plus the state last. */
export type CsvCells = readonly (string | number | boolean | null)[];
