import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { loadEnvConfig } from "@next/env";
import { loadAllCards } from "@/engine/card-files";
import { passagePlan } from "@/scripts/run-engine";
import { passageVersion } from "@/engine/reader";
import { maskContactDetails, normalizedWords, SENTENCE_MATCH_MIN_ALIGNED_WORDS, SENTENCE_MATCH_MIN_RUN, SENTENCE_MATCH_MIN_SCORE, SENTENCE_MATCH_MIN_SHORTER_COVERAGE } from "@/pipeline/reuse/text";
import { ReuseSchema } from "@/lib/schema/reuse";
import type { ReuseSource } from "@/pipeline/reuse/sentences";
import { loadReuseCorpus } from "@/pipeline/reuse/load";
import { findingsSourceVersion } from "@/scripts/findings-source";

loadEnvConfig(process.cwd());
const visitFiles = (dir: string, predicate: (name: string) => boolean): string[] => {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() && !["archive", "cache", "raw", ".git", "node_modules"].includes(entry.name) ? visitFiles(path, predicate) : entry.isFile() && predicate(entry.name) ? [path] : [];
  });
};
const visitDirs = (dir: string, predicate: (name: string) => boolean, depth = 0): string[] => {
  if (depth > 6) return [];
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((entry) => {
    if (!entry.isDirectory() || ["archive", "cache", "raw", ".git", "node_modules"].includes(entry.name)) return [];
    const path = join(dir, entry.name);
    return [...(predicate(entry.name) ? [path] : []), ...visitDirs(path, predicate, depth + 1)];
  });
};

