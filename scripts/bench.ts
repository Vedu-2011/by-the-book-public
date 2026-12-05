import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { BenchPrediction } from "@/engine/bench";
import { readCurrentDocLinks } from "@/engine/current-picks";
import { loadCard } from "@/engine/card-files";
import { readSchoolList } from "@/engine/schools";
import { linkedSchools, sameWebsite, schoolsForSchoolDoc } from "@/engine/doc-schools";
import { isStaffHandbook } from "@/engine/handbook";
import { DocSchema, PublicIndexSchema, RuleCardSchema, type School } from "@/lib/schema";

export type LabelRow = { passageId: string; docId: string; page: number; text: string; label: string; labeler: string; date: string };
export type BenchMiss = { passageId: string; docId: string; page: number; label: string; prediction: string; text: string };
export type BenchMetrics = { group: "dev" | "frozen"; labeled: number; precision: number | null; recall: number | null; clearPredictions: number; conflicts: number; misses: BenchMiss[] };

function parseCsv(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += char;
  }
  if (quoted) throw new Error("The label CSV has an unclosed quoted cell.");
  if (cell.length || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows;
}

export function parseLabels(source: string): LabelRow[] {
  const rows = parseCsv(source);
  const expected = ["passageId", "docId", "page", "text", "label", "labeler", "date"];
  if (rows[0]?.join(",") !== expected.join(",")) throw new Error(`Expected CSV columns: ${expected.join(",")}`);
  return rows.slice(1).filter((row) => row.length > 1).map((row, index) => {
    const [passageId, docId, page, text, label, labeler, date] = row;
    if (!/^\d+$/.test(page)) throw new Error(`Invalid page on CSV row ${index + 2}.`);
    if (label && !["conflict", "not", "unclear"].includes(label)) throw new Error(`Invalid label on CSV row ${index + 2}; use conflict, not, or unclear.`);
    return { passageId, docId, page: Number(page), text, label, labeler, date };
  });
}

function score(group: "dev" | "frozen", ids: string[], rows: LabelRow[], predictions: Map<string, BenchPrediction>): BenchMetrics {
  const inGroup = new Set(ids);
  const labeled = rows.filter((row) => inGroup.has(row.passageId) && row.label);
  const missing = labeled.find((row) => !predictions.has(row.passageId));
  if (missing) throw new Error(`No saved engine prediction for ${missing.passageId}. Run scripts/run-engine.ts first.`);
  const clear = labeled.filter((row) => predictions.get(row.passageId)?.prediction === "clear");
  const conflicts = labeled.filter((row) => row.label === "conflict");
  const truePositive = clear.filter((row) => row.label === "conflict").length;
  const misses = conflicts.filter((row) => predictions.get(row.passageId)?.prediction !== "clear").map((row) => ({
    passageId: row.passageId, docId: row.docId, page: row.page, label: row.label,
    prediction: predictions.get(row.passageId)?.prediction ?? "missing", text: row.text,
  }));
  return {
    group, labeled: labeled.length,
    precision: clear.length ? truePositive / clear.length : null,
    recall: conflicts.length ? truePositive / conflicts.length : null,
    clearPredictions: clear.length, conflicts: conflicts.length, misses,
  };
}

export async function runBench(options: { labelsPath?: string; predictionsPath?: string; splitPath?: string; outputPath?: string } = {}) {
  const labelsPath = options.labelsPath ?? join(process.cwd(), "bench/to-label.csv");
  const predictionsPath = options.predictionsPath ?? join(process.env.DATA_DIR ?? "data", "bench-predictions.jsonl");
  const splitPath = options.splitPath ?? join(dirname(labelsPath), "split.json");
  const [labelsCsv, splitText, predictionText] = await Promise.all([
    readFile(labelsPath, "utf8"), readFile(splitPath, "utf8"), readFile(predictionsPath, "utf8"),
  ]);
  const rows = parseLabels(labelsCsv);
  const split = JSON.parse(splitText) as { dev: string[]; frozen: string[] };
  if (!Array.isArray(split.dev) || !Array.isArray(split.frozen)) throw new Error("Invalid split.json; expected dev and frozen ID arrays.");
  const predictions = new Map<string, BenchPrediction>();
  for (const [index, line] of predictionText.split(/\r?\n/).filter(Boolean).entries()) {
    try {
      const prediction = JSON.parse(line) as BenchPrediction;
      if (!prediction.passageId || !["clear", "possible", "none"].includes(prediction.prediction)) throw new Error("invalid prediction");
      predictions.set(prediction.passageId, prediction);
    } catch { throw new Error(`Invalid prediction JSONL row ${index + 1}.`); }
  }
  const metrics = [score("dev", split.dev, rows, predictions), score("frozen", split.frozen, rows, predictions)];
  if (options.outputPath) await writeFile(options.outputPath, `${JSON.stringify(metrics, null, 2)}\n`, "utf8");
  return metrics;
}

