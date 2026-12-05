// Server-only loaders for the states other than California (Illinois, Minnesota, Oklahoma). Each is published beside
// California's live data, in public-data/live/states/<il|mn|ok>/:
//   index.json        same shape as California's index.json (PublicIndexSchema)
//   schools.json      schools in the SchoolSchema shape, with the state's own ids (StateSchoolSchema)
//   results/<id>.json SchoolResultSchema, one per school
// A state is LIVE only when its index.json exists AND at least one rule card for it is switched on. Until then its
// pages say "coming soon" and no finding (no quote) is ever shown: results keep only findings of cards that are on.
import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  PublicIndexSchema,
  SchoolResultSchema,
  SchoolSchema,
  type PublicIndex,
  type RuleCard,
  type SchoolResult,
} from "@/lib/schema";
import { type BenchFile, BenchFileSchema } from "@/lib/ui/bench";
import { engineRoot, loadHeadline, loadRules, loadSourcesDoc, publicRoot, readOptional } from "@/lib/ui/data";
import { citesFolder } from "@/lib/ui/source-refs";
import { formatNumber, getLang, t, tCount, translator } from "@/lib/ui/i18n";
import { onLaws, withOnlyOnLaws } from "@/lib/ui/laws";
import { headlineDoubleConfirmed } from "@/lib/ui/self-checks";
import { DISTRICT_ID, OTHER_STATES, SCHOOL_ID, type OtherState, type StateCode } from "@/lib/ui/states";
import type { Headline } from "@/lib/ui/stats";

/** A school in one of these states: the SchoolSchema fields with that state's own id shapes. */
function schoolSchemaFor<C extends OtherState>(code: C) {
  return SchoolSchema.extend({
    cds: z.string().regex(SCHOOL_ID[code], `must be a ${code} school id`),
    districtCds: z.string().regex(DISTRICT_ID[code], `must be a ${code} district id`),
    state: z.literal(code),
    ncesId: z.string().nullable().optional(),
    websiteSource: z.string().optional(),
  });
}
const SCHOOL_SCHEMAS = {
  IL: schoolSchemaFor("IL"),
  MN: schoolSchemaFor("MN"),
  OK: schoolSchemaFor("OK"),
};
type SchoolOf<C extends OtherState> = z.infer<(typeof SCHOOL_SCHEMAS)[C]>;
export type StateSchool = SchoolOf<OtherState>;
export const IlSchoolSchema = SCHOOL_SCHEMAS.IL;
export type IlSchool = SchoolOf<"IL">;

function stateDir(code: OtherState): string {
  return path.join(publicRoot(), "live", "states", code.toLowerCase());
}

/** The rule cards switched on for a state. */
export function stateLaws(code: OtherState): RuleCard[] {
  return onLaws(loadRules(), code);
}

/** A state's own accuracy test (states/<x>/bench.json, written by scripts/bench.ts --out), or null. */
export function loadStateBench(code: OtherState): BenchFile | null {
  return readOptional(path.join(stateDir(code), "bench.json"), BenchFileSchema);
}

/** A state's census file, public-data/live/states/<x>/census.json (Codex Tab 4 writes it for MN/OK; planner decision Dec 1:
 * a new file, not a key in index.json). Read loosely until its shape is settled. Its presence says the census rule ran for
 * that snapshot, even when both readers confirmed every clear match and no finding carries a demotion note. */
const CensusFileSchema = z.record(z.string(), z.unknown());

export function loadStateCensus(code: OtherState): Record<string, unknown> | null {
  const census = readOptional(path.join(stateDir(code), "census.json"), CensusFileSchema);
  const indexAt = loadStateIndex(code)?.generatedAt;
  // Trusted only when it names the state's current index snapshot: a file left behind after the results were rebuilt
  // (or an empty one, or one from a newer build) says nothing about today's findings.
  // The producer writes the index's own generatedAt, so the two must be the same snapshot exactly.
  if (!census || !indexAt || census.generatedAt !== indexAt) return null;
  return census;
}

