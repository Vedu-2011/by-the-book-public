import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { decideLogic, notStatedByRule, type LogicDecision } from "@/engine/decide/logic";
import { checkPassage, type Context, type Verdict } from "@/engine/logic/check";
import { defend } from "@/engine/logic/defender";
import { loadLogicRule, type LogicRule, type LogicRuleId } from "@/engine/logic/rule";
import { z3CheckPassage } from "@/engine/logic/z3check";
import { passageVersion, type ReaderOptions } from "@/engine/reader";
import { readFacts } from "@/engine/reader/facts";
import { CheckSchema, type Check, type DefenderRecord, type TestCase } from "@/lib/schema/logic";
import type { Finding } from "@/lib/schema";

// The logic check inside "Check your own handbook" (/api/check; prompts/logic-3-claude.md step 3; event shapes in
// docs/LOGIC.md "Live check events"). For every passage today's decision calls clear or possible, the stream gets one
// "logic" event: the facts with their exact words, how many cases were tried and in how many the law is broken, the
// answer, the test case, and what was searched for an excuse. A handbook already published is shown from its saved
// check file (no AI). A new handbook runs the reader and the defender live, inside the check's own cost and time caps.
// A checker that did not run is never shown as if it had.

export type LogicFactOut = { slot: string; value: string; words: string; page: number; from: "reader" | "defender" };

export type LogicEvent = {
  type: "logic";
  /** "saved": from the check file made when the handbook was published · "live": worked out during this check. */
  source: "saved" | "live";
  ruleId: string;
  cardId: string;
  page: number;
  /** The finding's own quote, so the page can put this next to the right finding. */
  quote: string;
  todaysDecision: Verdict;
  facts: LogicFactOut[];
  /** Slots no rule in the passage states. */
  notStated: string[];
  /** Slots one rule in the passage states (so its words are quoted) and another rule leaves out. */
  notStatedInPart?: string[];
  /** Made-up cases tried (every way to fill the open facts), and how many of them the law does not allow. */
  cases: number;
  conflictCases: number;
  answer: Verdict;
  decidingFacts: Array<{ id: string; question: string }>;
  testCase: TestCase | null;
  excuse: { asked: boolean; pagesSearched: number; found: Array<{ slot: string; value: string; words: string; page: number }>; answerBefore: Verdict; answerAfter: Verdict; note: string };
  checkers: {
    typescript: Verdict;
    /** null = Z3 did not run for this passage (the note says why). */
    z3: Verdict | null;
    note: string;
    /** Time each checker took during this check; null for a saved check file. */
    ms: { typescript: number; z3: number | null } | null;
  };
};

export type LogicSummaryEvent = {
  type: "logic-summary";
  /** Passages today's decision called clear or possible, and how many of them got a logic event. */
  passages: number;
  checked: number;
  /** AI cost of the logic path in this check (0 for a published handbook). */
  costUsd: number;
  /** "ran": Z3 ran on every logic event · "not_run": the TypeScript checker only (note says why) · "saved": from check files. */
  z3: "ran" | "not_run" | "saved";
  note: string | null;
};

const CARD_TO_RULE: Record<string, LogicRuleId> = { "recess-punishment": "ca-recess", "defiance-suspension": "ca-defiance", "il-recess": "il-recess" };
export const logicRuleFor = (cardId: string): LogicRuleId | null => CARD_TO_RULE[cardId] ?? null;

const DIM_QUESTIONS: Record<string, string> = {
  force: "whether the handbook says this must happen, may happen, or only defines a word",
  reasons: "what the consequence is for (ordinary misbehavior, a safety threat, or a medical reason)",
  band: "which grades the rule is for",
  year: "which school year the handbook is for",
};
const question = (rule: LogicRule | null, id: string) => rule?.meanings.find((m) => m.id === id)?.question ?? DIM_QUESTIONS[id] ?? id;

function excuseOf(record: DefenderRecord): LogicEvent["excuse"] {
  return {
    asked: record.asked, pagesSearched: record.searchedPages.length,
    found: record.returned.map(({ slot, value, words, page }) => ({ slot, value, words, page })),
    answerBefore: record.verdictBefore, answerAfter: record.verdictAfter, note: record.note,
  };
}

