// Oklahoma OSDE directory workbooks → school-shaped rows. The school workbook has no website field, so
// district URLs are joined by the official Co/Dist Code and recorded as district-site fallbacks.
import { z } from "zod";
import { normalizeWebsite, type District } from "../../directory/parse";

export const OkSchoolSchema = z.object({
  cds: z.string().regex(/^\d{2}-[A-Z]\d{3}:\d{1,4}$/),
  name: z.string().min(1),
  district: z.string().min(1),
  districtCds: z.string().regex(/^\d{2}-[A-Z]\d{3}$/),
  county: z.string().min(1),
  city: z.string().min(1),
  gradeLow: z.string().min(1),
  gradeHigh: z.string().min(1),
  website: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  state: z.literal("OK"),
  websiteSource: z.enum(["district", "none"]),
}).strict();
export type OkSchool = z.infer<typeof OkSchoolSchema>;

type DistrictRow = { county: string; code: string; name: string; city: string; website: string };

function safeWebsite(raw: string): string | null {
  const value = raw.trim();
  const explicitScheme = value.match(/^([a-z][a-z\d+.-]*):/i)?.[1].toLowerCase();
  if (explicitScheme && explicitScheme !== "http" && explicitScheme !== "https" &&
      (value.slice(explicitScheme.length + 1).startsWith("//") || ["javascript", "file", "ftp", "data", "mailto", "tel", "blob"].includes(explicitScheme))) {
    return null;
  }
  const website = normalizeWebsite(raw);
  if (!website) return null;
  const parsed = new URL(website);
  return parsed.protocol === "http:" || parsed.protocol === "https:"
    ? parsed.username || parsed.password ? null : website
    : null;
}

function rows(text: string): string[][] {
  return text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean).map((line) => line.split("\t").map((x) => x.trim()));
}

function parseGrades(raw: string): { low: string; high: string; qualifies: boolean } | null {
  const rank: Record<string, number> = { PK: -1, P: -1, KG: 0, K: 0, ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [String(i + 1), i + 1])) };
  const match = raw.trim().toUpperCase().replace(/[–—]/g, "-").match(/^(PK|KG|P|K|\d{1,2})(?:\s*-\s*(PK|KG|P|K|\d{1,2}))?$/);
  if (!match) return null;
  const grade = (value: string) => /^\d+$/.test(value) ? String(Number(value)) : value;
  const lo = grade(match[1]);
  const hi = grade(match[2] ?? match[1]);
  if (!(lo in rank)) return null;
  if (!(hi in rank) || rank[lo] > rank[hi]) return null;
  const label = (g: string) => g === "P" ? "PK" : g === "KG" ? "K" : g;
  return { low: label(lo), high: label(hi), qualifies: rank[lo] <= 5 && rank[hi] >= 0 };
}

function records<T extends string>(text: string, headerLine: number, required: T[], names: Record<T, string>): Record<T, string>[] {
  const all = rows(text);
  const header = all[headerLine - 1] ?? [];
  const missing = required.filter((k) => !header.includes(names[k]));
  if (missing.length) throw new Error(`OSDE directory is missing columns: ${missing.map((x) => names[x]).join(", ")}`);
  return all.slice(headerLine).map((cells) => Object.fromEntries(required.map((key) => [key, cells[header.indexOf(names[key])] ?? ""])) as Record<T, string>);
}

export type OkDirectory = { schools: OkSchool[]; districts: District[]; skipped: Record<string, number>; website: { districtFallback: number; missing: number } };

export function parseOkDirectory(schoolsTsv: string, districtsTsv: string): OkDirectory {
  const sr = records(schoolsTsv, 1, ["county", "districtCode", "siteCode", "name", "city", "grades"] as const, {
    county: "County Name", districtCode: "Co/Dist Code", siteCode: "Site Code", name: "School Site", city: "Physical City", grades: "Grades  (Low-High)",
  });
  const dr = records(districtsTsv, 1, ["county", "code", "name", "city", "website"] as const, {
    county: "County Name", code: "Code", name: "District Name", city: "Physical City", website: "Web Site URL",
  });
  const districtRows: DistrictRow[] = dr.map((r) => ({ ...r, website: safeWebsite(r.website) ?? "" }));
  const districtByCode = new Map(districtRows.map((r) => [r.code, r]));
  const districts: District[] = districtRows.map((d) => ({ cds: d.code, name: d.name, county: d.county, website: d.website || null }));
  const skipped: Record<string, number> = {};
  const skip = (reason: string) => { skipped[reason] = (skipped[reason] ?? 0) + 1; };
  const schoolsByCds = new Map<string, OkSchool>();
  let districtFallback = 0;
  let missing = 0;
  for (const r of sr) {
    const g = parseGrades(r.grades);
    if (!g) { skip("unknown grade span"); continue; }
    if (!g.qualifies) { skip("no grades K–5"); continue; }
    const district = districtByCode.get(r.districtCode);
    if (!district) { skip("district code not found"); continue; }
    const website = district.website || null;
    const parsed = OkSchoolSchema.safeParse({
      // Preserve OSDE's source spelling; zero-padding would change the official site identifier.
      cds: `${r.districtCode}:${r.siteCode}`,
      name: r.name,
      district: district.name,
      districtCds: r.districtCode,
      county: r.county,
      city: r.city || district.city,
      gradeLow: g.low,
      gradeHigh: g.high,
      website,
      lat: null,
      lng: null,
      state: "OK",
      websiteSource: website ? "district" : "none",
    });
    if (!parsed.success) { skip("invalid public-school row"); continue; }
    const prior = schoolsByCds.get(parsed.data.cds);
    if (prior) {
      // OSDE's workbook can repeat the same site row. Ignore exact repeats, but fail closed if
      // one official site ID has conflicting public attributes instead of choosing arbitrarily.
      if (JSON.stringify(prior) !== JSON.stringify(parsed.data)) {
        throw new Error(`OSDE directory has conflicting rows for school site ${parsed.data.cds}`);
      }
      continue;
    }
    schoolsByCds.set(parsed.data.cds, parsed.data);
    if (website) districtFallback += 1; else missing += 1;
  }
  const schools = [...schoolsByCds.values()];
  schools.sort((a, b) => a.cds.localeCompare(b.cds));
  return { schools, districts, skipped, website: { districtFallback, missing } };
}
