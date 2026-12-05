import { normalizeWebsite, type District } from "../../directory/parse";
import { z } from "zod";
import { SchoolSchema } from "@/lib/schema";

export const WvSchoolSchema = SchoolSchema.extend({
  cds: z.string().regex(/^WV-\d+-\d+$/),
  districtCds: z.string().regex(/^WV-D\d+$/),
  state: z.literal("WV"),
}).strict();
export type WvSchool = z.infer<typeof WvSchoolSchema>;
export type WvDirectory = { schools: WvSchool[]; districts: District[]; skipped: Record<string, number> };

function csvRows(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cell = ""; let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

function website(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const scheme = value.match(/^([a-z][a-z\d+.-]*):/i)?.[1].toLowerCase();
  if (scheme && scheme !== "http" && scheme !== "https") return null;
  const normalized = normalizeWebsite(value);
  if (!normalized) return null;
  try { const url = new URL(normalized); return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? normalized : null; }
  catch { return null; }
}

function grades(raw: string): { low: string; high: string } | null {
  const match = raw.trim().toUpperCase().replace(/[–—]/g, "-").match(/^(PK|K|\d{1,2})(?:\s*-\s*(PK|K|\d{1,2}))?$/);
  if (!match) return null;
  const rank = (g: string) => g === "PK" ? -1 : g === "K" ? 0 : Number(g);
  const low = match[1], high = match[2] ?? match[1];
  if (rank(low) > rank(high) || rank(high) > 12 || rank(low) < -1) return null;
  return { low, high };
}

const PUBLIC_TYPES = new Set(["ELEM", "MIDD", "SECO", "PRIM", "ALT", "NT"]);
const COLUMNS = ["district_id", "location_id", "type", "county", "name", "city", "url", "grades"] as const;

/** Parse the WVDE directory, dropping its addresses, ZIP codes, phone and fax columns. */
export function parseWvDirectory(source: string): WvDirectory {
  const rows = csvRows(source);
  const header = (rows[0] ?? []).map((cell) => cell.trim());
  const missing = COLUMNS.filter((column) => !header.includes(column));
  if (missing.length) throw new Error(`WVDE school directory is missing columns: ${missing.join(", ")}`);
  const at = Object.fromEntries(COLUMNS.map((column) => [column, header.indexOf(column)])) as Record<typeof COLUMNS[number], number>;
  const records = rows.slice(1).map((cells) => Object.fromEntries(COLUMNS.map((column) => [column, cells[at[column]]?.trim() ?? ""])) as Record<typeof COLUMNS[number], string>);
  const districtRows = records.filter((row) => row.type === "BOE" && row.district_id && row.name);
  const districtById = new Map(districtRows.map((row) => [row.district_id, row]));
  const districts: District[] = districtRows.map((row) => ({ cds: `WV-D${row.district_id}`, name: row.name, county: row.county || "Unknown", website: website(row.url) }));
  const skipped: Record<string, number> = {};
  const skip = (why: string) => { skipped[why] = (skipped[why] ?? 0) + 1; };
  const schools: WvSchool[] = [];
  for (const row of records) {
    if (!PUBLIC_TYPES.has(row.type)) { skip("not an included public school type"); continue; }
    if (!row.district_id || !row.location_id || !row.name) { skip("missing school identity"); continue; }
    const district = districtById.get(row.district_id);
    if (!district) { skip("district record not found"); continue; }
    const span = grades(row.grades);
    if (!span) { skip("missing or non-grade school span"); continue; }
    schools.push(WvSchoolSchema.parse({
      cds: `WV-${row.district_id}-${row.location_id}`, name: row.name, district: district.name,
      districtCds: `WV-D${row.district_id}`, county: row.county || district.county, city: row.city || "Unknown",
      gradeLow: span.low, gradeHigh: span.high, charter: false, website: website(row.url), lat: null, lng: null, state: "WV",
    }));
  }
  schools.sort((a, b) => a.cds.localeCompare(b.cds));
  return { schools, districts, skipped };
}
