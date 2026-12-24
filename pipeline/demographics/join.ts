// Joins NCES district facts (CCD directory + membership, EDGE locale) to every district in our data.
// Pure functions only: build.ts does the downloads and file writes. No AI, no paid API.

export type LocaleGroup = "city" | "suburb" | "town" | "rural";
export type SizeBand = "under 1,000" | "1,000-4,999" | "5,000-24,999" | "25,000+";
export type Source = "handbook_dataset" | "state_crawl" | "national_sample";
export type JoinMethod = "nces_id" | "state_id" | "name";

/** One district we hold data for, as our own files name it (before the NCES join). */
export interface WantedDistrict {
  state: string;
  /** NCES LEA id when our file has it (7 digits). */
  leaid: string | null;
  /** The state's own district code when that is all we have (e.g. Oklahoma "01-C019"). */
  stateCode: string | null;
  name: string;
  source: Source;
  handbooks: number;
  handbooksWithClear: number;
}

export interface NcesDistrict {
  leaid: string;
  stLeaid: string;
  state: string;
  name: string;
  leaType: string;
  charterLea: string;
  operationalSchools: number | null;
}

export interface DemographicsRow {
  leaid: string;
  st_leaid: string;
  state: string;
  lea_name: string;
  our_name: string;
  lea_type: string;
  charter_lea: string;
  operational_schools: number | null;
  enrollment: number | null;
  size_band: SizeBand | "";
  locale_code: string;
  locale_group: LocaleGroup | "";
  in_handbook_dataset: boolean;
  handbooks_in_dataset: number;
  handbooks_with_clear_finding: number;
  in_state_crawl: boolean;
  in_national_sample: boolean;
  join_method: JoinMethod;
}

export interface Unmatched {
  state: string;
  id: string;
  name: string;
  source: Source;
  reason: string;
}

// Enrollment band edges (students). Chosen to split our districts into groups of useful size; documented in the codebook.
const BAND_SMALL = 1_000;
const BAND_MEDIUM = 5_000;
const BAND_LARGE = 25_000;

export function sizeBand(enrollment: number | null): SizeBand | "" {
  if (enrollment === null) return "";
  if (enrollment < BAND_SMALL) return "under 1,000";
  if (enrollment < BAND_MEDIUM) return "1,000-4,999";
  if (enrollment < BAND_LARGE) return "5,000-24,999";
  return "25,000+";
}

/** NCES EDGE locale code (11-43) → the four groups. */
export function localeGroupOf(code: string): LocaleGroup | "" {
  const first = code.trim()[0];
  return ({ "1": "city", "2": "suburb", "3": "town", "4": "rural" } as const)[first ?? ""] ?? "";
}

/**
 * Our state's own district code → the CCD ST_LEAID it should match. Returns null when the state's codes are
 * already NCES ids or we have no rule for the format.
 */
export function stateLeaidOf(state: string, code: string): string | null {
  const c = code.trim().toUpperCase();
  if (state === "OK" && /^\d{2}-[A-Z]\d{3}$/.test(c)) return `OK-${c.slice(0, 2)}-${c.slice(3)}`;
  if (state === "IL" && /^\d{11,15}$/.test(c)) return `IL-${c.slice(0, 2)}-${c.slice(2, 5)}-${c.slice(5, 9)}-${c.slice(9, 11)}`;
  if (state === "WV") {
    const m = c.match(/^WV-D(\d{1,3})$/);
    if (m) return `WV-${m[1].padStart(2, "0")}00000`;
  }
  return null;
}

export function normalName(name: string): string {
  return name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
}

interface Index {
  byLeaid: Map<string, NcesDistrict>;
  byStLeaid: Map<string, NcesDistrict>;
  byName: Map<string, NcesDistrict[]>;
}

export function indexNces(rows: readonly NcesDistrict[]): Index {
  const byName = new Map<string, NcesDistrict[]>();
  for (const r of rows) {
    const key = `${r.state}|${normalName(r.name)}`;
    byName.set(key, [...(byName.get(key) ?? []), r]);
  }
  return {
    byLeaid: new Map(rows.map((r) => [r.leaid, r])),
    byStLeaid: new Map(rows.map((r) => [r.stLeaid.toUpperCase(), r])),
    byName,
  };
}

/** Find one wanted district in NCES: by NCES id, then by state code, then by a unique exact name in its state. */
export function matchDistrict(w: WantedDistrict, index: Index): { nces: NcesDistrict; method: JoinMethod } | { reason: string } {
  if (w.leaid) {
    const hit = index.byLeaid.get(w.leaid);
    return hit ? { nces: hit, method: "nces_id" } : { reason: "NCES id not in the 2024-25 CCD directory" };
  }
  const st = w.stateCode ? stateLeaidOf(w.state, w.stateCode) : null;
  const byState = st ? index.byStLeaid.get(st) : undefined;
  if (byState) return { nces: byState, method: "state_id" };
  const named = index.byName.get(`${w.state}|${normalName(w.name)}`) ?? [];
  if (named.length === 1) return { nces: named[0], method: "name" };
  if (named.length > 1) return { reason: `name matches ${named.length} NCES districts` };
  return { reason: st ? `state code ${st} not in CCD and no exact name match` : "no NCES id, state code rule or exact name match" };
}

