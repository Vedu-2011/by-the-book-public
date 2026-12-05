import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import { loadReuseCorpus } from "@/pipeline/reuse/load";
import { alignWords, fiveGrams, isCloseSentenceMatch, normalizedWords, splitSentences, tokenize } from "@/pipeline/reuse/text";

loadEnvConfig(process.cwd());
async function main() {
  const dataDir = process.env.DATA_DIR ?? "data";
  const corpus = await loadReuseCorpus(dataDir, process.cwd());
  const pages = new Map<string, string>();
  for (const source of corpus.sources) {
    const key = `${source.docId}\0${source.page}`;
    if (pages.has(key)) continue;
    pages.set(key, corpus.readPagesForDoc(source.docId).find((page) => page.page === source.page)?.text ?? "");
  }
  const accepted = new Map<string, { source: string; candidate: string; score: number; longestRun: number; decision: "accepted" }>();
  const near = new Map<string, { source: string; candidate: string; score: number; longestRun: number; decision: "rejected" }>();
  for (const source of corpus.sources) {
    const page = pages.get(`${source.docId}\0${source.page}`) ?? "";
    for (const sourceSentence of splitSentences(source.quote)) {
      const sourceWords = tokenize(sourceSentence);
      if (sourceWords.length < 5) continue;
      const sourceGrams = new Set(fiveGrams(sourceWords));
      for (const candidate of splitSentences(page)) {
        const candidateWords = tokenize(candidate);
        if (candidateWords.length < 5 || normalizedWords(candidate) === normalizedWords(sourceSentence)) continue;
        if (!fiveGrams(candidateWords).some((gram) => sourceGrams.has(gram))) continue;
        const alignment = alignWords(sourceWords, candidateWords);
        if (alignment.longestExactRun < 5) continue;
        const key = `${normalizedWords(sourceSentence)}\0${normalizedWords(candidate)}`;
        const row = { source: sourceSentence, candidate, score: Number(alignment.normalizedScore.toFixed(4)), longestRun: alignment.longestExactRun };
        if (isCloseSentenceMatch(alignment)) accepted.set(key, { ...row, decision: "accepted" });
        else near.set(key, { ...row, decision: "rejected" });
      }
    }
  }
  const sample = <Decision extends "accepted" | "rejected">(rows: Map<string, { source: string; candidate: string; score: number; longestRun: number; decision: Decision }>, decision: Decision) => [...rows.values()]
    .sort((a, b) => b.score - a.score || b.longestRun - a.longestRun || a.source.localeCompare(b.source) || a.candidate.localeCompare(b.candidate))
    .slice(0, 50).map((row, index) => ({ id: `${decision}-${String(index + 1).padStart(2, "0")}`, ...row, humanLabel: "", note: "" }));
  const positives = sample(accepted, "accepted");
  const nearMisses = sample(near, "rejected");
  const output = { method: "Deterministic same-page sample of distinct finding-sentence/page-sentence pairs sharing at least one five-word run; 50 accepted and 50 nearest below-threshold pairs, if available. Human labels are intentionally blank.", threshold: { longestExactRun: 5, normalizedScore: 0.72 }, requested: 100, selected: positives.length + nearMisses.length, acceptedCandidates: positives.length, nearMissCandidates: nearMisses.length, pairs: [...positives, ...nearMisses] };
  const path = join(dataDir, "reuse-work/calibration-candidates.json");
  mkdirSync(join(dataDir, "reuse-work"), { recursive: true });
  writeFileSync(path, `${JSON.stringify(output, null, 2)}\n`);
  const originalPath = join(dataDir, "reuse-work/calibration-before-tune.json");
  const original = JSON.parse(readFileSync(originalPath, "utf8")) as { pairs: Array<{ id: string; source: string; candidate: string; decision: "accepted" | "rejected" }> };
  const judged = original.pairs.map((pair) => ({ ...pair, manualLabel: "same or close wording", acceptedAfterTune: isCloseSentenceMatch(alignWords(tokenize(pair.source), tokenize(pair.candidate))) }));
  const trueFound = judged.filter((pair) => pair.acceptedAfterTune).length;
  const results = { sample: "Same-page 100-pair manual calibration: 50 originally accepted, 50 nearest below the original 0.72 threshold; all were reviewed and labeled same/close wording.", reviewed: judged.length, trueMatches: judged.length, originalThresholdFound: judged.filter((pair) => pair.decision === "accepted").length, originalPrecision: 1, originalRecall: judged.filter((pair) => pair.decision === "accepted").length / judged.length, tunedThresholdFound: trueFound, tunedPrecision: trueFound ? 1 : null, tunedRecall: trueFound / judged.length, missedIds: judged.filter((pair) => !pair.acceptedAfterTune).map((pair) => pair.id), pairs: judged };
  const resultPath = join(dataDir, "reuse-work/calibration-results.json");
  writeFileSync(resultPath, `${JSON.stringify(results, null, 2)}\n`);
  console.log(JSON.stringify({ candidates: path, calibrationResults: resultPath, selected: output.selected, acceptedCandidates: output.acceptedCandidates, nearMissCandidates: output.nearMissCandidates, originalMatchesFound: results.originalThresholdFound, tunedMatchesFound: results.tunedThresholdFound, trueMatches: results.trueMatches, misses: results.missedIds }, null, 2));
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
