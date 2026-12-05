// Minnesota crawl coverage and estimated reading cost; no AI reads happen in this module.
import type { Doc } from "@/lib/schema";
import { computeCoverage, loadCoverageInput, totals } from "../../coverage";
import type { DocLink } from "../../fetch/run";
import type { District } from "../../directory/parse";
import { readSiteRecord, type SiteRecord } from "../../find/run";
import { buildTargets } from "../../find/targets";
import { writeFileAtomic } from "../../lib/log";
import type { MnSchool } from "./parse";
import { mnPaths } from "./paths";

export const READ_COST_PER_FILE_USD = 0.0011;
export type MnReport = {
  generatedAt: string;
  schools: number;
  sites: { total: number; crawled: number; byStatus: Record<string, number> };
  totals: ReturnType<typeof totals>;
  files: { picked: number; ok: number; scanned: number; failed: number };
  estimatedReadCostUsd: number;
};

export function countPickedFiles(docs: Doc[], links: DocLink[]): MnReport["files"] {
  const latest = new Map(docs.map((doc) => [doc.id, doc]));
  const picked = [...new Set(links.map((link) => link.docId))].flatMap((id) => (latest.has(id) ? [latest.get(id)!] : []));
  const count = (status: Doc["textStatus"]) => picked.filter((doc) => doc.textStatus === status).length;
  return { picked: picked.length, ok: count("ok"), scanned: count("scanned"), failed: count("failed") };
}

export function estimateCost(readableFiles: number): number {
  return Math.round(readableFiles * READ_COST_PER_FILE_USD * 10_000) / 10_000;
}

export function writeMnReport(schools: MnSchool[], districts: District[]): MnReport {
  const targets = buildTargets(schools, districts);
  const sites = targets.flatMap((target): SiteRecord[] => {
    const site = readSiteRecord(target);
    return site ? [site] : [];
  });
  const byStatus: Record<string, number> = {};
  for (const site of sites) byStatus[site.result.status] = (byStatus[site.result.status] ?? 0) + 1;
  const input = loadCoverageInput(schools, sites);
  const { coverage } = computeCoverage(input, new Date());
  const files = countPickedFiles(input.docs, input.links);
  const report: MnReport = {
    generatedAt: coverage.generatedAt,
    schools: schools.length,
    sites: { total: targets.length, crawled: sites.length, byStatus },
    totals: totals(coverage),
    files,
    estimatedReadCostUsd: estimateCost(files.ok),
  };
  writeFileAtomic(mnPaths.report(), JSON.stringify({ ...report, counties: coverage.counties }, null, 2) + "\n");
  return report;
}