// ---- Two answer keys (bench-1): score the engine against each key separately --------------------------------------
// "unclear" labels are their own bucket: reported, never counted as right or wrong.

export type KeyLabel = "conflict" | "not" | "unclear";
export type Level = "clear" | "possible" | "none";
export type Rate = { predicted: number; truePositive: number; precision: number | null; recall: number | null };
export type KeyScore = {
  labeled: number;
  decided: number; // labeled conflict or not
  unclear: number;
  conflicts: number;
  clear: Rate; // engine "clear" vs label "conflict"
  clearOrPossible: Rate; // engine "clear" or "possible" vs label "conflict"
  matrix: Record<Level, Record<KeyLabel, number>>; // engine level × label
};
export type Disagreement = { passageId: string; docId: string; page: number; level: Level; label: KeyLabel; text: string };

const LEVELS: Level[] = ["clear", "possible", "none"];
const KEY_LABELS: KeyLabel[] = ["conflict", "not", "unclear"];

/** Any answer-key CSV with at least passageId and label columns (label may be blank = not labeled). */
export function parseKeyCsv(source: string): Map<string, KeyLabel> {
  const [header, ...rows] = parseCsv(source);
  const id = header?.indexOf("passageId") ?? -1;
  const lab = header?.indexOf("label") ?? -1;
  if (id < 0 || lab < 0) throw new Error("An answer key needs passageId and label columns.");
  const key = new Map<string, KeyLabel>();
  rows.filter((row) => row.length > 1).forEach((row, index) => {
    const label = row[lab];
    if (!label) return;
    if (!KEY_LABELS.includes(label as KeyLabel)) throw new Error(`Invalid label on row ${index + 2}; use conflict, not, or unclear.`);
    key.set(row[id], label as KeyLabel);
  });
  return key;
}

const ratio = (a: number, b: number) => (b ? a / b : null);

export function scoreKey(ids: readonly string[], key: ReadonlyMap<string, KeyLabel>, levels: ReadonlyMap<string, Level>): KeyScore {
  const matrix = Object.fromEntries(LEVELS.map((l) => [l, { conflict: 0, not: 0, unclear: 0 }])) as KeyScore["matrix"];
  for (const passageId of ids) {
    const label = key.get(passageId);
    if (!label) continue;
    const level = levels.get(passageId);
    if (!level) throw new Error(`No engine decision for passage ${passageId}.`);
    matrix[level][label] += 1;
  }
  const rate = (hit: Level[]): Rate => {
    const predicted = hit.reduce((n, l) => n + matrix[l].conflict + matrix[l].not, 0);
    const truePositive = hit.reduce((n, l) => n + matrix[l].conflict, 0);
    const conflicts = LEVELS.reduce((n, l) => n + matrix[l].conflict, 0);
    return { predicted, truePositive, precision: ratio(truePositive, predicted), recall: ratio(truePositive, conflicts) };
  };
  const count = (label: KeyLabel) => LEVELS.reduce((n, l) => n + matrix[l][label], 0);
  const conflicts = count("conflict");
  const unclear = count("unclear");
  const decided = conflicts + count("not");
  return { labeled: decided + unclear, decided, unclear, conflicts, clear: rate(["clear"]), clearOrPossible: rate(["clear", "possible"]), matrix };
}

