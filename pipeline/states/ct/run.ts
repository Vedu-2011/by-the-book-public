// Resumable Connecticut elementary-school district-site crawl. No paid calls.
// Usage: npx tsx pipeline/states/ct/run.ts [--workers 6]
import { crawlTargets, writeCandidates } from "../../find/run";
import { buildTargets } from "../../find/targets";
import { log } from "../../lib/log";
import { loadCt } from "./load";
import { CT_DIR, pointPipelineAtCt } from "./paths";

async function main(): Promise<void> {
  pointPipelineAtCt();
  const { schools, districts } = loadCt();
  const targets = buildTargets(schools, districts);
  log(`CT run start: ${schools.length} schools, ${targets.length} school sites, data in ${CT_DIR}`);
  await crawlTargets(targets, Number(process.argv[process.argv.indexOf("--workers") + 1]) || 6);
  const candidates = writeCandidates(targets);
  log(`CT run done: ${targets.length} sites, ${candidates.length} candidate links`);
}

main().catch((err: unknown) => {
  log(`CT run failed: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
  process.exit(1);
});
