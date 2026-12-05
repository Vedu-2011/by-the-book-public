// Which websites to crawl: each school's own site and its district's site, each unique URL once.
// A district-run school whose website IS its district's website gets only the district crawl (scope "district").
import type { School } from "@/lib/schema";
import type { District } from "../directory/parse";
import { siteKey } from "../lib/site";

export type Target = {
  url: string;
  scope: "school" | "district";
  /** Schools that list this site as their own (empty for a district site). */
  cds: string[];
  districtCds: string;
  siteKey: string;
};

function sameUrl(a: string, b: string): boolean {
  const norm = (u: string) => {
    const x = new URL(u);
    return `${x.hostname.replace(/^www\./, "")}${x.pathname.replace(/\/+$/, "")}`.toLowerCase();
  };
  try {
    return norm(a) === norm(b);
  } catch {
    return false;
  }
}

/**
 * One key per crawl target. District targets include the district code: two districts can list the same
 * website (a county office and its city's district, for example), and each must keep its own results.
 */
export function targetKey(t: { scope: "school" | "district"; districtCds: string }, url: string): string {
  return t.scope === "district" ? `district ${t.districtCds} ${url}` : `school ${url}`;
}

export function buildTargets(schools: School[], districts: District[]): Target[] {
  const districtByCds = new Map(districts.map((d) => [d.cds, d]));
  const byUrl = new Map<string, Target>();
  const add = (t: Omit<Target, "siteKey">) => {
    const key = targetKey(t, t.url);
    const prev = byUrl.get(key);
    if (prev) {
      prev.cds.push(...t.cds.filter((c) => !prev.cds.includes(c)));
      return;
    }
    byUrl.set(key, { ...t, cds: [...t.cds], siteKey: siteKey(new URL(t.url).hostname) });
  };

  for (const s of schools) {
    const d = districtByCds.get(s.districtCds);
    if (d?.website) add({ url: d.website, scope: "district", cds: [], districtCds: d.cds });
    // A district-run school whose site IS the district site is covered by the district crawl. A charter is not
    // (charters don't inherit district files), so it keeps its own target; that second crawl is served from the cache.
    const sharesDistrictSite = !!(s.website && d?.website && sameUrl(s.website, d.website));
    if (s.website && !(sharesDistrictSite && !s.charter)) {
      add({ url: s.website, scope: "school", cds: [s.cds], districtCds: s.districtCds });
    }
  }
  return [...byUrl.values()].sort((a, b) => a.siteKey.localeCompare(b.siteKey) || a.url.localeCompare(b.url));
}