// Worst first: a false "clear" (the site would show it), a missed conflict, a false "possible", a conflict only "possible".
const SEVERITY: Record<string, number> = { "clear|not": 0, "none|conflict": 1, "possible|not": 2, "possible|conflict": 3 };

/** Passages where the engine and a key disagree (unclear labels are never disagreements), worst first. */
export function disagreements(rows: readonly LabelRow[], key: ReadonlyMap<string, KeyLabel>, levels: ReadonlyMap<string, Level>): Disagreement[] {
  return rows
    .flatMap((row) => {
      const label = key.get(row.passageId);
      const level = levels.get(row.passageId);
      if (!label || !level || label === "unclear") return [];
      const rank = SEVERITY[`${level}|${label}`];
      return rank === undefined ? [] : [{ rank, d: { passageId: row.passageId, docId: row.docId, page: row.page, level, label, text: row.text } }];
    })
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.d);
}

export const GATE = { minPrecision: 0.9, minPersonPrecision: 0.85, minDecided: 20, minClearCalls: 10 } as const;

/** Hidden passages the engine marked clear AND every AI key decided (conflict or not, never unclear or blank). */
export function clearCallsBothDecided(ids: readonly string[], keys: readonly ReadonlyMap<string, KeyLabel>[], levels: ReadonlyMap<string, Level>): number {
  return ids.filter((id) => levels.get(id) === "clear" && keys.every((key) => {
    const label = key.get(id);
    return label === "conflict" || label === "not";
  })).length;
}

/** Precision on 1 or 2 clear calls proves little: the badge also needs ≥ GATE.minClearCalls such calls. */
export function clearCallsGate(n: number, min: number = GATE.minClearCalls): GateResult {
  return n >= min
    ? { passed: true, reason: `${n} clear calls on the hidden set that both AI keys decided` }
    : { passed: false, reason: `only ${n} clear calls on the hidden set that both AI keys decided (need ${min})` };
}

type GateResult = { passed: boolean; reason: string };
const pctText = (p: number) => `${(p * 100).toFixed(1)}%`;

/** One key: precision of "clear" ≥ min on ≥ minDecided decided passages (minDecided 0 = any number). */
export function keyGate(name: string, s: KeyScore, min: number = GATE.minPrecision, minDecided: number = GATE.minDecided): GateResult {
  const p = s.clear.precision;
  if (s.decided < minDecided) return { passed: false, reason: `${name}: only ${s.decided} passages decided (need ${minDecided})` };
  if (p === null) return { passed: false, reason: `${name}: the engine marked none of its decided passages clear` };
  if (p < min) return { passed: false, reason: `${name}: precision of clear is ${pctText(p)} (need ${pctText(min)})` };
  return { passed: true, reason: `${name}: precision of clear is ${pctText(p)} on ${s.decided} decided passages` };
}

/** Kept for one-key callers: the hidden-set rule for a single key. */
export function passesGate(s: KeyScore): GateResult {
  return keyGate("key", s);
}

/**
 * docs/BIG-PLAN.md "tested" badge: clear precision ≥ 0.9 on the hidden (frozen) set against BOTH AI keys, AND ≥ 0.85
 * on the passages the person labelled. A missing AI key means not passed.
 */
export function passesBadge(scores: { person: KeyScore; aiFrozen: (KeyScore | null)[]; clearCalls: number }): GateResult {
  const parts = [
    ...scores.aiFrozen.map((s, i) => (s ? keyGate(`AI key ${i + 1} (hidden set)`, s) : { passed: false, reason: `AI key ${i + 1} is not labelled yet` })),
    clearCallsGate(scores.clearCalls),
    keyGate("person's labels", scores.person, GATE.minPersonPrecision, 1),
  ];
  return { passed: parts.every((part) => part.passed), reason: parts.map((part) => part.reason).join("; ") };
}

export const PUBLIC_WORDING = "Tested on 100 hidden passages against two independent answer keys; a person labelled the 41 practice passages.";

async function readSchools(dataDir: string): Promise<School[]> {
  return (await readSchoolList(dataDir)) ?? [];
}

export type SkippedPassage = { passageId: string; docId: string; group: "dev" | "frozen"; reason: string; labels: Record<string, KeyLabel | null> };

