// Job 108: score the MN and OK engines against the two new blind AI keys (scripts/census-test-keys.ts), the same way
// CA and IL were scored (scripts/bench.ts: precision of "clear" per key on the hidden set, ≥ 20 decided per key, ≥ 10
// clear calls both keys decided). Every census row is hidden: nothing in these sets was ever used to tune the reader.
// The engine's level per row = its saved findings at the frozen census card (keyFromFindings, matched on link + page).
// Also reports the PUBLISHED subset (clear findings the site shows after the census readers' check) as extra context.
//   npx tsx scripts/census-test-score.ts [--write]   (--write → public-data/live/states/<st>/bench.json)
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { keyFromFindings, parseCsv } from "@/scripts/census-lib";
import {
  GATE, clearCallsBothDecided, clearCallsGate, keyAgreement, keyGate, labelerCounts, parseKeyCsv, scoreKey,
  type KeyScore, type Level,
} from "@/scripts/bench";

const DATA_DIR = process.env.DATA_DIR ?? "data";
const FREEZE: Record<string, { seed: number; card: string }> = { mn: { seed: 190729, card: "7c494cef1" }, ok: { seed: 190730, card: "f52ba56a7" } };
const KEY_IDS = ["opus", "sonnet"] as const;

type Finding = { id: string; sourceUrl: string; page: number; level: string; ruleId: string };
type Doc = { url: string; textStatus?: string };

const jsonl = <T>(path: string): T[] => readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T);

/** Clear finding ids the live site shows for one state (public-data/live/states/<st>/results/*.json). */
export function publishedClearIds(resultsDir: string): Set<string> {
  const ids = new Set<string>();
  for (const name of readdirSync(resultsDir).filter((n) => n.endsWith(".json"))) {
    const file = JSON.parse(readFileSync(join(resultsDir, name), "utf8")) as { findings?: { id: string; level: string }[] };
    for (const f of file.findings ?? []) if (f.level === "clear") ids.add(f.id);
  }
  return ids;
}

/** The public line, only when the gate passed (same wording pattern as IL). */
export function publicWording(passed: boolean, passages: number, decided: readonly number[]): string | null {
  if (!passed) return null;
  return `Tested on ${passages} hidden passages against ${decided.length} AI answer keys; the keys decided ${decided.join(" and ")} of them.`;
}

