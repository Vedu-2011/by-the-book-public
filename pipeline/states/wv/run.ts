// Resumable WV school-site crawl. It uses the state-owned directory and shared polite crawler.
import { crawlTargets, writeCandidates } from "../../find/run";
import { buildTargets } from "../../find/targets";
import { log } from "../../lib/log";
import type { School } from "@/lib/schema";
import { loadWv } from "./load";
import { WV_DIR, pointPipelineAtWv } from "./paths";

async function main(): Promise<void> {
  pointPipelineAtWv();
  const { schools, districts } = loadWv();
  const targets = buildTargets(schools as unknown as School[], districts);
  log(`WV run start: ${schools.length} schools, ${targets.length} sites, data in ${WV_DIR}`);
  await crawlTargets(targets, Number(process.argv[process.argv.indexOf("--workers") + 1]) || 6);
  const candidates = writeCandidates(targets);
  log(`WV run done: ${targets.length} sites, ${candidates.length} candidate links`);
}
main().catch((error: unknown) => { log(`WV run failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`); process.exit(1); });
