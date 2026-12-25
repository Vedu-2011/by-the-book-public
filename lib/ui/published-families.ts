// The sentence families that have a page (/family/<id>), for the page itself and the sitemap.
import { loadAllResults, loadReuse } from "@/lib/ui/data";
import { familiesWithPages, type SentenceFamily } from "@/lib/ui/reuse";
import { inBuild, loadOtherStateResults } from "@/lib/ui/state-data";

/** Families with a page. Read once during `next build` (~1,000 family pages, one data snapshot); a server reads fresh. */
let familiesMemo: Map<string, SentenceFamily> | null = null;

export function publishedFamilies(): Map<string, SentenceFamily> {
  if (inBuild() && familiesMemo) return familiesMemo;
  const published = new Set([...loadAllResults(), ...loadOtherStateResults()].flatMap((r) => r.findings.map((f) => f.id)));
  const map = new Map(familiesWithPages(loadReuse(), published).map((f) => [f.id, f]));
  if (inBuild()) familiesMemo = map;
  return map;
}