/**
 * The slots the box may list under "The handbook does not say".
 * A passage can hold more than one rule: a slot one rule leaves out can be quoted by another. A slot that has a quoted
 * fact is on screen with its words, so it is never also listed as not said.
 */
export function slotsNeverStated(byRule: Array<{ slots: string[] }>, facts: Array<{ slot: string }>): string[] {
  const quoted = new Set(facts.map((f) => f.slot));
  return [...new Set(byRule.flatMap((n) => n.slots))].filter((slot) => !quoted.has(slot));
}

/** The other half: slots a rule leaves out although the box quotes words for them. Shown as "one rule here does not say", so the gap is not hidden. */
export function slotsStatedInPart(byRule: Array<{ slots: string[] }>, facts: Array<{ slot: string }>): string[] {
  const quoted = new Set(facts.map((f) => f.slot));
  return [...new Set(byRule.flatMap((n) => n.slots))].filter((slot) => quoted.has(slot));
}

/** A published handbook: the logic event straight from its saved check file. Both checkers ran when it was made. */
export function logicEventFromCheck(check: Check, quote: string): LogicEvent {
  let rule: LogicRule | null = null;
  try { rule = loadLogicRule(check.ruleId as LogicRuleId).rule; } catch { rule = null; }
  return {
    type: "logic", source: "saved", ruleId: check.ruleId, cardId: check.cardId, page: check.page, quote,
    todaysDecision: check.todaysDecision, facts: check.facts.map(({ slot, value, words, page, from }) => ({ slot, value, words, page, from })),
    notStated: slotsNeverStated(check.notStated, check.facts), notStatedInPart: slotsStatedInPart(check.notStated, check.facts),
    cases: check.checkerOutput.cases, conflictCases: check.checkerOutput.conflictCases, answer: check.verdict,
    decidingFacts: check.decidingFacts.map((d) => ({ id: d.id, question: d.question || question(rule, d.id) })),
    testCase: check.testCase, excuse: excuseOf(check.defender),
    checkers: {
      typescript: check.verdict,
      z3: check.solverAgrees ? check.verdict : null,
      note: check.solverAgrees
        ? `Both checkers ran on ${check.checkedAt.slice(0, 10)}, when this handbook was checked for the site, and gave the same answer. Anyone can rerun them with no AI: npx tsx scripts/logic.ts verify "${check.findingId}".`
        : "Z3 gave a different answer when this was checked for the site, so only the TypeScript answer is shown.",
      ms: null,
    },
  };
}

export type LiveLogicInput = {
  cardId: string;
  docId: string;
  page: number;
  passage: string;
  quote: string;
  todaysDecision: Verdict;
  pages: Array<{ page: number; text: string }>;
  ctx: Context;
};

export type LiveLogicOptions = {
  reader: ReaderOptions;
  recordingsDir: string;
  /** Try Z3 for this passage (the caller stops trying after Z3 failed or ran out of time once). */
  z3: boolean;
  z3TimeoutMs: number;
  /** Why Z3 is off, when the caller turned it off. */
  z3Off?: string;
};

const withTimeout = <T>(work: Promise<T>, ms: number) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), ms); })]).finally(() => clearTimeout(timer));
};

