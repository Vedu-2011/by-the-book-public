// County numbers for /map. Counts current HANDBOOK FAMILIES, like the home page (lib/ui/families.ts): a district file
// counts once per county, and a handbook read in several school years counts once. share = families with a clear,
// open finding ÷ families read. A county with no handbook read has share null
// ("not read yet"), which the map shows as a pattern, never as zero.
import { currentFamilyByDocId } from "@/lib/ui/families";
import type { School, SchoolResult } from "@/lib/schema";

export interface CountyStats {
  key: string;
  schools: number;
  schoolsChecked: number; // schools with a results file
  handbooksRead: number;
  handbooksWithClear: number;
  share: number | null;
  bucket: Bucket | null;
}

/** 0 = read, nothing clear · 1 = up to 10% · 2 = up to 25% · 3 = up to 50% · 4 = more than 50% */
export type Bucket = 0 | 1 | 2 | 3 | 4;
export const BUCKET_LIMITS = [0, 0.1, 0.25, 0.5] as const;

/** Fill for each bucket: mid blue = read, nothing found; then the red-pen tint → the red pen for the shares
 *  (design polish: one accent, no yellow).
 *  Blue (not green) so "nothing found" never looks like the pale "up to 10%" tint on a projector or to someone
 *  with red-green color blindness: lightness 67 vs 93, and still far apart in deuteranopia/protanopia/tritanopia
 *  simulations (Machado 2009; ΔE 75 / 72 / 45). "Not read yet" uses a hatch pattern instead of any of these. */
export const BUCKET_FILL = ["#7ea6d6", "#fde7e4", "#f4a99f", "#e0574b", "#c8211b"] as const;

export function countyKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+county$/, "").replace(/\s+/g, " ").trim();
}

export function bucketFor(share: number | null): Bucket | null {
  if (share === null) return null;
  if (share === 0) return 0;
  if (share <= BUCKET_LIMITS[1]) return 1;
  if (share <= BUCKET_LIMITS[2]) return 2;
  if (share <= BUCKET_LIMITS[3]) return 3;
  return 4;
}

export function countyStats(schools: readonly School[], results: readonly SchoolResult[]): Map<string, CountyStats> {
  const countyOf = new Map(schools.map((s) => [s.cds, countyKey(s.county)]));
  const acc = new Map<string, { schools: number; checked: number; read: Set<string>; clear: Set<string> }>();
  const get = (key: string) => {
    let a = acc.get(key);
    if (!a) {
      a = { schools: 0, checked: 0, read: new Set(), clear: new Set() };
      acc.set(key, a);
    }
    return a;
  };

  // Count current handbook families, like the home page: a handbook read in three school years counts once.
  const family = currentFamilyByDocId(results);
  for (const s of schools) get(countyKey(s.county)).schools += 1;
  for (const r of results) {
    const key = countyOf.get(r.cds);
    if (!key) continue;
    const a = get(key);
    a.checked += 1;
    for (const d of r.docs) {
      const f = family.get(d.id);
      if (f) a.read.add(f);
    }
    for (const f of r.findings) {
      const fam = family.get(f.docId);
      if (fam && f.level === "clear" && f.status === "open") a.clear.add(fam);
    }
  }

  return new Map(
    [...acc].map(([key, a]) => {
      const share = a.read.size === 0 ? null : a.clear.size / a.read.size;
      return [
        key,
        {
          key,
          schools: a.schools,
          schoolsChecked: a.checked,
          handbooksRead: a.read.size,
          handbooksWithClear: a.clear.size,
          share,
          bucket: bucketFor(share),
        },
      ];
    }),
  );
}