/**
 * How a state's clear matches were checked, in one line, or null. A benchmarked state needs none. A state whose snapshot
 * went through the census rule (it has a census.json, or a finding carries the build's own "two readers" note,
 * findingNote.twoReaders) says every clear call was read by two blind AI readers and only those both confirmed stayed
 * clear. Only a state with neither keeps "treat these as maybes"; that way no page calls the same findings clear and maybes.
 * Proof that EVERY clear finding was confirmed is checked in the gate, not at request time: tests/ui/mn-ok.test.ts matches
 * each published MN/OK clear finding to a bench/census row both readers labeled "conflict" (same file, page, passage),
 * so data rebuilt without the census fails the tests before it can be merged.
 */
export function checkNoteFor(
  benchmarked: boolean,
  censusRan: boolean,
  findings: readonly { note?: string | null }[],
  state: string,
): string | null {
  if (benchmarked) return null;
  if (censusRan || headlineDoubleConfirmed(findings, translator("en").t("findingNote.twoReaders")))
    return t("states.twoReadersCheck", { state });
  return t("home.pendingTest");
}

const checkNoteMemo = new Map<string, string | null>();

/**
 * "Both readers confirmed 14 of the 17 clear matches they read", from census.json: only when its numbers are whole and
 * its published-clear count equals the clear findings in today's results (so the numbers describe what the page shows).
 */
export function censusCounts(
  census: Record<string, unknown>,
  results: readonly { findings: readonly { level: string; status?: string }[] }[],
): { confirmed: number; checked: number } | null {
  const { confirmedByBothReaders: confirmed, clearFindingsChecked: checked, publishedClearFindings: published } = census;
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (!whole(confirmed) || !whole(checked) || !whole(published) || confirmed > checked) return null;
  // The published count (school copies) must describe today's results; confirmed-of-checked (one per passage the
  // readers saw) stands on its own, so the two are never compared with each other.
  // Same filter as the producer (scripts/build-state-census.ts): clear and not marked fixed.
  const clear = results.reduce(
    (sum, r) => sum + r.findings.filter((f) => f.level === "clear" && f.status !== "fixed").length,
    0,
  );
  return published === clear ? { confirmed, checked } : null;
}

export function stateCheckNote(code: OtherState): string | null {
  const index = loadStateIndex(code);
  if (!index || index.benchmarked) return null;
  const state = t(`states.${code}`);
  // Once per data snapshot (the index's generatedAt changes with every rebuild of the state's results) and language, so
  // an on-demand school or district page doesn't rescan the whole state.
  const census = loadStateCensus(code);
  // The numbers are a statistic, so they show only once docs/SOURCES.md links the census files (CLAUDE.md).
  const listed = census !== null && citesFolder(loadSourcesDoc() ?? "", `bench/census/${code.toLowerCase()}`);
  // The census summary's numbers are part of the key: a corrected file for the same snapshot changes the line.
  const censusKey = census
    ? JSON.stringify([census.confirmedByBothReaders, census.clearFindingsChecked, census.publishedClearFindings])
    : "";
  const key = `${stateDir(code)}:${index.generatedAt}:${censusKey}:${listed}:${getLang()}`;
  const cached = checkNoteMemo.get(key);
  if (cached !== undefined) return cached;
  let note: string | null;
  if (census !== null) {
    const line = checkNoteFor(false, true, [], state);
    // Only schools in today's schools.json: a results file left from a removed school is not published.
    const current = new Set(loadStateSchools(code).map((school) => school.cds));
    const counts = listed ? censusCounts(census, loadStateResults(code).filter((r) => current.has(r.cds))) : null;
    note = counts ? `${line} ${tCount("states.censusCounts", counts.confirmed, { checked: formatNumber(counts.checked) })}` : line;
  } else {
    note = checkNoteFor(false, false, loadStateResults(code).flatMap((r) => r.findings), state);
  }
  checkNoteMemo.set(key, note);
  return note;
}

export function loadStateIndex(code: OtherState): PublicIndex | null {
  return readOptional(path.join(stateDir(code), "index.json"), PublicIndexSchema);
}

/** A state is live when its data is published and a law card for it is switched on. */
export function isStateLive(code: OtherState): boolean {
  return loadStateIndex(code) !== null && stateLaws(code).length > 0;
}

