import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import { loadReuseCorpus } from "@/pipeline/reuse/load";
import { buildHandbookFamilies } from "@/pipeline/reuse/handbooks";

loadEnvConfig(process.cwd());
async function main() {
  const dataDir = process.env.DATA_DIR ?? "data";
  const corpus = await loadReuseCorpus(dataDir, process.cwd());
  const result = buildHandbookFamilies({ documents: corpus.documents, docIds: [...corpus.documents.keys()], readPages: corpus.readPagesForDoc });
  const path = join(dataDir, "reuse-work/handbook-families.json");
  mkdirSync(join(dataDir, "reuse-work"), { recursive: true });
  writeFileSync(path, `${JSON.stringify({ generatedAt: new Date().toISOString(), method: { fingerprint: "32-hash MinHash; 16 bands x 2 rows; five-word shingles", verification: "exact five-word runs and exact Jaccard on candidate pairs; minimum shared run 100 words same-district / 140 words cross-district" }, corpus: corpus.stats, ...result }, null, 2)}\n`);
  console.log(JSON.stringify({ path, corpus: corpus.stats, stats: result.stats, families: result.families.length, sameDistrict: result.families.filter((f) => f.kind === "same-district").length, crossDistrict: result.families.filter((f) => f.kind === "cross-district").length, largest: result.families.slice(0, 5).map((f) => ({ id: f.id, kind: f.kind, handbooks: f.handbookCount, schools: f.schoolCount, districts: f.districtCount, sharedWords: f.sharedStretches[0]?.longestWords })) }, null, 2));
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
