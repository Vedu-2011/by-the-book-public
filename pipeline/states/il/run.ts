// Step 4: crawl Illinois school + district sites and download handbook candidates, with the shared polite crawler
// (robots.txt, 1 request/second per site, HTTP cache, resumable). Everything lands in $DATA_DIR/states/il/.
// No AI reads happen here.
// Usage: npx tsx pipeline/states/il/run.ts [--workers 10] [--sample 20 --seed 1] [--report-only]
import { chooseFetchList, fetchAll, writeOutputs } from "../../fetch/run";
import type { CandidateLine } from "../../find/run";
import { crawlTargets, sampleSchools, writeCandidates } from "../../find/run";
import { buildTargets } from "../../find/targets";
import { argValue, log, readJsonl } from "../../lib/log";
import { paths } from "../../lib/paths";
import { loadIl } from "./load";
import type { IlSchool } from "./parse";
import { IL_DIR, pointPipelineAtIl } from "./paths";
import { writeIlReport } from "./report";

async function main(): Promise<void> {
  pointPipelineAtIl();
  const started = Date.now();
  const { schools: all, districts } = loadIl();
  const sample = argValue("--sample");
  // sampleSchools returns a subset of the same objects, so the Illinois fields are still there.
  const schools = sample ? (sampleSchools(all, Number(sample), Number(argValue("--seed") ?? "1")) as IlSchool[]) : all;
  const targets = buildTargets(schools, districts);
  log(`IL run start: ${schools.length} schools, ${targets.length} sites, data in ${IL_DIR}`);
  if (!process.argv.includes("--report-only")) {
    await crawlTargets(targets, Number(argValue("--workers") ?? "10"));
    writeCandidates(targets);
    const items = chooseFetchList(readJsonl<CandidateLine>(paths.candidates()));
    await fetchAll(items, 6);
    writeOutputs(items);
  }
  const r = writeIlReport(schools, districts);
  log(`IL report: ${JSON.stringify(r.totals)} · files ${JSON.stringify(r.files)} · est. read cost $${r.estimatedReadCostUsd}`);
  log(`IL run done in ${Math.round((Date.now() - started) / 60000)} min`);
}

main().catch((err: unknown) => {
  log(`IL run failed: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
  process.exit(1);
});
