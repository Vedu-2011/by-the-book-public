import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import { buildSentenceFamilies } from "@/pipeline/reuse/sentences";
import { loadReuseCorpus } from "@/pipeline/reuse/load";

loadEnvConfig(process.cwd());
async function main() {
  const dataDir = process.env.DATA_DIR ?? "data";
  const repoRoot = process.cwd();
  const corpus = await loadReuseCorpus(dataDir, repoRoot);
  const families = buildSentenceFamilies({ sources: corpus.sources, pages: corpus.pageRecords(), documents: corpus.documents });
  const workDir = join(dataDir, "reuse-work");
  mkdirSync(workDir, { recursive: true });
  const output = {
    generatedAt: new Date().toISOString(),
    method: { candidateRunWords: 5, alignment: "Smith–Waterman local alignment: exact word +2, mismatch −1, gap −1", minimumNormalizedScore: 0.72, fallbackMinimumAlignedWords: 8, fallbackMinimumShorterCoverage: 0.8 },
    corpus: corpus.stats,
    sources: { total: corpus.sources.length, findings: corpus.sources.filter((source) => source.kind === "finding").length, deadlaw: corpus.sources.filter((source) => source.kind === "deadlaw").length },
    sourceRows: corpus.sources,
    sentenceFamilies: families.length,
    familyMembers: families.reduce((sum, family) => sum + family.members.length, 0),
    crossDistrictFamilies: families.filter((family) => family.districtCount > 1).length,
    allFamilies: families,
    largestFamilies: families.slice(0, 25).map((family) => ({ id: family.id, wording: family.wording, handbooks: family.handbookCount, schools: family.schoolCount, districts: family.districtCount, variants: family.variantCount, ruleIds: family.ruleIds, members: family.members })),
  };
  const path = join(workDir, "sentence-families.json");
  writeFileSync(path, `${JSON.stringify(output)}\n`);
  console.log(JSON.stringify({ path, corpus: output.corpus, sources: output.sources, sentenceFamilies: output.sentenceFamilies, familyMembers: output.familyMembers, crossDistrictFamilies: output.crossDistrictFamilies, top: output.largestFamilies.slice(0, 5).map(({ id, wording, handbooks, schools, districts }) => ({ id, wording, handbooks, schools, districts })) }, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
