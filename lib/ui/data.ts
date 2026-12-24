// Server-only loader for the small JSON files the site reads.
// Uses public-data/live/ once public-data/live/index.json exists (written by the engine lane),
// otherwise the made-up files in public-data/sample/.
// Rule cards come from engine/cards/<id>.json when the engine lane has published one, else the sample card.
import { CallsFileSchema, type CallsFile } from "@/lib/ui/calls";
import "server-only";
import { ArchiveIndexSchema, TimelineSchema, type ArchiveIndex, type Timeline } from "@/engine/archive/timeline";
import { savedHistory, type SavedHistory } from "@/lib/ui/archive";
import { type BaselineFile, BaselineFileSchema } from "@/lib/ui/baseline";
import { type WholeV2File, WholeV2FileSchema } from "@/lib/ui/whole-v2";
import { LogicCheckSchema, withCurrentLaw, type LogicCheck } from "@/lib/ui/logic";
import { createHash } from "node:crypto";
import { ReuseSchema, type ReuseData } from "@/lib/schema/reuse";
import { EvidenceIndexSchema, type EvidenceIndex } from "@/lib/ui/evidence";
import { CitationListSchema, DeadlawOutputSchema, type DeadlawOutput } from "@/engine/deadlaw/schema";
import { type BenchFile, BenchFileSchema } from "@/lib/ui/bench";
import { type PracticeFile, PracticeFileSchema } from "@/lib/ui/practice";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  CoverageSchema,
  HistoryIndexSchema,
  HistorySchema,
  PublicIndexSchema,
  RuleCardSchema,
  SchoolResultSchema,
  SchoolSchema,
  type Coverage,
  type History,
  type HistoryIndex,
  type PublicIndex,
  type RuleCard,
  type School,
  type SchoolResult,
} from "@/lib/schema";
import { bannerFor, type Banner, type DataSource } from "@/lib/ui/banner";
import { districtCode } from "@/lib/ui/district";
import { withOnlyOnLaws } from "@/lib/ui/laws";
import { headlineFor, type Headline } from "@/lib/ui/stats";
import { cardState } from "@/lib/ui/states";

export type { Banner, DataSource };

const CDS_PATTERN = /^\d{14}$/;
const RULE_ID_PATTERN = /^[a-z0-9-]+$/;
const LAW_FILE_PATTERN = /^[a-z0-9][a-z0-9.-]*\.(md|txt)$/;

// Overridable so tests (and the 10,000-school speed check) can point the site at a fixture folder.
// The folders are shipped with the server by next.config.ts → outputFileTracingIncludes,
// so the bundler is told not to trace these dynamic paths (that would pull in the whole project).
export function publicRoot(): string {
  return process.env.BTB_PUBLIC_DATA ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "public-data");
}
export function engineRoot(): string {
  return process.env.BTB_ENGINE_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "engine");
}

// ---- cached file reads: parse each file once per change (mtime), not once per request ----
const fileCache = new Map<string, { mtimeMs: number; raw: unknown }>();

function readParsed<T>(file: string, parse: (raw: unknown) => T): T | null {
  let mtimeMs: number;
  try {
    mtimeMs = statSync(file).mtimeMs;
  } catch {
    return null;
  }
  const hit = fileCache.get(file);
  const raw = hit && hit.mtimeMs === mtimeMs ? hit.raw : JSON.parse(readFileSync(file, "utf8"));
  if (!hit || hit.mtimeMs !== mtimeMs) fileCache.set(file, { mtimeMs, raw });
  return parse(raw);
}

/** Like readParsed, but a file that doesn't match its contract is logged and treated as missing. */
export function readOptional<T>(file: string, schema: z.ZodType<T>): T | null {
  try {
    return readParsed(file, (raw) => schema.parse(raw));
  } catch (error) {
    console.error(`[data] ${path.relative(process.cwd(), file)} does not match its contract:`, error);
    return null;
  }
}

