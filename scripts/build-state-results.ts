import { join } from "node:path";
import { dataDir } from "@/pipeline/lib/paths";
import { buildPublicData } from "@/scripts/build-public-data";
import { readStateCensusVerdicts, type CensusedState } from "@/pipeline/states/census";
import { buildStateCensusSummary } from "@/scripts/build-state-census";

async function main() {
  const state = process.argv[2];
  if (state !== "mn" && state !== "ok") throw new Error("Choose a censused state: mn or ok.");
  const stateData = join(dataDir(), "states", state);
  const output = join(process.cwd(), "public-data/live/states", state);
  const censusVerdicts = readStateCensusVerdicts(state as CensusedState, stateData);
  const result = await buildPublicData({ dataDir: stateData, outputDir: output, censusVerdicts });
  const censusSummary = buildStateCensusSummary({ state, stateDataDir: stateData, benchDir: join(process.cwd(), "bench/census", state), outputDir: output });
  console.log(`${state.toUpperCase()}: wrote ${result.resultsWritten} school results; ${result.index.counts.handbooksRead} handbooks read; ${result.index.counts.handbooksWithConflict} with a census-confirmed clear finding.`);
  console.log(`Census summary: ${censusSummary.confirmedByBothReaders}/${censusSummary.clearFindingsChecked} confirmed; ${censusSummary.publishedHandbooksWithClearFindings} published handbooks; census.json timestamp ${censusSummary.generatedAt}.`);
  if (result.census) {
    console.log(`Census: ${result.census.confirmed} confirmed clear findings; ${result.census.demoted} demoted to possible; ${result.census.noRow} clear findings without a census row.`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
