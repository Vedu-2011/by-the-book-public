import { chooseFetchList, fetchAll, writeOutputs } from "../../fetch/run";
import { crawlTargets, writeCandidates } from "../../find/run";
import { argValue, log } from "../../lib/log";
import { loadOk } from "./load";
import { OK_DIR, pointPipelineAtOk } from "./paths";
import { writeOkReport } from "./report";
import { buildOkTargets } from "./targets";

function sampleOkSchools<T>(schools: T[], n: number, seed: number): T[] {
  let state = seed % 2147483647 || 1;
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const pool = [...schools];
  const result: T[] = [];
  while (result.length < n && pool.length) result.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return result;
}

async function main() {
  pointPipelineAtOk();
  const started = Date.now();
  const { schools: all, districts } = loadOk();
  const sample = argValue("--sample");
  const schools = sample ? sampleOkSchools(all, Number(sample), Number(argValue("--seed") ?? "1")) : all;
  const schoolDistricts = new Set(schools.map((s) => s.districtCds));
  const selectedDistricts = districts.filter((d) => schoolDistricts.has(d.cds));
  // OSDE gives district URLs only. Keep those records at district scope; never infer school-level sites or charter status.
  const targets = buildOkTargets(selectedDistricts, schools);
  log(`OK run start: ${schools.length} schools, ${targets.length} sites, data in ${OK_DIR}`);
  if (!process.argv.includes("--report-only")) {
    await crawlTargets(targets, Number(argValue("--workers") ?? "8"));
    const selectedCandidates = writeCandidates(targets);
    const items = chooseFetchList(selectedCandidates);
    await fetchAll(items, 6);
    writeOutputs(items);
  }
  const r = writeOkReport(schools, selectedDistricts);
  log(`OK report: ${JSON.stringify(r.sites.byStatus)} · files ${JSON.stringify(r.files)} · est. read cost $${r.estimatedReadCostUsd}`);
  log(`OK run done in ${Math.round((Date.now() - started) / 60000)} min`);
}
main().catch((err: unknown) => { log(`OK run failed: ${err instanceof Error ? err.stack ?? err.message : String(err)}`); process.exit(1); });