// ---- which data, and which banner ----
export function dataSource(): DataSource {
  return existsSync(path.join(publicRoot(), "live", "index.json")) ? "live" : "sample";
}

/** The live index.json, or null for sample data (or an index that doesn't match its contract). */
export function loadIndex(): PublicIndex | null {
  if (dataSource() !== "live") return null;
  return readOptional(path.join(publicRoot(), "live", "index.json"), PublicIndexSchema);
}

export function siteBanner(): Banner {
  const source = dataSource();
  return bannerFor(source, source === "live" ? loadIndex() : null);
}

function dir(): string {
  return path.join(/*turbopackIgnore: true*/ publicRoot(), dataSource());
}

// ---- schools and results ----
export function loadSchools(): School[] {
  return readParsed(path.join(dir(), "schools.json"), (raw) => SchoolSchema.array().parse(raw)) ?? [];
}

const byCdsCache = new WeakMap<School[], Map<string, School>>();

export function loadSchool(cds: string): School | null {
  if (!CDS_PATTERN.test(cds)) return null;
  const schools = loadSchools();
  let map = byCdsCache.get(schools);
  if (!map) {
    map = new Map(schools.map((s) => [s.cds, s]));
    byCdsCache.set(schools, map);
  }
  return map.get(cds) ?? null;
}

export function loadResult(cds: string): SchoolResult | null {
  if (!CDS_PATTERN.test(cds)) return null;
  const result = readParsed(path.join(dir(), "results", `${cds}.json`), (raw) => SchoolResultSchema.parse(raw));
  // Live data shows findings only for laws that are switched on: a draft card's quotes never reach a page.
  // (Sample data is made up and labelled as such; its one card is a draft.)
  return result && dataSource() === "live" ? withOnlyOnLaws(result, isRuleOn) : result;
}

/** Is this rule card switched on? Unknown rules are not. */
/** A California card that is switched on (California results never show another state's card). */
export function isRuleOn(id: string): boolean {
  const rule = loadRule(id);
  return rule?.status === "on" && cardState(rule) === "CA";
}

/** The cds of every school with a published results file. */
export function loadResultIds(): string[] {
  const folder = path.join(dir(), "results");
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -".json".length))
    .filter((cds) => CDS_PATTERN.test(cds))
    .sort();
}

/** Every published results file (one per school that has one). */
export function loadAllResults(): SchoolResult[] {
  return loadResultIds()
    .map((cds) => loadResult(cds))
    .filter((r): r is SchoolResult => r !== null);
}

export function isDistrictCds(cds: string): boolean {
  return districtCode(cds) !== null;
}