export function loadStateSchools<C extends OtherState>(code: C): SchoolOf<C>[] {
  const schema = SCHOOL_SCHEMAS[code] as unknown as z.ZodType<SchoolOf<C>>;
  return readOptional(path.join(stateDir(code), "schools.json"), schema.array()) ?? [];
}

export function loadStateSchool<C extends OtherState>(code: C, id: string): SchoolOf<C> | null {
  if (!SCHOOL_ID[code].test(id)) return null;
  return loadStateSchools(code).find((s) => s.cds === id) ?? null;
}

/** One school's results with only findings for that state's cards that are on (none at all while it is a draft). */
export function loadStateResult(code: OtherState, id: string): SchoolResult | null {
  if (!SCHOOL_ID[code].test(id)) return null;
  const result = readOptional(path.join(stateDir(code), "results", `${id}.json`), SchoolResultSchema);
  if (!result) return null;
  const on = new Set(stateLaws(code).map((r) => r.id));
  return withOnlyOnLaws(result, (ruleId) => on.has(ruleId));
}

export function loadStateResultIds(code: OtherState): string[] {
  const folder = path.join(stateDir(code), "results");
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -".json".length))
    .filter((id) => SCHOOL_ID[code].test(id))
    .sort();
}

/**
 * True only while `next build` renders pages: one fixed snapshot of the data, thousands of pages that each need a whole
 * state's results. A running server never caches (a result file or a card can change under it and must show at once).
 */
export function inBuild(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

const resultsMemo = new Map<string, SchoolResult[]>();

export function loadStateResults(code: OtherState): SchoolResult[] {
  // Keyed by folder, so a test that points the site at other data still reads that data.
  const key = stateDir(code);
  const cached = inBuild() ? resultsMemo.get(key) : undefined;
  if (cached) return cached;
  const results = loadStateResultIds(code)
    .map((id) => loadStateResult(code, id))
    .filter((r): r is SchoolResult => r !== null);
  if (inBuild()) resultsMemo.set(key, results);
  return results;
}

/** Every live state's results other than California's (Illinois, Minnesota, Oklahoma), for site-wide totals. */
export function loadOtherStateResults(): SchoolResult[] {
  return OTHER_STATES.filter(isStateLive).flatMap(loadStateResults);
}

/** Each live state's index date, California's first: tells whether a derived file was built on today's data. */
export function liveIndexDates(): (string | undefined)[] {
  return OTHER_STATES.filter(isStateLive).map((code) => loadStateIndex(code)?.generatedAt);
}

export function loadStateDistrictSchools<C extends OtherState>(code: C, districtId: string): SchoolOf<C>[] {
  if (!DISTRICT_ID[code].test(districtId)) return [];
  return loadStateSchools(code)
    .filter((s) => s.districtCds === districtId)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function loadStateDistrictIds(code: OtherState): string[] {
  return [...new Set(loadStateSchools(code).map((s) => s.districtCds))].sort();
}

// Illinois's names, kept for the pages and tests that were written for Illinois alone.
export const ilLaws = () => stateLaws("IL");
export const loadIlBench = () => loadStateBench("IL");
export const loadIlIndex = () => loadStateIndex("IL");
export const isIlLive = () => isStateLive("IL");
export const loadIlSchools = () => loadStateSchools("IL");
export const loadIlSchool = (id: string) => loadStateSchool("IL", id);
export const loadIlResult = (id: string) => loadStateResult("IL", id);
export const loadIlResultIds = () => loadStateResultIds("IL");
export const loadIlResults = () => loadStateResults("IL");
export const loadIlDistrictSchools = (id: string) => loadStateDistrictSchools("IL", id);
export const loadIlDistrictIds = () => loadStateDistrictIds("IL");

/** The quoted lines ("> …") of a markdown file's first quote block, as paragraphs (blank ">" lines split them). */
function firstQuoteParagraphs(lines: readonly string[]): string[] {
  const start = lines.findIndex((l) => l.startsWith("> "));
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && !l.startsWith(">"));
  const paragraphs: string[] = [];
  let current: string[] = [];
  for (const line of lines.slice(start, end < 0 ? undefined : end)) {
    const text = line.replace(/^>\s?/, "").trim();
    if (text === "") {
      if (current.length) paragraphs.push(current.join(" "));
      current = [];
    } else current.push(text);
  }
  if (current.length) paragraphs.push(current.join(" "));
  return paragraphs;
}

/**
 * Only the subsections a citation names when it names a range ("§121A.611(c)-(e)" keeps (c), its numbered items, (d)
 * and (e)). A citation without a range keeps the whole block, as before.
 */
export function citedParagraphs(paragraphs: readonly string[], cite: string): string[] {
  const range = /\(([a-z])\)\s*[-–]\s*\(([a-z])\)/.exec(cite);
  if (!range) return [...paragraphs];
  const [from, to] = [range[1], range[2]];
  const kept: string[] = [];
  let inRange = false;
  for (const p of paragraphs) {
    const letter = /^\(([a-z])\)/.exec(p)?.[1];
    if (letter) inRange = letter >= from && letter <= to;
    if (inRange && (letter || /^\(\d+\)/.test(p))) kept.push(p);
  }
  return kept.length ? kept : [...paragraphs];
}

/**
 * The official law text a card points to when it lives in a state doc: in docs/states/<x>.md the first quoted block,
 * cut to the subsections the card cites (Illinois: 105 ILCS 5/27-715(e); Minnesota: §121A.611(c)-(e)). In
 * docs/states/candidates.md, the "Exact text" line of that state's section (Oklahoma: SB 1481). Null when there is none.
 */
export function loadStateLawText(card: RuleCard): string | null {
  const file = card.law.textFile;
  if (!/^docs\/states\/[a-z]+\.md$/.test(file)) return null;
  const full = path.join(path.dirname(engineRoot()), file);
  if (!existsSync(full)) return null;
  const lines = readFileSync(full, "utf8").split("\n");
  if (file.endsWith("/candidates.md")) return candidateText(lines, card.jurisdiction ?? "");
  const paragraphs = citedParagraphs(firstQuoteParagraphs(lines), card.law.cite);
  return paragraphs.length ? paragraphs.join(" ") : null;
}

const STATE_HEADINGS: Record<string, string> = { OK: "Oklahoma", MN: "Minnesota", IL: "Illinois" };

/** The quoted words on the "**Exact text" line under "## <State> — …" in docs/states/candidates.md, or null. */
function candidateText(lines: readonly string[], jurisdiction: string): string | null {
  const name = STATE_HEADINGS[jurisdiction.toUpperCase()];
  if (!name) return null;
  const start = lines.findIndex((l) => l.startsWith(`## ${name}`));
  if (start < 0) return null;
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## ")) break;
    if (!line.includes("**Exact text")) continue;
    const quoted = /“([^”]+)”/.exec(line)?.[1];
    if (quoted) return quoted.trim();
  }
  return null;
}