/** Documents the engine skips on purpose, with the reason (their passages are not scored as misses). */
export async function skippedDocReasons(dataDir: string, appliesFrom: string): Promise<Map<string, string>> {
  const read = async (file: string) => {
    try { return (await readFile(join(dataDir, file), "utf8")).split(/\r?\n/).filter(Boolean).map((line) => DocSchema.parse(JSON.parse(line))); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  };
  const [docs, manual, links, schools] = await Promise.all([
    read("documents.jsonl"), read("manual/documents.jsonl"), readCurrentDocLinks(dataDir), readSchools(dataDir),
  ]);
  const current = links === null ? null : new Set(links.map((link) => link.docId));
  const manualIds = new Set(manual.map((doc) => doc.id));
  const schoolsByCds = new Map(schools.map((school) => [school.cds, school] as const));
  const ownedByNoSchool = (docId: string, doc: { title: string; url: string }) => {
    const linked = linkedSchools((links ?? []).filter((link) => link.docId === docId), schoolsByCds);
    return linked.length > 0 && schoolsForSchoolDoc(doc, linked, sameWebsite(linked, schools)).length === 0;
  };
  const reasons = new Map<string, string>();
  for (const doc of new Map([...docs, ...manual].map((doc) => [doc.id, doc] as const)).values()) {
    if (current && !current.has(doc.id) && !manualIds.has(doc.id)) reasons.set(doc.id, "superseded file (a newer handbook replaced it)");
    else if (doc.schoolYear && doc.schoolYear.slice(0, 4) < appliesFrom.slice(0, 4)) reasons.set(doc.id, `old school year (${doc.schoolYear}; the law starts ${appliesFrom})`);
    else if (isStaffHandbook(doc.title)) reasons.set(doc.id, "staff handbook (not for families)");
    else if (ownedByNoSchool(doc.id, doc)) reasons.set(doc.id, "belongs to no school we list (for example a high-school handbook on a K-8 network's website)");
  }
  return reasons;
}

export function readLevels(predictionText: string): Map<string, Level> {
  const levels = new Map<string, Level>();
  for (const line of predictionText.split(/\r?\n/).filter(Boolean)) {
    const p = JSON.parse(line) as BenchPrediction;
    if (!LEVELS.includes(p.prediction)) throw new Error(`Invalid prediction for ${p.passageId}.`);
    levels.set(p.passageId, p.prediction);
  }
  return levels;
}

export type TwoKeyOptions = {
  labelsPath?: string;
  plannerPath?: string;
  codexPath?: string;
  dataDir?: string;
  splitPath?: string;
  predictionsPath?: string;
  publicDir?: string;
  write?: boolean;
  now?: Date;
};

/** How many labelled rows each labeler wrote (the labeler text says whether those answers were blind). */
export function labelerCounts(source: string): Record<string, number> {
  const [header, ...rows] = parseCsv(source);
  const lab = header?.indexOf("label") ?? -1;
  const who = header?.indexOf("labeler") ?? -1;
  const counts: Record<string, number> = {};
  for (const row of rows) if (row.length > 1 && row[lab]) counts[row[who] ?? ""] = (counts[row[who] ?? ""] ?? 0) + 1;
  return counts;
}
export const isBlindLabeler = (labeler: string) => /\bblind\b/i.test(labeler) && !/\bnot\s+blind\b/i.test(labeler);

async function readOptional(path: string): Promise<string | null> {
  try { return await readFile(path, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}

export async function runTwoKeyBench(options: TwoKeyOptions = {}) {
  const labelsPath = options.labelsPath ?? join(process.cwd(), "bench/to-label.csv");
  const plannerPath = options.plannerPath ?? join(dirname(labelsPath), "labels-planner.csv");
  const codexPath = options.codexPath ?? join(dirname(labelsPath), "labels-codex.csv");
  const splitPath = options.splitPath ?? join(dirname(labelsPath), "split.json");
  const dataDir = options.dataDir ?? process.env.DATA_DIR ?? "data";
  const predictionsPath = options.predictionsPath ?? join(dataDir, "bench-predictions.jsonl");
  const publicDir = options.publicDir ?? join(process.cwd(), "public-data/live");
  const now = options.now ?? new Date();
  const [labelsCsv, plannerCsv, codexCsv, splitText, predictionText, predictionsStat, cardText] = await Promise.all([
    readFile(labelsPath, "utf8"), readFile(plannerPath, "utf8"), readOptional(codexPath), readFile(splitPath, "utf8"),
    readFile(predictionsPath, "utf8"), stat(predictionsPath), readFile(join(process.cwd(), "engine/cards/recess-punishment.json"), "utf8"),
  ]);
  const card = RuleCardSchema.parse(JSON.parse(cardText));
  const rows = parseLabels(labelsCsv);
  const split = JSON.parse(splitText) as { dev: string[]; frozen: string[] };
  const levels = readLevels(predictionText);
  const human = parseKeyCsv(labelsCsv);
  const planner = parseKeyCsv(plannerCsv);
  const codex = codexCsv === null ? null : parseKeyCsv(codexCsv);

  // Passages from documents the engine skips on purpose are reported, never scored as misses.
  const docReasons = await skippedDocReasons(dataDir, card.appliesFrom);
  const frozenIds = new Set(split.frozen);
  const skipped: SkippedPassage[] = rows.flatMap((row) => {
    const reason = docReasons.get(row.docId);
    if (!reason) return [];
    return [{ passageId: row.passageId, docId: row.docId, group: frozenIds.has(row.passageId) ? "frozen" as const : "dev" as const, reason,
      labels: { human: human.get(row.passageId) ?? null, planner: planner.get(row.passageId) ?? null, ...(codex ? { codex: codex.get(row.passageId) ?? null } : {}) } }];
  });
  const skippedIds = new Set(skipped.map((row) => row.passageId));
  const scored = (ids: string[]) => ids.filter((id) => !skippedIds.has(id));
  const groups = { all: scored(rows.map((r) => r.passageId)), dev: scored(split.dev), frozen: scored(split.frozen) };
  const scoreAll = (key: Map<string, KeyLabel>) => ({
    all: scoreKey(groups.all, key, levels), dev: scoreKey(groups.dev, key, levels), frozen: scoreKey(groups.frozen, key, levels),
  });
  const scores = { human: scoreAll(human), planner: scoreAll(planner), ...(codex ? { codex: scoreAll(codex) } : {}) };
  const clearCalls = clearCallsBothDecided(groups.frozen, codex ? [planner, codex] : [planner], levels);
  const gate = passesBadge({ person: scores.human.all, aiFrozen: [scores.planner.frozen, scores.codex?.frozen ?? null], clearCalls });
  const humanLabeler = [...new Set(rows.filter((r) => r.label).map((r) => r.labeler))].join(", ") || "nobody yet";
  const aiKey = (id: string, csv: string, key: Map<string, KeyLabel>, note: string) => ({
    id, kind: "ai" as const, labeled: key.size, labelers: labelerCounts(csv),
    blind: Object.keys(labelerCounts(csv)).every((labeler) => isBlindLabeler(labeler)), note,
  });
  const report = {
    rule: "recess-punishment",
    date: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now),
    generatedAt: now.toISOString(),
    passages: rows.length,
    split: { dev: split.dev.length, frozen: split.frozen.length },
    scoredPassages: { dev: groups.dev.length, frozen: groups.frozen.length },
    engine: { reader: "claude-haiku-5-5 (default reader model) + code checks", decisionsSavedAt: predictionsStat.mtime.toISOString() },
    keys: [
      // The only key written by a person. Both other keys are AI answer keys and are never called human.
      { id: "human", kind: "person" as const, labeler: humanLabeler, blind: true, labeled: human.size },
      aiKey("planner", plannerCsv, planner, "AI answer key (Claude models, not the engine's reader). Rows whose labeler says \"not blind\" were relabelled after seeing results."),
      ...(codex && codexCsv ? [aiKey("codex", codexCsv, codex, "AI answer key written by Codex without seeing the engine's answers.")] : []),
    ],
    keyAgreement: { humanPlanner: keyAgreement(human, planner), ...(codex ? { humanCodex: keyAgreement(human, codex), plannerCodex: keyAgreement(planner, codex) } : {}) },
    skipped,
    scores,
    gate: { rule: `precision of "clear" ≥ ${GATE.minPrecision} on the hidden set against both AI keys (≥ ${GATE.minDecided} decided each, ≥ ${GATE.minClearCalls} clear calls both keys decided) and ≥ ${GATE.minPersonPrecision} on the person's labels`, ...gate },
    publicWording: gate.passed ? PUBLIC_WORDING : null,
    benchmarked: gate.passed,
  };
  if (options.write) {
    await writeFile(join(publicDir, "bench.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    const indexPath = join(publicDir, "index.json");
    const index = PublicIndexSchema.parse(JSON.parse(await readFile(indexPath, "utf8")));
    await writeFile(indexPath, `${JSON.stringify({ ...index, benchmarked: gate.passed }, null, 2)}\n`, "utf8");
  }
  const scoredRows = rows.filter((row) => !skippedIds.has(row.passageId));
  return {
    report,
    humanDisagreements: disagreements(scoredRows, human, levels),
    plannerWorst: disagreements(scoredRows, planner, levels).slice(0, 10),
  };
}

// ---- One rule's bench (recheck-and-card2): bench/<first word of the rule id>/ ----------------------------------------
// to-label.csv + split.json come from `sample-for-labels.ts --rule <id>`; every bench/<dir>/labels-<name>.csv is an
// answer key ("labels-person.csv" = a person; any other name = an AI key). Builders never write labels.

export type RuleBenchOptions = { ruleId: string; benchDir?: string; dataDir?: string; predictionsPath?: string; publicDir?: string; write?: boolean; outPath?: string; now?: Date };

export async function runRuleBench(options: RuleBenchOptions) {
  const benchDir = options.benchDir ?? join(process.cwd(), "bench", options.ruleId.split("-")[0]);
  const dataDir = options.dataDir ?? process.env.DATA_DIR ?? "data";
  const predictionsPath = options.predictionsPath ?? join(dataDir, "bench-predictions.jsonl");
  const now = options.now ?? new Date();
  const [labelsCsv, splitText, predictionText, cardText, files] = await Promise.all([
    readFile(join(benchDir, "to-label.csv"), "utf8"), readFile(join(benchDir, "split.json"), "utf8"), readFile(predictionsPath, "utf8"),
    loadCard(options.ruleId), readdir(benchDir),
  ]);
  const card = cardText;
  const rows = parseLabels(labelsCsv);
  const split = JSON.parse(splitText) as { dev: string[]; frozen: string[] };
  const rowIds = new Set(rows.map((row) => row.passageId));
  // Only this rule's decisions; a passage id is already specific to its card.
  const levels = new Map([...readLevels(predictionText)].filter(([id]) => rowIds.has(id)));
  const missing = rows.filter((row) => !levels.has(row.passageId)).map((row) => row.passageId);
  const keyFiles = files.filter((name) => /^labels-[\w-]+\.csv$/.test(name)).sort();
  // labels-dev-<x>.csv is key <x>'s labels for the practice (dev) passages: one key, two files.
  const keyId = (name: string) => name.slice("labels-".length, -".csv".length).replace(/^dev-/, "");
  const keys = await Promise.all([...new Set(keyFiles.map(keyId))].map(async (id) => {
    const csvs = await Promise.all(keyFiles.filter((name) => keyId(name) === id).map((name) => readFile(join(benchDir, name), "utf8")));
    const key = new Map(csvs.flatMap((csv) => [...parseKeyCsv(csv)]));
    const csv = csvs.map((text, i) => (i === 0 ? text : text.split(/\r?\n/).slice(1).join("\n"))).join("\n");
    return { id, kind: id === "person" || id === "human" ? "person" as const : "ai" as const, csv, key };
  }));
  const docReasons = await skippedDocReasons(dataDir, card.appliesFrom);
  const skippedIds = new Set(rows.filter((row) => docReasons.has(row.docId)).map((row) => row.passageId));
  const scored = (ids: string[]) => ids.filter((id) => !skippedIds.has(id) && levels.has(id));
  const groups = { dev: scored(split.dev), frozen: scored(split.frozen) };
  const sampleCoverage = (ids: string[]) => ({
    sampled: ids.length,
    scored: ids.filter((id) => !skippedIds.has(id) && levels.has(id)).length,
    skipped: ids.filter((id) => skippedIds.has(id)).length,
    missingDecision: ids.filter((id) => !skippedIds.has(id) && !levels.has(id)).length,
  });
  const scores = Object.fromEntries(keys.map(({ id, key }) => [id, { dev: scoreKey(groups.dev, key, levels), frozen: scoreKey(groups.frozen, key, levels) }]));
  const ai = keys.filter((key) => key.kind === "ai");
  const person = keys.find((key) => key.kind === "person");
  const parts = [
    ...(ai.length >= 2 ? [] : [{ passed: false, reason: `${ai.length} of 2 AI answer keys labelled` }]),
    ...ai.map((key) => keyGate(`${key.id} (hidden set)`, scores[key.id].frozen)),
    clearCallsGate(clearCallsBothDecided(groups.frozen, ai.map((key) => key.key), levels)),
    ...(person ? [keyGate("person's labels", scoreKey([...groups.dev, ...groups.frozen], person.key, levels), GATE.minPersonPrecision, 1)] : []),
  ];
  const gate = { passed: parts.every((part) => part.passed), reason: parts.map((part) => part.reason).join("; ") };
  const engineCounts = Object.fromEntries((["clear", "possible", "none"] as const).map((level) => [level, [...levels.values()].filter((v) => v === level).length]));
  const report = {
    rule: card.id,
    cardStatus: card.status,
    date: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now),
    generatedAt: now.toISOString(),
    passages: rows.length,
    split: { dev: split.dev.length, frozen: split.frozen.length },
    sampleCoverage: { dev: sampleCoverage(split.dev), frozen: sampleCoverage(split.frozen) },
    engine: { decided: levels.size, missing: missing.length, levels: engineCounts },
    keys: keys.map(({ id, kind, csv, key }) => ({ id, kind, labeled: key.size, labelers: labelerCounts(csv) })),
    skipped: [...skippedIds].map((passageId) => ({ passageId, reason: docReasons.get(rows.find((row) => row.passageId === passageId)!.docId)! })),
    scores,
    gate: { rule: `precision of "clear" ≥ ${GATE.minPrecision} on the hidden set against two AI keys (≥ ${GATE.minDecided} decided each, ≥ ${GATE.minClearCalls} clear calls both keys decided)${person ? ` and ≥ ${GATE.minPersonPrecision} on the person's labels` : ""}`, ...gate },
    state: card.jurisdiction,
    // The sentence /method shows above the table (only once the gate passes), built from this report's own numbers.
    publicWording: gate.passed
      ? `Sampled ${split.frozen.length} hidden passages; scored ${sampleCoverage(split.frozen).scored} after ${sampleCoverage(split.frozen).skipped} skipped and ${sampleCoverage(split.frozen).missingDecision} without a saved engine decision. The two independent AI keys decided ${ai.map((key) => scores[key.id].frozen.decided).join(" and ")} scored passages.`
      : null,
    benchmarked: gate.passed, // the build copies this into the state's index.json (see build-public-data readBenchmarked)
  };
  if (options.write) {
    const publicDir = options.publicDir ?? join(process.cwd(), "public-data/live");
    await writeFile(join(publicDir, `bench-${card.id}.json`), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  }
  // A state's own score sheet: public-data/live/states/<xx>/bench.json.
  if (options.outPath) await writeFile(options.outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  return { report, missing };
}

/** How often the two keys agree on passages both labeled. */
export function keyAgreement(a: ReadonlyMap<string, KeyLabel>, b: ReadonlyMap<string, KeyLabel>) {
  const both = [...a.keys()].filter((id) => b.has(id));
  const differ = both.filter((id) => a.get(id) !== b.get(id));
  return {
    bothLabeled: both.length,
    agree: both.length - differ.length,
    conflictVsNot: differ.filter((id) => a.get(id) !== "unclear" && b.get(id) !== "unclear").length,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const value = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : undefined; };
  const ruleId = value("--rule");
  if (ruleId && ruleId !== "recess-punishment") {
    // npx tsx scripts/bench.ts --rule defiance-suspension [--write]   (--write → public-data/live/bench-<rule>.json)
    const pct = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
    // --bench-dir bench/defiance2 scores another sample of the same rule (default: bench/<first word of the rule id>).
    runRuleBench({ ruleId, benchDir: value("--bench-dir"), predictionsPath: value("--predictions"), write: process.argv.includes("--write"), outPath: value("--out") })
      .then(({ report, missing }) => {
        console.log(`${report.rule} (${report.cardStatus}): ${report.passages} passages (${report.split.dev} dev / ${report.split.frozen} hidden) · engine ${JSON.stringify(report.engine.levels)} · ${missing.length} without a saved decision`);
        if (report.keys.length === 0) console.log("No answer keys yet (bench/<dir>/labels-<name>.csv).");
        for (const [name, groups] of Object.entries(report.scores)) {
          for (const [group, s] of Object.entries(groups)) console.log(`${name.padEnd(8)} ${group.padEnd(6)} decided ${s.decided} · clear: precision ${pct(s.clear.precision)} recall ${pct(s.clear.recall)} (${s.clear.truePositive}/${s.clear.predicted})`);
        }
        console.log(`GATE ${report.gate.passed ? "PASSED" : "NOT PASSED"}: ${report.gate.reason}`);
      })
      .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
  } else if (process.argv.includes("--two-keys")) {
    // npx tsx scripts/bench.ts --two-keys [--predictions <jsonl>] [--write]   (--write updates public-data/live)
    const pct = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
    runTwoKeyBench({ labelsPath: value("--labels"), plannerPath: value("--planner"), codexPath: value("--codex"), predictionsPath: value("--predictions"), write: process.argv.includes("--write") })
      .then(({ report, humanDisagreements, plannerWorst }) => {
        for (const [name, groups] of Object.entries(report.scores)) {
          for (const [group, s] of Object.entries(groups)) {
            console.log(`${name.padEnd(7)} ${group.padEnd(6)} labeled ${s.labeled} (decided ${s.decided}, unclear ${s.unclear}, conflicts ${s.conflicts}) · clear: precision ${pct(s.clear.precision)} recall ${pct(s.clear.recall)} (${s.clear.truePositive}/${s.clear.predicted}) · clear-or-possible: precision ${pct(s.clearOrPossible.precision)} recall ${pct(s.clearOrPossible.recall)}`);
          }
        }
        for (const [pair, a] of Object.entries(report.keyAgreement)) console.log(`${pair}: agree on ${a.agree} of ${a.bothLabeled} (conflict vs not: ${a.conflictVsNot})`);
        console.log(`skipped on purpose (not scored): ${report.skipped.length}`);
        for (const sk of report.skipped) console.log(`- ${sk.group} ${sk.passageId}: ${sk.reason} · ${JSON.stringify(sk.labels)}`);
        console.log(`GATE ${report.gate.passed ? "PASSED" : "NOT PASSED"}: ${report.gate.reason}`);
        console.log(`\nDisagreements with the human key (${humanDisagreements.length}):`);
        for (const d of humanDisagreements) console.log(`- ${d.passageId} p.${d.page} engine ${d.level} · human ${d.label}: ${d.text.slice(0, 160)}`);
        console.log(`\n10 worst with the planner key:`);
        for (const d of plannerWorst) console.log(`- ${d.passageId} p.${d.page} engine ${d.level} · planner ${d.label}: ${d.text.slice(0, 160)}`);
      })
      .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
  } else runBench({ labelsPath: value("--labels"), predictionsPath: value("--predictions"), splitPath: value("--split"), outputPath: value("--output") })
    .then((metrics) => {
      for (const result of metrics) {
        const show = (value: number | null) => value === null ? "n/a" : `${(value * 100).toFixed(1)}%`;
        console.log(`${result.group}: precision ${show(result.precision)} · recall ${show(result.recall)} (${result.labeled} labeled)`);
        for (const miss of result.misses) console.log(`MISS ${miss.docId} p.${miss.page}: ${miss.text}`);
      }
    })
    .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