/** The schools in a district. Accepts the 7- or 14-digit form of the code. */
export function loadDistrictSchools(districtCds: string): School[] {
  const code = districtCode(districtCds);
  if (!code) return [];
  return loadSchools()
    .filter((s) => districtCode(s.districtCds) === code)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Every district code (7-digit form), sorted. */
export function loadDistrictIds(): string[] {
  const codes = loadSchools()
    .map((s) => districtCode(s.districtCds))
    .filter((c): c is string => c !== null);
  return [...new Set(codes)].sort();
}

/** The defiance law's own test (public-data/live/bench-defiance-suspension.json); /method shows it once it passed. */
export function loadDefianceBench(): BenchFile | null {
  if (dataSource() !== "live") return null;
  const file = path.join(publicRoot(), "live", "bench-defiance-suspension.json");
  // Until it passes the file is only a plan (no keys or scores yet): read just the pass flag, then the whole thing.
  const gate = readOptional(file, z.object({ gate: z.object({ passed: z.boolean() }) }));
  return gate?.gate.passed ? readOptional(file, BenchFileSchema) : null;
}

/** The defiance test report even before it passes its gate (for honest "8 of 8, below the minimum" lines only). */
export function loadDefianceBenchAnyGate(): BenchFile | null {
  if (dataSource() !== "live") return null;
  return readOptional(path.join(publicRoot(), "live", "bench-defiance-suspension.json"), BenchFileSchema);
}

/** The accuracy test report (public-data/live/bench.json), or null when it isn't there yet. */
export function loadBench(): BenchFile | null {
  if (dataSource() !== "live") return null;
  return readOptional(path.join(publicRoot(), "live", "bench.json"), BenchFileSchema);
}

// Published files the /judges page links its numbers to, served as they are (never a path from a request).
const RAW_LIVE_FILES = {
  "ca-bench": "bench.json",
  "il-bench": "states/il/bench.json",
  "mn-bench": "states/mn/bench.json",
  "ok-bench": "states/ok/bench.json",
  "il-index": "states/il/index.json",
  "il-schools": "states/il/schools.json",
  "mn-index": "states/mn/index.json",
  "ok-index": "states/ok/index.json",
  deadlaw: "deadlaw.json",
  calls: "calls.json",
  baseline: "baseline.json",
  trap: "trap.json",
  consistency: "consistency.json",
} as const;

/** One of the published live files above, as parsed JSON, or null when it isn't there. */
export function loadRawLiveFile(name: keyof typeof RAW_LIVE_FILES): unknown {
  return readOptional(path.join(publicRoot(), "live", RAW_LIVE_FILES[name]), z.unknown());
}

/** What the engine called on every passage it read, per live law (public-data/live/calls.json), or null. */
export function loadCalls(): CallsFile | null {
  if (dataSource() !== "live") return null;
  return readOptional(path.join(publicRoot(), "live", "calls.json"), CallsFileSchema);
}

/** "Compared with the simple ways" (public-data/live/baseline.json), or null until the lead publishes it. */
export function loadBaseline(): BaselineFile | null {
  return readOptional(path.join(publicRoot(), "live", "baseline.json"), BaselineFileSchema);
}

/** Round 3: 100 held-out whole handbooks (public-data/live/whole-v2.json, scripts/whole-v2.ts score), or null. */
export function loadWholeV2(): WholeV2File | null {
  return readOptional(path.join(publicRoot(), "live", "whole-v2.json"), WholeV2FileSchema);
}

/** Pictures of the school's own page (public/evidence/index.json, Codex's evidence job), or null until it lands. */
const evidenceCache = new Map<string, EvidenceIndex | null>();
export function loadEvidence(): EvidenceIndex | null {
  const dir = process.env.BTB_EVIDENCE_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "evidence");
  const file = path.join(dir, "index.json");
  // A school page asks once per finding; the file only changes with a new build, so read it once per path.
  if (!evidenceCache.has(file)) evidenceCache.set(file, readOptional(file, EvidenceIndexSchema));
  return evidenceCache.get(file) ?? null;
}

/** Handbooks that still print a repealed rule (public-data/live/deadlaw.json, scripts/deadlaw.ts), or null. */
export function loadDeadlaw(): DeadlawOutput | null {
  if (dataSource() !== "live") return null;
  return readOptional(path.join(publicRoot(), "live", "deadlaw.json"), DeadlawOutputSchema);
}

