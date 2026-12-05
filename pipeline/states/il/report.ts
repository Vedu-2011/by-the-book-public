// Step 5: what did the Illinois crawl get? Reuses the shared coverage buckets (pipeline/coverage.ts) and writes
// $DATA_DIR/states/il/report.json. Raw counts, no rounding (except the cost estimate, to 4 decimals).
import type { Doc } from "@/lib/schema";
import { computeCoverage, loadCoverageInput, totals } from "../../coverage";
import type { District } from "../../directory/parse";
import type { DocLink } from "../../fetch/run";
import { readSiteRecord, type SiteRecord } from "../../find/run";
import { buildTargets } from "../../find/targets";
import { writeFileAtomic } from "../../lib/log";
import type { IlSchool } from "./parse";
import { ilPaths } from "./paths";

/** Current engine cost per handbook file read (planner's figure from the statewide California run). */
export const READ_COST_PER_FILE_USD = 0.0011;

export type IlReport = {
  generatedAt: string;
  schools: number;
  sites: { total: number; crawled: number; byStatus: Record<string, number> };
  totals: ReturnType<typeof totals>;
  files: { picked: number; ok: number; scanned: number; failed: number };
  estimatedReadCostUsd: number;
};

/** Pure: counts files in the pick list (raw/doc-links.jsonl), by text status. */
export function countPickedFiles(docs: Doc[], links: DocLink[]): IlReport["files"] {
  const latest = new Map(docs.map((d) => [d.id, d])); // last line per id wins (documents.jsonl is append-only)
  const picked = [...new Set(links.map((l) => l.docId))].flatMap((id) => (latest.get(id) ? [latest.get(id)!] : []));
  const by = (s: Doc["textStatus"]) => picked.filter((d) => d.textStatus === s).length;
  return { picked: picked.length, ok: by("ok"), scanned: by("scanned"), failed: by("failed") };
}

export function estimateCost(readableFiles: number): number {
  return Math.round(readableFiles * READ_COST_PER_FILE_USD * 10_000) / 10_000;
}

export function writeIlReport(schools: IlSchool[], districts: District[]): IlReport {
  const targets = buildTargets(schools, districts);
  const sites = targets.flatMap((t): SiteRecord[] => {
    const r = readSiteRecord(t);
    return r ? [r] : [];
  });
  const byStatus: Record<string, number> = {};
  for (const s of sites) byStatus[s.result.status] = (byStatus[s.result.status] ?? 0) + 1;
  const input = loadCoverageInput(schools, sites);
  const { coverage } = computeCoverage(input, new Date());
  const files = countPickedFiles(input.docs, input.links);
  const report: IlReport = {
    generatedAt: coverage.generatedAt,
    schools: schools.length,
    sites: { total: targets.length, crawled: sites.length, byStatus },
    totals: totals(coverage),
    files,
    estimatedReadCostUsd: estimateCost(files.ok),
  };
  writeFileAtomic(ilPaths.report(), `${JSON.stringify({ ...report, counties: coverage.counties }, null, 2)}\n`);
  return report;
}
