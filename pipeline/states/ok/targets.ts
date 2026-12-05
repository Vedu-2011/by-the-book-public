import type { District } from "../../directory/parse";
import type { Target } from "../../find/targets";
import { siteKey } from "../../lib/site";
import type { OkSchool } from "./parse";

/** The OSDE files provide district website URLs, not school URLs; keep every target at district scope. */
export function buildOkTargets(districts: District[], schools: OkSchool[]): Target[] {
  const schoolsByDistrict = new Map<string, string[]>();
  for (const school of schools) schoolsByDistrict.set(school.districtCds, [...(schoolsByDistrict.get(school.districtCds) ?? []), school.cds]);
  return districts
    .filter((d): d is District & { website: string } => !!d.website)
    .filter((d) => schoolsByDistrict.has(d.cds))
    .map((d) => ({ url: d.website, scope: "district" as const, cds: schoolsByDistrict.get(d.cds)!, districtCds: d.cds, siteKey: siteKey(new URL(d.website).hostname) }))
    .sort((a, b) => a.siteKey.localeCompare(b.siteKey) || a.url.localeCompare(b.url) || a.districtCds.localeCompare(b.districtCds));
}