/** The saved official text behind one repealed-law citation (engine/laws/<lawFile>), or null. */
export function loadDeadlawLawText(citationId: string): string | null {
  const list = readOptional(path.join(engineRoot(), "deadlaw", "citations.json"), CitationListSchema);
  const name = list?.find((c) => c.id === citationId)?.lawFile;
  if (!name || !LAW_FILE_PATTERN.test(name)) return null;
  const file = path.join(engineRoot(), "laws", name);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

/** The state's own defiance-only suspension counts (public-data/live/practice/defiance.json), or null. */
export function loadDefiancePractice(): PracticeFile | null {
  return readOptional(path.join(publicRoot(), "live", "practice", "defiance.json"), PracticeFileSchema);
}

// ---- saved copies (Internet Archive) ----
const TIMELINE_FILE_PATTERN = /^[A-Za-z0-9._-]+\.json$/;

function loadArchiveIndex(): ArchiveIndex | null {
  if (dataSource() !== "live") return null;
  return readOptional(path.join(publicRoot(), "archive", "index.json"), ArchiveIndexSchema);
}

/**
 * The saved-copies story for any of these published findings, or null. Joins on publishedFindingIds (the live finding
 * may come from the PDF copy while the timeline is from the web page). Several timelines can match (the same link
 * with and without "/"): the one with the most readable copies wins, so one is shown.
 */
export function loadSavedHistory(findings: readonly { id: string; cds: string }[]): SavedHistory | null {
  return loadSavedTimeline(findings)?.history ?? null;
}

/** The same match as loadSavedHistory, with the raw timeline file it was drawn from (served on /data for judges). */
export function loadSavedTimeline(
  findings: readonly { id: string; cds: string }[],
): { timeline: Timeline; history: SavedHistory } | null {
  const index = loadArchiveIndex();
  if (!index || findings.length === 0) return null;
  const wanted = new Map(findings.map((f) => [f.id, f.cds]));
  const matches = index.timelines
    .filter((e) => e.publishedFindingIds.some((id) => wanted.get(id) === e.cds))
    .filter((e) => TIMELINE_FILE_PATTERN.test(e.file))
    .sort((a, b) => b.readable - a.readable || a.file.localeCompare(b.file));
  for (const entry of matches) {
    const timeline = readOptional(path.join(publicRoot(), "archive", entry.file), TimelineSchema);
    const history = timeline ? savedHistory(timeline) : null;
    if (timeline && history) return { timeline, history };
  }
  return null;
}

// ---- the time row (public-data/live/history: dated saved copies per finding sentence) ----
function loadHistoryIndex(): HistoryIndex | null {
  if (dataSource() !== "live") return null;
  return readOptional(path.join(publicRoot(), "live", "history", "index.json"), HistoryIndexSchema);
}

/**
 * The history row (one sentence in one handbook) that lists this finding, by its id or any former id (a recheck can
 * renumber a finding), or null when there is none.
 */
export function loadHistoryRow(finding: { id: string; formerIds?: readonly string[] }): History | null {
  const ids = new Set([finding.id, ...(finding.formerIds ?? [])]);
  const entry = loadHistoryIndex()?.rows.find((r) => r.kind === "finding" && r.findingIds.some((id) => ids.has(id)));
  if (!entry || !TIMELINE_FILE_PATTERN.test(entry.file)) return null;
  return readOptional(path.join(publicRoot(), "live", "history", entry.file), HistorySchema);
}

// ---- the same words elsewhere (reuse.json) and the logic check (public-data/live/logic) ----
/** Sentence families and their totals, or null when the file isn't there (then no family line or page). */
// Read once per process: every school card and family page asks for the same two datasets.
let reuseMemo: { value: ReuseData | null } | null = null;
let logicMemo: LogicCheck[] | null = null;

export function loadReuse(): ReuseData | null {
  if (dataSource() !== "live") return null;
  reuseMemo ??= { value: readOptional(path.join(publicRoot(), "live", "reuse.json"), ReuseSchema) };
  return reuseMemo.value;
}

const LOGIC_FILE_PATTERN = /^[0-9A-Za-z_-]+_p\d+\.json$/;

/** Every finding's check file (one per handbook sentence), or [] when the logic check isn't published. */
export function loadLogicChecks(): LogicCheck[] {
  if (dataSource() !== "live") return [];
  const folder = path.join(publicRoot(), "live", "logic");
  if (!existsSync(folder)) return [];
  logicMemo ??= withCurrentLaw(
    readdirSync(folder)
      .filter((f) => LOGIC_FILE_PATTERN.test(f))
      .sort()
      .map((f) => readOptional(path.join(folder, f), LogicCheckSchema))
      .filter((c): c is LogicCheck => c !== null),
    logicLawHashes(),
  );
  return logicMemo;
}

const LogicRuleFileSchema = z.object({ cardId: z.string(), lawFile: z.string() });

/**
 * card id → sha256 of the law file its logic rule reads today (engine/logic/rules/*.json → lawFile), the same hash the
 * check files record. A rule or law file that can't be read is left out, so its checks show no panel.
 */
export function logicLawHashes(root = process.cwd()): Map<string, string> {
  const folder = path.join(root, "engine", "logic", "rules");
  const out = new Map<string, string>();
  if (!existsSync(folder)) return out;
  for (const f of readdirSync(folder).filter((x) => /^[a-z0-9-]+\.json$/.test(x))) {
    try {
      const rule = LogicRuleFileSchema.parse(JSON.parse(readFileSync(path.join(folder, f), "utf8")));
      if (rule.lawFile.includes("..")) continue;
      out.set(rule.cardId, createHash("sha256").update(readFileSync(path.join(root, rule.lawFile), "utf8")).digest("hex"));
    } catch {
      // unreadable rule or law file: no hash, so no panel for that law
    }
  }
  return out;
}

const ConsensusSchema = z.object({
  generatedAt: z.string(),
  rule: z.string(),
  totals: z.array(
    z.object({
      state: z.string(),
      ruleId: z.string(),
      handbooksClearToday: z.number().int(),
      handbooksClearBoth: z.number().int(),
    }),
  ),
});
export type Consensus = z.infer<typeof ConsensusSchema>;

/** What happens when both paths must agree (public-data/live/logic/consensus.json), or null. */
export function loadConsensus(): Consensus | null {
  if (dataSource() !== "live") return null;
  return readOptional(path.join(publicRoot(), "live", "logic", "consensus.json"), ConsensusSchema);
}

/** The logic check's generated report and its doc, for /method's "Two ways to decide" (read at build). */
export function loadLogicDocs(): { report: string | null; doc: string | null } {
  const read = (file: string) => (existsSync(file) ? readFileSync(file, "utf8") : null);
  const root = /*turbopackIgnore: true*/ process.cwd();
  return { report: read(path.join(root, "bench", "logic", "REPORT.md")), doc: read(path.join(root, "docs", "LOGIC.md")) };
}

export function loadCoverage(): Coverage | null {
  if (dataSource() !== "live") return null;
  return readOptional(path.join(publicRoot(), "live", "coverage.json"), CoverageSchema);
}

// ---- rule cards and law text ----
function cardFile(id: string): string | null {
  const live = path.join(engineRoot(), "cards", `${id}.json`);
  if (existsSync(live)) return live;
  const sample = path.join(publicRoot(), "sample", "rules", `${id}.json`);
  return existsSync(sample) ? sample : null;
}

export function loadRule(id: string): RuleCard | null {
  if (!RULE_ID_PATTERN.test(id)) return null;
  const file = cardFile(id);
  if (file) return readOptional(file, RuleCardSchema);
  // A card switched on while still in engine/cards/drafts counts too (a draft-status one there stays private).
  const draft = path.join(engineRoot(), "cards", "drafts", `${id}.json`);
  if (!existsSync(draft)) return null;
  const card = readOptional(draft, RuleCardSchema);
  return card?.status === "on" ? card : null;
}

function jsonIds(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -".json".length))
    .filter((id) => RULE_ID_PATTERN.test(id));
}