export interface StateSummary {
  code: StateCode;
  live: boolean;
  /** Only when live: the state's own index.json counts. */
  counts: Headline | null;
}

/** Per-state headline numbers for the home page (each from that state's index.json), plus whether it is live. */
export function stateSummaries(): StateSummary[] {
  // California is the site's original data (live or sample): it always counts.
  const ca: StateSummary = { code: "CA", live: true, counts: loadHeadline() };
  const others = OTHER_STATES.map((code): StateSummary => {
    const index = isStateLive(code) ? loadStateIndex(code) : null;
    return {
      code,
      live: index !== null,
      counts: index
        ? {
            handbooksRead: index.counts.handbooksRead,
            handbooksWithConflict: index.counts.handbooksWithConflict,
            handbooksFixed: index.counts.handbooksFixed,
          }
        : null,
    };
  });
  return [ca, ...others];
}

/** The site-wide headline: every live state's counts added up. */
export function totalHeadline(summaries: readonly StateSummary[]): Headline {
  return summaries.reduce<Headline>(
    (sum, s) =>
      s.live && s.counts
        ? {
            handbooksRead: sum.handbooksRead + s.counts.handbooksRead,
            handbooksWithConflict: sum.handbooksWithConflict + s.counts.handbooksWithConflict,
            handbooksFixed: sum.handbooksFixed + s.counts.handbooksFixed,
          }
        : sum,
    { handbooksRead: 0, handbooksWithConflict: 0, handbooksFixed: 0 },
  );
}
