// Turns the state's tab-delimited "Public Schools and Districts" file into School records.
// Column names come from the file's own header row (checked Nov 25, 2026: the header says "WebSite" and "Ext",
// while the field-list page says "Website" and "Phone Ext"), so we look columns up by name and fail loudly
// if one we need is missing.
// We never copy the phone, fax or administrator-name columns: no personal details are kept.
import { SchoolSchema, type School } from "@/lib/schema";

export const REQUIRED_COLUMNS = [
  "CDSCode",
  "StatusType",
  "County",
  "District",
  "School",
  "City",
  "WebSite",
  "Charter",
  "SOC",
  "GSoffered",
  "GSserved",
  "Latitude",
  "Longitude",
] as const;

type Column = (typeof REQUIRED_COLUMNS)[number];
type Row = Record<Column, string>;

/** School types that never teach TK–6 in a regular program: preschool, adult education, ROC/ROP. */
const EXCLUDED_SOC = new Set(["08", "70", "98"]);

/** Grade order used by the state file. "P" = prekindergarten (includes transitional kindergarten). */
const GRADE_RANK: Record<string, number> = {
  P: -1,
  K: 0,
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [String(i + 1), i + 1])),
  Adult: 13,
};

const NO_DATA = new Set(["", "No Data"]);

function clean(value: string | undefined): string {
  const v = (value ?? "").trim();
  return NO_DATA.has(v) ? "" : v;
}

export type GradeSpan = { low: string; high: string };

/** "K-5" → {K,5}; "P" → {P,P}; "P-Adult" → {P,Adult}. Unknown text → null. */
export function parseGradeSpan(span: string): GradeSpan | null {
  const s = clean(span).replace(/[–—]/g, "-");
  if (!s) return null;
  const parts = s.split("-").map((p) => p.trim());
  if (parts.length > 2) return null;
  const [low, high = low] = parts;
  if (!(low in GRADE_RANK) || !(high in GRADE_RANK)) return null;
  if (GRADE_RANK[low] > GRADE_RANK[high]) return null;
  return { low, high };
}

/** True when the span includes kindergarten or any of grades 1–6 (TK counts as kindergarten). */
export function teachesTkTo6(span: GradeSpan): boolean {
  return GRADE_RANK[span.low] <= 6 && GRADE_RANK[span.high] >= 0;
}

/** How grades are shown on the site. The state's "P" is shown as "TK" (P includes transitional kindergarten). */
function displayGrade(g: string): string {
  return g === "P" ? "TK" : g;
}

export function normalizeWebsite(raw: string): string | null {
  const v = clean(raw);
  if (!v) return null;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function parseCoord(raw: string): number | null {
  const v = clean(raw);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function districtCdsOf(cds: string): string {
  return `${cds.slice(0, 7)}0000000`;
}

export type District = { cds: string; name: string; county: string; website: string | null };

export type DirectoryResult = {
  schools: School[];
  districts: District[];
  skipped: Record<string, number>;
};

function splitRows(text: string): { header: string[]; rows: string[][] } {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.length > 0);
  if (lines.length === 0) throw new Error("The school file is empty.");
  const header = lines[0].split("\t").map((h) => h.trim());
  return { header, rows: lines.slice(1).map((l) => l.split("\t")) };
}

function toRow(header: string[], cells: string[]): Row {
  const row = {} as Row;
  for (const col of REQUIRED_COLUMNS) row[col] = cells[header.indexOf(col)] ?? "";
  return row;
}

/** Parses the whole state file. Pure: no file or network access. */
export function parseDirectory(text: string): DirectoryResult {
  const { header, rows } = splitRows(text);
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length > 0) {
    throw new Error(`The school file is missing columns: ${missing.join(", ")}. Re-read the field list.`);
  }

  const skipped: Record<string, number> = {};
  const skip = (why: string) => {
    skipped[why] = (skipped[why] ?? 0) + 1;
  };
  const schools: School[] = [];
  const districts: District[] = [];

  for (const cells of rows) {
    const r = toRow(header, cells);
    const cds = clean(r.CDSCode);
    if (!/^\d{14}$/.test(cds)) {
      skip("bad CDS code");
      continue;
    }
    if (clean(r.StatusType) !== "Active") {
      skip("not active");
      continue;
    }
    if (cds.endsWith("0000000")) {
      districts.push({
        cds,
        name: clean(r.District),
        county: clean(r.County),
        website: normalizeWebsite(r.WebSite),
      });
      continue;
    }
    if (EXCLUDED_SOC.has(clean(r.SOC))) {
      skip("preschool, adult or ROC/ROP");
      continue;
    }
    // Grades offered first; if those miss TK–6 (or are blank), the grades actually served can still qualify.
    const offered = parseGradeSpan(r.GSoffered);
    const served = parseGradeSpan(r.GSserved);
    const span = [offered, served].find((g): g is GradeSpan => !!g && teachesTkTo6(g)) ?? null;
    if (!offered && !served) {
      skip("no grade span");
      continue;
    }
    if (!span) {
      skip("no grades TK–6");
      continue;
    }
    const school = {
      cds,
      name: clean(r.School),
      district: clean(r.District),
      districtCds: districtCdsOf(cds),
      county: clean(r.County),
      city: clean(r.City),
      gradeLow: displayGrade(span.low),
      gradeHigh: displayGrade(span.high),
      charter: clean(r.Charter) === "Y",
      website: normalizeWebsite(r.WebSite),
      lat: parseCoord(r.Latitude),
      lng: parseCoord(r.Longitude),
    };
    const parsed = SchoolSchema.safeParse(school);
    if (!parsed.success) {
      skip("missing name, district, county or city");
      continue;
    }
    schools.push(parsed.data);
  }

  schools.sort((a, b) => a.cds.localeCompare(b.cds));
  districts.sort((a, b) => a.cds.localeCompare(b.cds));
  return { schools, districts, skipped };
}

export function countByCounty(schools: School[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const s of schools) counts.set(s.county, (counts.get(s.county) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}
