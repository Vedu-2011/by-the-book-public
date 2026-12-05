import { z } from "zod";
import { SchoolSchema } from "@/lib/schema";
import type { District } from "../../directory/parse";
import { normalizeWebsite } from "../../directory/parse";

export const CtSchoolSchema = SchoolSchema.extend({
  cds: z.string().regex(/^09\d{10}$/),
  districtCds: z.string().regex(/^09\d{5}$/),
  state: z.literal("CT"),
}).strict();
export type CtSchool = z.infer<typeof CtSchoolSchema>;

const HEADERS = ["ST", "SCH_NAME", "LEA_NAME", "LEAID", "NCESSCH", "MCITY", "WEBSITE", "SY_STATUS", "SCH_TYPE", "GSLO", "GSHI", "LEVEL"] as const;

/** RFC 4180 CSV reader, including quoted commas, quotes, and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(field); field = "";
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const COUNTY: Record<string, string> = {
  "001": "Fairfield", "003": "Hartford", "005": "Litchfield", "007": "Middlesex",
  "009": "New Haven", "011": "New London", "013": "Tolland", "015": "Windham",
};
const GRADE: Record<string, number> = { PK: -1, KG: 0, K: 0, ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [String(i).padStart(2, "0"), i])) };
const gradeLabel = (value: string) => value === "KG" ? "K" : value === "PK" ? "PK" : String(Number(value));

function safeWebsite(raw: string): string | null {
  const value = raw.trim();
  const scheme = value.match(/^([a-z][a-z\d+.-]*):/i)?.[1].toLowerCase();
  if (scheme && !["http", "https"].includes(scheme)) return null;
  const normalized = normalizeWebsite(value);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? normalized : null;
  } catch { return null; }
}

export type CtDirectory = { schools: CtSchool[]; districts: District[]; skipped: Record<string, number> };

export function parseCtDirectory(text: string): CtDirectory {
  const all = parseCsv(text);
  const header = all[0] ?? [];
  const required = [...HEADERS, "CHARTER_TEXT"] as const;
  const missing = required.filter((key) => !header.includes(key));
  if (missing.length) throw new Error(`NCES directory is missing columns: ${missing.join(", ")}`);
  const idx = Object.fromEntries(required.map((key) => [key, header.indexOf(key)]));
  const records = all.slice(1).map((cells) => {
    const get = (key: typeof required[number]) => cells[idx[key]]?.trim() ?? "";
    const ncessch = get("NCESSCH");
    return {
      ST: get("ST"), SCH_NAME: get("SCH_NAME"), LEA_NAME: get("LEA_NAME"), LEAID: get("LEAID"),
      NCESSCH: ncessch, MCITY: get("MCITY"), WEBSITE: get("WEBSITE"), SY_STATUS: get("SY_STATUS"),
      SCH_TYPE: get("SCH_TYPE"), GSLO: get("GSLO"), GSHI: get("GSHI"), LEVEL: get("LEVEL"),
      countyFips: ncessch.slice(2, 5), charter: get("CHARTER_TEXT"),
    };
  });
  const districtsById = new Map<string, District>();
  for (const row of records) {
    if (row.ST !== "CT" || !/^09\d{5}$/.test(row.LEAID) || !row.LEA_NAME) continue;
    const county = COUNTY[row.countyFips] ?? "Unknown";
    districtsById.set(row.LEAID, {
      cds: row.LEAID, name: row.LEA_NAME, county: districtsById.get(row.LEAID)?.county ?? county,
      website: null,
    });
  }
  const districts = [...districtsById.values()].sort((a, b) => a.cds.localeCompare(b.cds));
  const districtById = new Map(districts.map((district) => [district.cds, district]));
  const skipped: Record<string, number> = {};
  const skip = (reason: string) => { skipped[reason] = (skipped[reason] ?? 0) + 1; };
  const schools: CtSchool[] = [];
  for (const row of records) {
    if (row.ST !== "CT") continue;
    if (row.SY_STATUS !== "1" || row.LEVEL !== "Elementary") { skip("not open elementary school"); continue; }
    const low = GRADE[row.GSLO];
    const high = GRADE[row.GSHI];
    if (low === undefined || high === undefined || low > high) { skip("unknown grade span"); continue; }
    if (low > 5 || high < 0) { skip("no grades K–5"); continue; }
    const district = districtById.get(row.LEAID);
    const parsed = CtSchoolSchema.safeParse({
      cds: row.NCESSCH, name: row.SCH_NAME, district: district?.name ?? row.LEA_NAME,
      districtCds: row.LEAID, county: COUNTY[row.countyFips] ?? "Unknown", city: row.MCITY || "Unknown",
      gradeLow: gradeLabel(row.GSLO), gradeHigh: gradeLabel(row.GSHI), charter: row.charter === "Yes",
      website: safeWebsite(row.WEBSITE), lat: null, lng: null, state: "CT",
    });
    if (!parsed.success) { skip("invalid public-school row"); continue; }
    schools.push(parsed.data);
  }
  schools.sort((a, b) => a.cds.localeCompare(b.cds));
  return { schools, districts, skipped };
}
