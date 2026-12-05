import type { Doc } from "@/lib/schema";
import type { District } from "../../directory/parse";
import type { DocLink } from "../../fetch/run";
import { readSiteRecord, type SiteRecord } from "../../find/run";
import { readJsonl, writeFileAtomic } from "../../lib/log";
import type { OkSchool } from "./parse";
import { okPaths } from "./paths";
import { buildOkTargets } from "./targets";

const READ_COST_PER_FILE_USD = 0.0011;
export function countOkPickedFiles(docs: Doc[], links: DocLink[]) {
  const latest = new Map(docs.map((d) => [d.id, d]));
  const picked = [...new Set(links.map((l) => l.docId))].flatMap((id) => latest.has(id) ? [latest.get(id)!] : []);
  return { picked: picked.length, ok: picked.filter((d) => d.textStatus === "ok").length, scanned: picked.filter((d) => d.textStatus === "scanned").length, failed: picked.filter((d) => d.textStatus === "failed").length };
}
export function writeOkReport(schools: OkSchool[], districts: District[]) {
  const targets = buildOkTargets(districts, schools);
  const sites = targets.flatMap((t): SiteRecord[] => { const r = readSiteRecord(t); return r ? [r] : []; });
  const byStatus: Record<string, number> = {};
  for (const s of sites) byStatus[s.result.status] = (byStatus[s.result.status] ?? 0) + 1;
  const docs = readJsonl<Doc>(okPaths.documents());
  const links = readJsonl<DocLink>(okPaths.links());
  const files = countOkPickedFiles(docs, links);
  const report = {
    generatedAt: new Date().toISOString(),
    schools: schools.length,
    websites: {
      schoolSpecificListed: 0,
      districtListed: districts.filter((d) => d.website).length,
      schoolsWithDistrictWebsiteFallback: schools.filter((s) => s.websiteSource === "district").length,
      schoolsWithoutDistrictWebsite: schools.filter((s) => s.websiteSource === "none").length,
    },
    sites: { total: targets.length, crawled: sites.length, byStatus },
    files,
    estimatedReadCostUsd: Math.round(files.ok * READ_COST_PER_FILE_USD * 10000) / 10000,
  };
  writeFileAtomic(okPaths.report(), `${JSON.stringify(report, null, 2)}\n`);
  return report;
}
