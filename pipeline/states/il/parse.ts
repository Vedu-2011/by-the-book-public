// Illinois: the ISBE "Directory of Educational Entities", sheet "1 Public Dist & Sch", saved as TSV by
// xls_to_tsv.py (which already drops administrator names, phones and street addresses) → School-shaped rows.
// IDs: ISBE's RCDTS code = Region(2) County(3) District(4) Type(2) School(4) — 15 characters; a charter's school
// part ends in "C" (e.g. "201C") and some district numbers carry a letter (e.g. "113A"). We keep that code in `cds`
// and the district's RCDT (11 characters) in `districtCds`.
import { z } from "zod";
import { SchoolSchema } from "@/lib/schema";
import { normalizeWebsite, type District } from "../../directory/parse";

export const IL_COLUMNS = [
  "CountyName",
  "RecType",
  "RCD",
  "Type",
  "School",
  "FacilityName",
  "City",
  "GradeServed",
  "NCES ID",
  "Website",
] as const;

type Column = (typeof IL_COLUMNS)[number];
type Row = Record<Column, string>;

export const IlSchoolSchema = SchoolSchema.extend({
  cds: z.string().regex(/^\d{5}[0-9A-Z]{4}\d{2}[0-9A-Z]{4}$/, "ISBE RCDTS code, 15 characters"),
  districtCds: z.string().regex(/^\d{5}[0-9A-Z]{4}\d{2}$/, "ISBE RCDT district code, 11 characters"),
  ncesId: z.string().regex(/^\d{12}$/).nullable(),
  state: z.literal("IL"),
}).strict();
export type IlSchool = z.infer<typeof IlSchoolSchema>;

/** Record types that are schools. Charters appear under their own record types. */
const SCHOOL_TYPES: Record<string, { charter: boolean }> = {
  Sch: { charter: false },
  "Dist Auth Chtr": { charter: true },
  "State Auth Chtr": { charter: true },
};
const DISTRICT_TYPES = new Set(["Dist", "State Auth Dist"]);

/** ISBE grade codes. "P" = prekindergarten (Illinois has no transitional kindergarten); "U" = ungraded. */
const RANK: Record<string, number> = {
  P: -1,
  K: 0,
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [String(i + 1), i + 1])),
};
const LABEL = (r: number): string => (r === -1 ? "PK" : r === 0 ? "K" : String(r));

export type IlGrades = { low: string; high: string; k5: boolean };

/**
 * "K-5" · "P,K" · "P-3,7-8" · "P-12,U". Each comma part is a grade or a span; "U" (ungraded) is ignored.
 * k5 = any part touches kindergarten–grade 5 (the grades 105 ILCS 5/27-715 covers). Unknown text → null.
 */
export function parseIlGrades(raw: string): IlGrades | null {
  const parts = raw.replace(/[–—]/g, "-").split(",").map((p) => p.trim()).filter((p) => p && p !== "U");
  if (parts.length === 0) return null;
  let low = Infinity;
  let high = -Infinity;
  let k5 = false;
  for (const p of parts) {
    const [a, b = a, extra] = p.split("-").map((x) => x.trim());
    if (extra !== undefined || !(a in RANK) || !(b in RANK) || RANK[a] > RANK[b]) return null;
    low = Math.min(low, RANK[a]);
    high = Math.max(high, RANK[b]);
    if (RANK[a] <= 5 && RANK[b] >= 0) k5 = true;
  }
  return { low: LABEL(low), high: LABEL(high), k5 };
}

export type IlDirectory = { schools: IlSchool[]; districts: District[]; skipped: Record<string, number> };

function toRows(text: string): Row[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.length > 0);
  if (lines.length === 0) throw new Error("The Illinois school file is empty.");
  const header = lines[0].split("\t").map((h) => h.trim());
  const missing = IL_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) throw new Error(`The Illinois school file is missing columns: ${missing.join(", ")}.`);
  return lines.slice(1).map((l) => {
    const cells = l.split("\t");
    const row = {} as Row;
    for (const c of IL_COLUMNS) row[c] = (cells[header.indexOf(c)] ?? "").trim();
    return row;
  });
}

/** Pure: parses the TSV text. Keeps public schools (district-run or charter) teaching any of K–5. */
export function parseIlDirectory(text: string): IlDirectory {
  const skipped: Record<string, number> = {};
  const skip = (why: string) => void (skipped[why] = (skipped[why] ?? 0) + 1);
  const schools: IlSchool[] = [];
  const districts: District[] = [];
  const districtName = new Map<string, string>();

  const rows = toRows(text).map((r) => ({ ...r, RecType: r.RecType.replace(/\s+/g, " ") }));
  for (const r of rows) {
    if (!DISTRICT_TYPES.has(r.RecType)) continue;
    const cds = `${r.RCD}${r.Type}`;
    districtName.set(cds, r.FacilityName);
    districts.push({ cds, name: r.FacilityName, county: r.CountyName, website: normalizeWebsite(r.Website) });
  }

  for (const r of rows) {
    const kind = SCHOOL_TYPES[r.RecType];
    if (!kind) {
      if (!DISTRICT_TYPES.has(r.RecType)) skip(`record type ${r.RecType || "blank"}`);
      continue;
    }
    const grades = parseIlGrades(r.GradeServed);
    if (!grades) {
      skip("no grade span");
      continue;
    }
    if (!grades.k5) {
      skip("no grades K–5");
      continue;
    }
    const districtCds = `${r.RCD}${r.Type}`;
    const parsed = IlSchoolSchema.safeParse({
      cds: `${r.RCD}${r.Type}${r.School}`,
      name: r.FacilityName,
      district: districtName.get(districtCds) ?? "",
      districtCds,
      county: r.CountyName,
      city: r.City,
      gradeLow: grades.low,
      gradeHigh: grades.high,
      charter: kind.charter,
      website: normalizeWebsite(r.Website),
      lat: null,
      lng: null,
      ncesId: /^\d{12}$/.test(r["NCES ID"]) ? r["NCES ID"] : null,
      state: "IL",
    });
    if (!parsed.success) {
      skip("missing code, name, district, county or city");
      continue;
    }
    schools.push(parsed.data);
  }
  schools.sort((a, b) => a.cds.localeCompare(b.cds));
  districts.sort((a, b) => a.cds.localeCompare(b.cds));
  return { schools, districts, skipped };
}