/** A new handbook: read the facts, check them, look for an excuse elsewhere in the handbook, then run the checkers. */
export async function liveLogicEvent(input: LiveLogicInput, options: LiveLogicOptions): Promise<{ event: LogicEvent; z3Failed: string | null } | null> {
  const ruleId = logicRuleFor(input.cardId);
  if (!ruleId) return null;
  const { rule } = loadLogicRule(ruleId);
  const key = `${input.docId}:${input.page}:logic:${passageVersion(input.passage)}`;
  const facts = await readFacts(rule, key, input.passage, options.recordingsDir, options.reader);
  if (!facts.ok) return null;
  const first = decideLogic(rule, facts.facts, input.passage, input.ctx);
  const defense = await defend(rule, first, input.pages, { page: input.page, passage: input.passage }, input.ctx, key, options.recordingsDir, options.reader);
  const final: LogicDecision = defense.decision;
  // The same checker on the same input once more, so the time shown is the checker alone (not the reader or defender).
  const t0 = performance.now();
  const ts = checkPassage(rule, final.rules, input.ctx).verdict;
  const tsMs = Math.round(performance.now() - t0);
  let z3: Verdict | null = null;
  let z3Ms: number | null = null;
  let z3Failed: string | null = null;
  if (options.z3) {
    const t1 = performance.now();
    try {
      z3 = await withTimeout(z3CheckPassage(rule, final.rules, input.ctx), options.z3TimeoutMs);
      z3Ms = Math.round(performance.now() - t1);
    } catch (error) {
      z3Failed = (error as Error).message === "timeout" ? `Z3 did not finish within ${Math.round(options.z3TimeoutMs / 1000)} seconds` : "Z3 could not start on this server";
    }
  }
  const best = final.best >= 0 ? final.results[final.best] : null;
  const fromDefender = (w: string) => defense.record.returned.find((r) => r.words === w);
  const why = z3Failed ?? options.z3Off ?? "Z3 is not run on this server";
  const event: LogicEvent = {
    type: "logic", source: "live", ruleId, cardId: input.cardId, page: input.page, quote: input.quote, todaysDecision: input.todaysDecision,
    facts: final.kept.map((f) => { const d = fromDefender(f.words); return { slot: f.slot, value: f.value, words: f.words, page: d?.page ?? input.page, from: d ? "defender" as const : "reader" as const }; }),
    notStated: slotsNeverStated(notStatedByRule(final), final.kept), notStatedInPart: slotsStatedInPart(notStatedByRule(final), final.kept),
    cases: best?.cases ?? 0, conflictCases: best?.conflictCases ?? 0, answer: ts,
    decidingFacts: (best?.decidingSet ?? []).map((id) => ({ id, question: question(rule, id) })),
    testCase: final.testCase, excuse: excuseOf(defense.record),
    checkers: {
      typescript: ts, z3,
      note: z3 === null
        ? `Only the TypeScript checker ran here (${why}). Z3, the second checker, was not used for this answer.`
        : z3 === ts ? "Both checkers ran during this check and gave the same answer." : "The two checkers gave different answers here. Treat this answer as unsettled.",
      ms: { typescript: tsMs, z3: z3Ms },
    },
  };
  return { event, z3Failed };
}

// ---- a published handbook: its saved check files ----
const logicDir = () => join(/*turbopackIgnore: true*/ process.env.BTB_PUBLIC_DATA ?? join(process.cwd(), "public-data"), "live", "logic");
let savedMemo: Check[] | null = null;

/** Every saved check file (consensus.json and anything that is not a check file are skipped). */
export function savedChecks(dir = logicDir()): Check[] {
  if (savedMemo && dir === logicDir()) return savedMemo;
  let names: string[] = [];
  try { names = readdirSync(dir).filter((n) => n.endsWith(".json") && n !== "consensus.json"); } catch { names = []; }
  const out = names.flatMap((n) => {
    try { const parsed = CheckSchema.safeParse(JSON.parse(readFileSync(join(dir, n), "utf8"))); return parsed.success ? [parsed.data] : []; } catch { return []; }
  });
  if (dir === logicDir()) savedMemo = out;
  return out;
}

/** The logic events for a published handbook's clear and possible findings, from saved check files (no AI), then a summary. */
export function savedLogicEvents(docId: string, findings: Finding[], checks: Check[] = savedChecks()): Array<LogicEvent | LogicSummaryEvent> {
  const wanted = new Map<string, Finding>();
  for (const f of findings) if (f.level === "clear" || f.level === "possible") {
    const k = `${f.ruleId}:${f.page}`;
    if (!wanted.has(k) || f.level === "clear") wanted.set(k, f);
  }
  const events: LogicEvent[] = [];
  for (const [k, f] of wanted) {
    const check = checks.find((c) => c.doc.id === docId && `${c.cardId}:${c.page}` === k);
    if (check) events.push(logicEventFromCheck(check, f.quote));
  }
  const missing = wanted.size - events.length;
  return [...events, {
    type: "logic-summary", passages: wanted.size, checked: events.length, costUsd: 0, z3: "saved",
    note: missing ? `${missing} of ${wanted.size} passages have no saved logic check yet.` : null,
  }];
}