async function main() {
  const dataDir = process.env.DATA_DIR ?? "data";
  const root = process.cwd();
  const corpus = await loadReuseCorpus(dataDir, root);
  const sentenceSnapshot = JSON.parse(readFileSync(join(dataDir, "reuse-work/sentence-families.json"), "utf8")) as { allFamilies: Array<Record<string, unknown>> };
  const sentenceFamilies = sentenceSnapshot.allFamilies as unknown as import("@/pipeline/reuse/sentences").SentenceFamily[];
  const handbookSnapshot = JSON.parse(readFileSync(join(dataDir, "reuse-work/handbook-families.json"), "utf8")) as { families: Array<Record<string, unknown>>; stats: unknown; method: unknown };
  const lawFiles = [...visitFiles(join(root, "engine/laws"), (name) => name.endsWith(".md")), ...visitFiles(join(root, "docs/states"), (name) => name.endsWith(".md"))];
  const laws = lawFiles.map((path) => ({ path: relative(root, path), text: normalizedWords(readFileSync(path, "utf8")) }));
  const annotatedFamilies = sentenceFamilies.map((family) => ({
    ...family,
    members: family.members.map((member) => ({ ...member, matchesSavedLaw: laws.filter((law) => law.text.includes(member.normalized)).map((law) => law.path) })),
  }));
  const allSources = corpus.sources as ReuseSource[];
  const publishedClearFindingIds = new Set<string>();
  for (const dir of ["public-data/live/results", "public-data/live/states/il/results"]) {
    for (const path of visitFiles(join(root, dir), (name) => name.endsWith(".json"))) {
      const result = JSON.parse(readFileSync(path, "utf8")) as { findings?: Array<{ id: string; level: string }> };
      for (const finding of result.findings ?? []) if (finding.level === "clear") publishedClearFindingIds.add(`finding:${finding.id}`);
    }
  }
  const sourceById = new Map(allSources.map((source) => [source.id, source] as const));
  const clearInMultiDistrict = new Set<string>();
  for (const family of annotatedFamilies) {
    for (const member of family.members) {
      for (const sourceId of member.sourceIds) {
        const source = sourceById.get(sourceId);
        if (source?.kind !== "finding" || source.level !== "clear" || !publishedClearFindingIds.has(sourceId)) continue;
        if (family.districtCount > 1 && source.docId === member.docId && source.page === member.page) clearInMultiDistrict.add(sourceId);
      }
    }
  }
  const recordingDirs = visitDirs(dataDir, (name) => name.toLowerCase().includes("recording"));
  const recordings = [...new Set(recordingDirs.flatMap((dir) => visitFiles(dir, (name) => name.endsWith(".json"))))];
  let savedReaderCalls = 0;
  for (const path of visitFiles(dataDir, (name) => name === "ai-ledger.jsonl")) {
    for (const line of readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean)) {
      try { JSON.parse(line); savedReaderCalls += 1; } catch { /* malformed ledger row is not a saved call */ }
    }
  }
  const passageHashes = new Set<string>();
  const recordingDocIds = new Set<string>();
  for (const path of recordings) {
    try {
      const row = JSON.parse(readFileSync(path, "utf8")) as { passage?: unknown };
      if (typeof row.passage === "string") passageHashes.add(row.passage);
      const key = decodeURIComponent(basename(path).replace(/\.json$/, ""));
      const docId = key.split(":")[0];
      if (/^[0-9a-f]{16}$/.test(docId)) recordingDocIds.add(docId);
    } catch { /* malformed archive rows are not saved reader calls */ }
  }
  const cards = await loadAllCards();
  const passageTextByHash = new Map<string, string>();
  const allTextDocIds = new Set(corpus.allTextFiles.map((file) => file.docId));
  for (const docId of recordingDocIds) {
    if (!allTextDocIds.has(docId)) continue;
    for (const page of corpus.readPagesForDoc(docId)) {
      for (const { passage } of passagePlan(page, cards)) {
        const hash = passageVersion(passage.text);
        if (passageHashes.has(hash) && !passageTextByHash.has(hash)) passageTextByHash.set(hash, passage.text);
      }
    }
  }
  const distinctPassages = new Set([...passageTextByHash.values()].map(normalizedWords));
  const unresolvedHashes = [...passageHashes].filter((hash) => !passageTextByHash.has(hash)).length;
  const answerDifferences: Array<{ familyId: string; ruleId: string; docId: string; page: number; level: string; reason: string }> = [];
  for (const family of annotatedFamilies) {
    for (const ruleId of family.ruleIds) {
      const observations = family.members.flatMap((member) => member.sourceIds.flatMap((sourceId) => {
        const source = sourceById.get(sourceId);
        return source?.kind === "finding" && source.ruleId === ruleId && source.level ? [{ member, source }] : [];
      }));
      const observedKeys = new Set(observations.map((item) => `${item.member.docId}\0${item.member.page}`));
      const hasDifferentPublishedLevels = new Set(observations.map((item) => item.source.level)).size > 1;
      const hasUnobservedMembers = observations.length > 0 && family.members.some((member) => !observedKeys.has(`${member.docId}\0${member.page}`));
      if (!hasDifferentPublishedLevels && !hasUnobservedMembers) continue;
      for (const { member, source } of observations) answerDifferences.push({ familyId: family.id, ruleId, docId: member.docId, page: member.page, level: source.level!, reason: "published answer differs within the wording family; inspect year, grade scope, and the saved reader answer" });
      if (hasUnobservedMembers) for (const member of family.members) if (!observedKeys.has(`${member.docId}\0${member.page}`)) answerDifferences.push({ familyId: family.id, ruleId, docId: member.docId, page: member.page, level: "no published finding", reason: member.schools.length === 0 ? "not linked to a published school; available records cannot show whether it was counted" : "likely not counted or no conflict was published; saved records do not distinguish these cases" });
    }
  }
  const maskStrings = (value: unknown, key = ""): unknown => {
    if (/^(?:url|sourceUrl|handbookUrl)$/i.test(key)) return value;
    if (typeof value === "string") return maskContactDetails(value);
    if (Array.isArray(value)) return value.map((item) => maskStrings(item));
    if (value && typeof value === "object") {
      const entries = Object.entries(value);
      const rawText = entries.find(([key, item]) => key === "text" && typeof item === "string")?.[1];
      if (typeof rawText === "string" && entries.some(([key]) => key === "normalized")) {
        const text = maskContactDetails(rawText);
        return Object.fromEntries(entries.map(([childKey, item]) => [childKey, childKey === "text" ? text : childKey === "normalized" ? normalizedWords(text) : maskStrings(item, childKey)]));
      }
      return Object.fromEntries(entries.map(([childKey, item]) => [childKey, maskStrings(item, childKey)]));
    }
    return value;
  };
  const data = ReuseSchema.parse(maskStrings({
    generatedAt: new Date().toISOString(),
    sourceFindingsGeneratedAt: findingsSourceVersion(root),
    method: { sentenceCandidateWords: 5, sentenceMinimumExactWords: SENTENCE_MATCH_MIN_RUN, sentenceMinimumNormalizedScore: SENTENCE_MATCH_MIN_SCORE, sentenceMinimumAlignedWords: SENTENCE_MATCH_MIN_ALIGNED_WORDS, sentenceMinimumShorterCoverage: SENTENCE_MATCH_MIN_SHORTER_COVERAGE, handbookFingerprint: "32-hash MinHash, 16 bands x 2 rows over five-word runs; exact run/Jaccard verification", sameDistrictMinimumSharedWords: 100, crossDistrictMinimumSharedWords: 140, notes: ["A sentence match needs a five-word exact run and either a normalized Smith–Waterman score at least 0.72 (+2 exact word, −1 mismatch, −1 gap), or at least 8 aligned words covering 80% of the shorter sentence.", "Whole-handbook groups use single-link grouping. Same-district and cross-district groups are separate; books without a district link are not assigned to either.", "The initial 0.72 score was set before the full family scan. A same-page 100-pair calibration found truncated true matches below that score, so the minimum aligned-word/shorter-coverage fallback was added. The method misses the same idea expressed in different words and may miss short or heavily edited text.", "A law match means the sentence appears in a saved law text file; it does not mean that saved file is current. The saved California recess text was replaced with the official text on Nov 28, 2026 (see docs/LAW-AUDIT.md)."] },
    totals: { sentenceFamilies: annotatedFamilies.length, sentenceMembers: annotatedFamilies.reduce((sum, family) => sum + family.members.length, 0), clearFindings: publishedClearFindingIds.size, clearSourceRecords: allSources.filter((source) => source.kind === "finding" && source.level === "clear").length, clearFindingsInMultiDistrictFamilies: clearInMultiDistrict.size, shareClearFindingsMultiDistrict: publishedClearFindingIds.size ? clearInMultiDistrict.size / publishedClearFindingIds.size : 0, handbookFamilies: handbookSnapshot.families.length, sameDistrictHandbookFamilies: handbookSnapshot.families.filter((family) => family.kind === "same-district").length, crossDistrictHandbookFamilies: handbookSnapshot.families.filter((family) => family.kind === "cross-district").length, handbooksInFamilies: new Set((handbookSnapshot.families as Array<{ members: Array<{ docId: string }> }>).flatMap((family) => family.members.map((member) => member.docId))).size, savedReaderCalls, savedReaderRecords: recordings.length, distinctSavedPassageHashes: passageHashes.size, distinctSavedPassagesAfterCleaning: unresolvedHashes ? null : distinctPassages.size, readOnceSavings: unresolvedHashes ? null : savedReaderCalls - distinctPassages.size },
    readOnceNote: unresolvedHashes ? `Saved AI ledgers contain ${savedReaderCalls} calls; ${recordings.length} recording files store per-card answers for ${passageHashes.size} distinct passage hashes. The body could be recovered for ${passageTextByHash.size}; ${unresolvedHashes} hashes remain unresolved, so the cleaned distinct-passage count and read-once savings are withheld.` : `Counted ${savedReaderCalls} calls from saved AI ledgers and ${recordings.length} per-card recording files. Passage bodies were recovered by replaying saved passage selection against local text (no AI calls), then cleaned and deduplicated.`,
    sentenceFamilies: annotatedFamilies,
    handbookFamilies: handbookSnapshot.families,
    answerDifferences,
  }));
  writeFileSync(join(root, "public-data/live/reuse.json"), `${JSON.stringify(data)}\n`);
  console.log(JSON.stringify({ totals: data.totals, unresolvedHashes, publicBytes: Buffer.byteLength(JSON.stringify(data)), familiesRead: sentenceFamilies.length }, null, 2));
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
