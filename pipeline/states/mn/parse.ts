// Minnesota MDE ArcGIS public/charter school and district directory parser.
// Source fields are restricted to organization IDs, names, city, grades, websites, and point geometry.
import { z } from "zod";
import { SchoolSchema } from "@/lib/schema";
import type { District } from "../../directory/parse";
import { normalizeWebsite } from "../../directory/parse";

export const MnSchoolSchema = SchoolSchema.extend({
  cds: z.string().regex(/^\d{14}$/, "Minnesota state organization ID padded to 14 digits"),
  districtCds: z.string().regex(/^\d{14}$/),
  ncesId: z.string().regex(/^\d{12}$/).nullable(),
  state: z.literal("MN"),
}).strict();
export type MnSchool = z.infer<typeof MnSchoolSchema>;

export type MnSchoolRow = {
  ORGID_NUM: number | string;
  FORMID: string;
  distorgid: number | string;
  SCHNAME: string;
  CITY: string;
  GRADE: string;
  CLASS: string | number;
  FED_SCHNUM?: string | null;
  WEB_URL?: string | null;
  x: number;
  y: number;
  charter?: boolean;
};

export type MnDistrictRow = {
  SD_ORGID: number | string;
  FORMID: string;
  UNI_NAM: string;
  WEB_URL?: string | null;
};

export type MnCounty = { name: string; rings: number[][][] };

const RANK: Record<string, number> = { EC: -2, PK: -1, P: -1, K: 0, ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [String(i + 1), i + 1])) };
const LABEL = (n: number): string => (n === -2 ? "EC" : n === -1 ? "PK" : n === 0 ? "K" : String(n));

/** Reads comma-separated grades and spans such as `EC,PK,K-5,7-8`; malformed or unknown parts fail closed. */
export function parseMnGrades(raw: string): { low: string; high: string; elementary: boolean } | null {
  const parts = raw.toUpperCase().replace(/[–—]/g, "-").split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  let low = Infinity;
  let high = -Infinity;
  for (const part of parts) {
    const [a, b = a, extra] = part.split("-").map((p) => p.trim());
    if (extra !== undefined || !(a in RANK) || !(b in RANK) || RANK[a] > RANK[b]) return null;
    low = Math.min(low, RANK[a]);
    high = Math.max(high, RANK[b]);
  }
  return { low: LABEL(low), high: LABEL(high), elementary: low <= 5 && high >= 0 };
}

function pointInRing(x: number, y: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function countyAt(x: number, y: number, counties: MnCounty[]): string {
  for (const county of counties) {
    // ArcGIS polygon rings use even-odd containment, including holes and multipart counties.
    const inside = county.rings.reduce((result, ring) => result !== pointInRing(x, y, ring), false);
    if (inside) return county.name;
  }
  return "Unknown";
}

function organizationKey(value: number | string): string {
  return String(value).replace(/\.0$/, "");
}

function schoolCode(formId: string): string {
  const digits = formId.replace(/\D/g, "");
  return /^\d{9}$/.test(digits) ? digits.padEnd(14, "0") : "";
}

function districtCode(formId: string): string {
  const digits = formId.split("-").slice(0, 2).join("").replace(/\D/g, "");
  return /^\d{6}$/.test(digits) ? digits.padEnd(7, "0").padEnd(14, "0") : "";
}

function districtListCode(formId: string): string {
  const digits = formId.replace(/\D/g, "");
  return /^\d{6}$/.test(digits) ? digits.padEnd(7, "0").padEnd(14, "0") : "";
}

export type MnDirectory = { schools: MnSchool[]; districts: District[]; skipped: Record<string, number> };

/** Pure: retains public elementary school programs teaching any K–5 grade, with no contact fields. */
export function parseMnDirectory(schoolRows: MnSchoolRow[], districtRows: MnDistrictRow[], counties: MnCounty[]): MnDirectory {
  const skipped: Record<string, number> = {};
  const skip = (why: string) => void (skipped[why] = (skipped[why] ?? 0) + 1);
  const districts: District[] = districtRows.flatMap((row) => {
    const cds = districtListCode(row.FORMID);
    const name = row.UNI_NAM.trim();
    if (!cds || !name) return [];
    return [{ cds, name, county: "Unknown", website: normalizeWebsite(row.WEB_URL ?? "") }];
  });
  const districtById = new Map(districtRows.map((row) => [organizationKey(row.SD_ORGID), row]));
  const districtByCode = new Map(districts.map((district) => [district.cds, district]));
  const schools: MnSchool[] = [];
  for (const row of schoolRows) {
    if (String(row.CLASS) !== "10") {
      skip("not elementary classification");
      continue;
    }
    const grades = parseMnGrades(row.GRADE);
    if (!grades) {
      skip("unknown grade span");
      continue;
    }
    if (!grades.elementary) {
      skip("no grades K–5");
      continue;
    }
    const cds = schoolCode(row.FORMID);
    const joinedDistrict = row.charter ? undefined : districtById.get(organizationKey(row.distorgid));
    const fallbackCds = districtCode(row.FORMID);
    const districtCds = joinedDistrict ? districtListCode(joinedDistrict.FORMID) : fallbackCds;
    const district = districtByCode.get(districtCds);
    if (!joinedDistrict && !row.charter) skip("district join fallback (school retained)");
    const parsed = MnSchoolSchema.safeParse({
      cds,
      name: row.SCHNAME.trim(),
      district: district?.name || (row.charter ? row.SCHNAME.trim() : "Unknown"),
      districtCds,
      county: countyAt(row.x, row.y, counties),
      city: row.CITY.trim() || "Unknown",
      gradeLow: grades.low,
      gradeHigh: grades.high,
      charter: row.charter === true,
      website: normalizeWebsite(row.WEB_URL ?? ""),
      lat: row.y,
      lng: row.x,
      ncesId: /^\d{12}$/.test(row.FED_SCHNUM ?? "") ? row.FED_SCHNUM! : null,
      state: "MN",
    });
    if (!parsed.success) {
      skip("missing or invalid school field");
      continue;
    }
    schools.push(parsed.data);
    // A charter is its own statutory scope. Add a no-website scope record so it never inherits
    // an authorizer's handbook, while buildTargets can still resolve the school's scope ID.
    if (row.charter && !districtByCode.has(districtCds)) {
      const charterScope: District = { cds: districtCds, name: row.SCHNAME.trim(), county: "Unknown", website: "" };
      districts.push(charterScope);
      districtByCode.set(districtCds, charterScope);
    }
  }
  schools.sort((a, b) => a.cds.localeCompare(b.cds));
  districts.sort((a, b) => a.cds.localeCompare(b.cds));
  return { schools, districts, skipped };
}