/** Merge wanted districts, join them to NCES, and return one row per NCES district plus the ones we could not match. */
export function joinDemographics(
  wanted: readonly WantedDistrict[],
  nces: readonly NcesDistrict[],
  enrollment: ReadonlyMap<string, number>,
  locale: ReadonlyMap<string, string>,
): { rows: DemographicsRow[]; unmatched: Unmatched[] } {
  const index = indexNces(nces);
  const rows = new Map<string, DemographicsRow>();
  const unmatched = new Map<string, Unmatched>();
  for (const w of wanted) {
    const hit = matchDistrict(w, index);
    if ("reason" in hit) {
      const id = w.leaid ?? w.stateCode ?? w.name;
      const key = `${w.state}|${id}|${w.source}`;
      if (!unmatched.has(key)) unmatched.set(key, { state: w.state, id, name: w.name, source: w.source, reason: hit.reason });
      continue;
    }
    const n = hit.nces;
    const prev = rows.get(n.leaid);
    const localeCode = locale.get(n.leaid) ?? "";
    const enrolled = enrollment.get(n.leaid) ?? null;
    const base: DemographicsRow = prev ?? {
      leaid: n.leaid,
      st_leaid: n.stLeaid,
      state: n.state,
      lea_name: n.name,
      our_name: w.name,
      lea_type: n.leaType,
      charter_lea: n.charterLea,
      operational_schools: n.operationalSchools,
      enrollment: enrolled,
      size_band: sizeBand(enrolled),
      locale_code: localeCode,
      locale_group: localeGroupOf(localeCode),
      in_handbook_dataset: false,
      handbooks_in_dataset: 0,
      handbooks_with_clear_finding: 0,
      in_state_crawl: false,
      in_national_sample: false,
      join_method: hit.method,
    };
    rows.set(n.leaid, {
      ...base,
      in_handbook_dataset: base.in_handbook_dataset || w.source === "handbook_dataset",
      handbooks_in_dataset: base.handbooks_in_dataset + w.handbooks,
      handbooks_with_clear_finding: base.handbooks_with_clear_finding + w.handbooksWithClear,
      in_state_crawl: base.in_state_crawl || w.source === "state_crawl",
      in_national_sample: base.in_national_sample || w.source === "national_sample",
    });
  }
  const sorted = [...rows.values()].sort((a, b) => a.state.localeCompare(b.state) || a.leaid.localeCompare(b.leaid));
  return { rows: sorted, unmatched: [...unmatched.values()].sort((a, b) => a.state.localeCompare(b.state) || a.id.localeCompare(b.id)) };
}

/** Joined / wanted per state and source: the join rate the codebook reports. */
export function joinRates(wanted: readonly WantedDistrict[], nces: readonly NcesDistrict[]): Array<{ state: string; source: Source; wanted: number; matched: number }> {
  // Counted in distinct districts: matched rows by the NCES id they resolve to (so two
  // spellings of one district count once), unmatched rows by their own id.
  const index = indexNces(nces);
  const key = (w: { state: string; source: Source }) => `${w.state}|${w.source}`;
  const hits = new Map<string, Set<string>>();
  const misses = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, k: string, id: string) => m.set(k, (m.get(k) ?? new Set<string>()).add(id));
  for (const w of wanted) {
    const hit = matchDistrict(w, index);
    if ("reason" in hit) add(misses, key(w), w.leaid ?? w.stateCode ?? w.name);
    else add(hits, key(w), hit.nces.leaid);
  }
  const keys = new Set([...hits.keys(), ...misses.keys()]);
  return [...keys]
    .map((k) => {
      const [state, source] = k.split("|") as [string, Source];
      const matched = hits.get(k)?.size ?? 0;
      return { state, source, wanted: matched + (misses.get(k)?.size ?? 0), matched };
    })
    .sort((a, b) => a.source.localeCompare(b.source) || a.state.localeCompare(b.state));
}

/** Wilson score interval (95%) for k successes out of n. */
export function wilson(k: number, n: number, z = 1.96): { low: number; high: number } {
  if (n === 0) return { low: 0, high: 0 };
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

const COLUMNS: Array<keyof DemographicsRow> = [
  "leaid", "st_leaid", "state", "lea_name", "our_name", "lea_type", "charter_lea", "operational_schools", "enrollment",
  "size_band", "locale_code", "locale_group", "in_handbook_dataset", "handbooks_in_dataset", "handbooks_with_clear_finding",
  "in_state_crawl", "in_national_sample", "join_method",
];

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: readonly DemographicsRow[]): string {
  return [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(","))].join("\n") + "\n";
}

export const DEMOGRAPHICS_COLUMNS = COLUMNS;