export function loadRules(): RuleCard[] {
  const ids = new Set([
    ...jsonIds(path.join(engineRoot(), "cards")),
    ...jsonIds(path.join(publicRoot(), "sample", "rules")),
    ...jsonIds(path.join(engineRoot(), "cards", "drafts")), // kept by loadRule only when switched on
  ]);
  return [...ids]
    .sort()
    .map((id) => loadRule(id))
    .filter((r): r is RuleCard => r !== null);
}

/** A rule card being written (engine/cards/drafts): only what /story and "coming soon" need, read loosely. */
const DraftCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  jurisdiction: z.string().optional(),
  law: z.object({ cite: z.string(), url: z.string().url().optional() }),
});
export type DraftCard = z.infer<typeof DraftCardSchema>;

export function loadDraftCards(): DraftCard[] {
  const folder = path.join(engineRoot(), "cards", "drafts");
  return jsonIds(folder)
    .sort()
    .map((id) => readOptional(path.join(folder, `${id}.json`), DraftCardSchema))
    .filter((c): c is DraftCard => c !== null);
}

export function loadRuleIds(): string[] {
  return loadRules().map((r) => r.id);
}

/** The saved official law text for a card, or null when the engine lane hasn't saved it yet. */
export function loadLawText(rule: RuleCard): string | null {
  const name = path.basename(rule.law.textFile);
  if (!LAW_FILE_PATTERN.test(name)) return null;
  const file = path.join(engineRoot(), "laws", name);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

/** docs/CREDITS.md, shown on /method. */
export function loadCredits(): string | null {
  const file = path.join(/*turbopackIgnore: true*/ process.cwd(), "docs", "CREDITS.md");
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

/** The headline numbers for every page (home, /map, /method): index.json when live, else counted from results. */
export function loadHeadline(): Headline {
  return headlineFor(loadIndex(), loadAllResults());
}

// ---- "How we check ourselves" (ui-3): the files each self-check card reads ----
function readRepoText(rel: string): string | null {
  try {
    return readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), rel), "utf8");
  } catch {
    return null;
  }
}