export function scoreState(st: string, now: Date = new Date()) {
  const rule = `${st}-recess`;
  const card = JSON.parse(readFileSync(join("engine/cards", `${rule}.json`), "utf8")) as { status?: string };
  const rows = parseCsv(readFileSync(join("bench/census", st, "to-label.csv"), "utf8"));
  const findings = jsonl<Finding>(join(DATA_DIR, "states", st, "findings.jsonl"));
  const readLinks = new Set(jsonl<Doc>(join(DATA_DIR, "states", st, "documents.jsonl")).filter((d) => d.textStatus !== "failed").map((d) => d.url));
  const engine = keyFromFindings(rows.map((r) => ({ id: r.id, link: r["handbook link"], page: r.page })), findings, st.toUpperCase(), rule, readLinks);
  const levels = new Map<string, Level>(engine.map((k) => [k.id, k.kind as Level]));
  const ids = engine.map((k) => k.id);
  const published = publishedClearIds(join("public-data/live/states", st, "results"));
  // A row counts as "published clear" when at least one clear finding on that page is on the live site.
  const publishedIds = engine.filter((k) => k.kind === "clear" && k.findingIds.some((id) => published.has(id))).map((k) => k.id);

  const keys = KEY_IDS.map((id) => {
    const csv = readFileSync(join("bench/census-test", st, `labels-${id}.csv`), "utf8");
    return { id, csv, key: parseKeyCsv(csv) };
  });
  const empty = scoreKey([], new Map(), levels);
  const scores: Record<string, { dev: KeyScore; frozen: KeyScore; publishedClear: KeyScore }> = Object.fromEntries(keys.map(({ id, key }) => [id, {
    dev: empty, frozen: scoreKey(ids, key, levels), publishedClear: scoreKey(publishedIds, key, levels),
  }]));
  const clearCalls = clearCallsBothDecided(ids, keys.map((k) => k.key), levels);
  const parts = [...keys.map(({ id }) => keyGate(`${id} (hidden set)`, scores[id].frozen)), clearCallsGate(clearCalls)];
  const gate = { passed: parts.every((p) => p.passed), reason: parts.map((p) => p.reason).join("; ") };
  const counts = (["clear", "possible", "none"] as const).map((l) => [l, engine.filter((k) => k.kind === l).length]);
  const [a, b] = keys;
  return {
    rule,
    cardStatus: card.status ?? "unknown",
    date: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now),
    generatedAt: now.toISOString(),
    passages: rows.length,
    split: { dev: 0, frozen: rows.length },
    sampleCoverage: { frozen: { sampled: rows.length, scored: ids.length, skipped: 0, missingDecision: 0 } },
    sample: { source: `bench/census/${st}/to-label.csv`, seed: FREEZE[st].seed, card: FREEZE[st].card,
      note: "Census sample frozen before this test; every row is hidden (none used to tune the reader). The engine's answer per row is its saved finding at that card, matched on handbook link and page." },
    engine: { decided: ids.length, missing: 0, levels: Object.fromEntries(counts) },
    keys: keys.map(({ id, csv, key }) => ({ id, kind: "ai" as const, labeled: key.size, labelers: labelerCounts(csv), blind: true,
      note: id === "opus"
        ? "Claude Opus 5.5, prompt = the census reading guide (law, three answers, worked examples). Saw only passage id, text and page."
        : "Claude Sonnet 5.5, a different short prompt: the statute text and a scope line only, no examples. Saw only passage id and text. Second key is a second Claude model, not Codex (Codex review limit until Dec 27)." })),
    keyAgreement: { opusSonnet: keyAgreement(a.key, b.key) },
    skipped: [],
    scores,
    clearCallsBothDecided: clearCalls,
    publishedClear: { passages: publishedIds.length, note: "Rows with a clear finding the live site shows (after the census readers' check). Extra context only; the gate uses all clear calls." },
    gate: { rule: `precision of "clear" ≥ ${GATE.minPrecision} on the hidden set against two AI keys (≥ ${GATE.minDecided} decided each, ≥ ${GATE.minClearCalls} clear calls both keys decided)`, ...gate },
    state: st.toUpperCase(),
    publicWording: publicWording(gate.passed, rows.length, keys.map(({ id }) => scores[id].frozen.decided)),
    benchmarked: gate.passed,
  };
}

if (process.argv[1]?.endsWith("census-test-score.ts")) {
  const pct = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
  for (const st of Object.keys(FREEZE)) {
    const report = scoreState(st);
    console.log(`\n${st.toUpperCase()} · ${report.passages} passages · engine ${JSON.stringify(report.engine.levels)} · gate ${report.gate.passed ? "PASS" : "FAIL"}`);
    console.log(`  ${report.gate.reason}`);
    for (const [id, s] of Object.entries(report.scores)) {
      console.log(`  ${id}: decided ${s.frozen.decided}/${s.frozen.labeled} · clear ${s.frozen.clear.truePositive}/${s.frozen.clear.predicted} (${pct(s.frozen.clear.precision)}) · recall ${pct(s.frozen.clear.recall)} · published-clear ${s.publishedClear.clear.truePositive}/${s.publishedClear.clear.predicted} · matrix ${JSON.stringify(s.frozen.matrix)}`);
    }
    console.log(`  agreement ${JSON.stringify(report.keyAgreement)} · clear calls both decided ${report.clearCallsBothDecided}`);
    if (process.argv.includes("--write")) writeFileSync(join("public-data/live/states", st, "bench.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  }
}