function readRepoJson(rel: string): unknown {
  const text = readRepoText(rel);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function readJsonl(rel: string): Record<string, unknown>[] {
  const text = readRepoText(rel);
  if (!text) return [];
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as Record<string, unknown>];
      } catch {
        return [];
      }
    });
}

/** Every check file in public-data/live/logic, before the today's-law filter (to count the ones built on older words). */
export function countAllLogicCheckFiles(): number {
  if (dataSource() !== "live") return 0;
  const folder = path.join(publicRoot(), "live", "logic");
  return existsSync(folder) ? readdirSync(folder).filter((f) => LOGIC_FILE_PATTERN.test(f)).length : 0;
}

export interface SelfCheckFiles {
  trap: unknown;
  consistency: unknown;
  /** bench/logic hidden (frozen) and live passages, each row with TypeScript's "final" and Z3's "z3" answer. */
  logicRows: Record<string, unknown>[];
  compilerResults: unknown;
  compilerReplay: unknown;
  censusDoc: string | null;
}

export function loadSelfCheckFiles(): SelfCheckFiles {
  return {
    trap: readOptional(path.join(publicRoot(), "live", "trap.json"), z.unknown()),
    consistency: readOptional(path.join(publicRoot(), "live", "consistency.json"), z.unknown()),
    logicRows: [...readJsonl("bench/logic/results-frozen.jsonl"), ...readJsonl("bench/logic/results-live.jsonl")],
    compilerResults: readRepoJson("bench/compiler/results.json"),
    compilerReplay: readRepoJson("bench/compiler/replay.json"),
    censusDoc: readRepoText("docs/CENSUS.md"),
  };
}

/** Raw bench and doc files the self-check cards link to, served as downloads under /data. */
export function loadRepoFile(rel: "bench/compiler/results.json" | "bench/compiler/replay.json"): unknown {
  return readRepoJson(rel);
}

export function loadCensusDoc(): string | null {
  return readRepoText("docs/CENSUS.md");
}

/** docs/SOURCES.md: every law, statistic, source and quote the site may show (CLAUDE.md: nothing in the UI unless listed). */
export function loadSourcesDoc(): string | null {
  return readRepoText("docs/SOURCES.md");
}
