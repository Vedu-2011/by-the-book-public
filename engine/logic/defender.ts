import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { quoteInText } from "@/engine/bench/baseline";
import { decideRules, type LogicDecision } from "@/engine/decide/logic";
import type { Context } from "@/engine/logic/check";
import { factProblem, parseGrades, type HandbookRule, type KeptFact, type Rejected } from "@/engine/logic/facts";
import type { LogicRule, LogicRuleId } from "@/engine/logic/rule";
import { askModel, passageVersion, type ReaderOptions } from "@/engine/reader";
import { FactSchema, type DefenderRecord, type Fact } from "@/lib/schema/logic";
import { v2DefenderProblem, type V2Context } from "@/engine/logic/v2";

// The defender: for a clear or possible answer, plain code gathers other places in the SAME handbook that could
// excuse or narrow the rule (same topic words, "unless", "except", "in accordance with", definitions, grade or
// school-year headings). One AI call returns only excusing or narrowing facts, each with exact words. Code checks
// the words against the gathered text, adds the facts and reruns the checker. Everything is saved, also when
// nothing comes back. FROZEN prompt: changing it changes defenderPromptHash.

export type Page = { page: number; text: string };
export type Gathered = { page: number; start: number; end: number; why: string; text: string };

// One entry per logic rule (typed by rule id, so a new rule without one fails typecheck).
const TOPIC_WORDS: Record<LogicRuleId, RegExp> = {
  "ca-recess": /\brecess|\bplay ?time|\blunch recess/i,
  "il-recess": /\brecess|\bplay ?time/i,
  "mn-recess": /\brecess/i,
  "ok-recess": /\brecess/i,
  "ca-defiance": /\bsuspen|\bdefian|\bdisrupt/i,
};
const EXCUSE_WORDS: Array<[string, RegExp]> = [
  ["unless", /\bunless\b/i],
  ["except", /\bexcept\b|\bexception/i],
  ["in accordance with", /\bin accordance with\b|\bas (?:allowed|permitted|authorized) by (?:law|the education code)|\blegally authorized/i],
  ["definition", /\bmeans\b|\bis defined as\b|\bdefinition/i],
  ["grade heading", /\bgrades? (?:tk|k|\d{1,2})\s*(?:-|–|to|through)\s*\d{1,2}\b|\b(?:elementary|middle|high) school (?:students|only)/i],
  ["school year", /\b20\d\d\s*[-–]\s*(?:20)?\d\d\s+school year/i],
];
const WINDOW = 450;
export const MAX_GATHERED = 6;

/** Plain-code search of the whole handbook for text that could excuse or narrow the finding (not the passage itself). */
export function gatherDefense(rule: LogicRule, pages: Page[], finding: { page: number; passage: string }): Gathered[] {
  const topic = TOPIC_WORDS[rule.id as LogicRuleId];
  if (!topic) throw new Error(`No defender topic words for logic rule ${rule.id}`);
  const hits: Array<Gathered & { score: number }> = [];
  for (const p of pages) {
    const text = p.text;
    for (const [why, re] of EXCUSE_WORDS) {
      const g = new RegExp(re.source, "gi");
      for (let m = g.exec(text); m; m = g.exec(text)) {
        const start = Math.max(0, m.index - WINDOW);
        const end = Math.min(text.length, m.index + WINDOW);
        const snippet = text.slice(start, end);
        if (!topic.test(snippet)) continue;
        if (p.page === finding.page && finding.passage.includes(snippet.slice(WINDOW - 40, WINDOW + 40))) continue;
        const score = (why === "unless" || why === "except" || why === "in accordance with" ? 3 : 1) + (p.page === finding.page ? 1 : 0);
        hits.push({ page: p.page, start, end, why, text: snippet, score });
      }
    }
  }
  // Best first; drop overlaps on the same page.
  hits.sort((a, b) => b.score - a.score || a.page - b.page || a.start - b.start);
  const out: Gathered[] = [];
  for (const h of hits) {
    if (out.some((o) => o.page === h.page && h.start < o.end && o.start < h.end)) continue;
    out.push({ page: h.page, start: h.start, end: h.end, why: h.why, text: h.text });
    if (out.length >= MAX_GATHERED) break;
  }
  return out;
}

const DefenderFactSchema = FactSchema.extend({ page: z.number().int().nonnegative() }).strict();
const DefenderAnswerSchema = z.object({ facts: z.array(DefenderFactSchema).max(12) }).strict();
type DefenderAnswer = z.infer<typeof DefenderAnswerSchema>;
const DEFENDER_OUTPUT_SCHEMA = JSON.parse(JSON.stringify(z.toJSONSchema(DefenderAnswerSchema))) as Record<string, unknown>;

export function defenderPrompt(rule: LogicRule, ruleWords: string, gathered: Gathered[], retry = false) {
  return [
    `A school handbook has this rule about ${rule.topic}:`,
    `RULE: "${ruleWords}"`,
    "Below are other parts of the same handbook. Find only words in them that LIMIT or NARROW this rule: when it is used, for which grades, for which reasons, or a statement that this consequence is not used.",
    "Report each as a fact: slot, value, words (3 to 40 words copied exactly from one part below) and page (the page number of that part).",
    "Allowed facts:",
    "  condition: safety_threat_only | serious_harm_only | parent_consent | iep_team | student_choice | as_law_allows | other",
    "  grades: like \"K-5\", \"6-8\" (only if the part says the rule is only for those grades)",
    "  force: forbidden (only if the part says this consequence is not used)",
    "  reason: misbehavior | defiance | incomplete_work | safety_threat | serious_harm | medical | other (only if the part says the rule is only for that reason)",
    "Only report words that are about this same rule. If nothing limits it, return {\"facts\": []}. Never guess.",
    "Return only the JSON object.",
    retry ? "Your prior response was invalid. Follow the exact JSON shape." : "",
    gathered.map((g) => `PAGE ${g.page}:\n${g.text}`).join("\n\n---\n\n"),
  ].filter(Boolean).join("\n\n");
}

export function defenderPromptHash(rule: LogicRule): string {
  return createHash("sha256").update(defenderPrompt(rule, "", [])).digest("hex").slice(0, 16);
}

function parseDefender(text: string): DefenderAnswer | null {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return DefenderAnswerSchema.parse(JSON.parse(cleaned));
  } catch {
    return null;
  }
}

/** Adds a narrowing fact to a handbook rule (grades intersect; other slots add a value). */
export function narrow(hr: HandbookRule, fact: Fact): HandbookRule {
  const words = { ...hr.words, [fact.slot]: [...(hr.words[fact.slot] ?? []), fact.words] };
  if (fact.slot === "grades") {
    const g = parseGrades(fact.value)!;
    // Callers reject a range that does not overlap the rule's own grades (defenderProblem), so this never widens.
    const grades: [number, number] = hr.grades ? [Math.max(hr.grades[0], g[0]), Math.min(hr.grades[1], g[1])] : g;
    return grades[0] <= grades[1] ? { ...hr, grades, words } : hr;
  }
  if (fact.slot === "condition") return { ...hr, conditions: [...new Set([...hr.conditions, fact.value as HandbookRule["conditions"][number]])], words };
  if (fact.slot === "force") return { ...hr, forces: [...new Set([...hr.forces, fact.value as HandbookRule["forces"][number]])], words };
  // Only fills a reason the passage left open (defenderProblem rejects the rest); several reasons add up.
  if (fact.slot === "reason") return { ...hr, reasons: [...new Set([...hr.reasons, fact.value as HandbookRule["reasons"][number]])], words };
  return hr;
}

const NARROWING = new Set(["condition", "grades", "force", "reason"]);

/** Why a checked defender fact cannot narrow the passage's own rule (null when it can). */
export function defenderProblem(original: HandbookRule, fact: Fact): string | null {
  if (fact.slot === "reason" && original.reasons.length) return "the passage already names what the consequence is for";
  if (fact.slot === "grades" && original.grades) {
    const g = parseGrades(fact.value);
    if (g && (g[1] < original.grades[0] || g[0] > original.grades[1])) return "grades do not overlap the rule's own grades";
  }
  return null;
}

export type DefenseOutcome = { decision: LogicDecision; record: DefenderRecord; added: KeptFact[]; rejected: Rejected[] };

/** Runs the defender for one clear/possible decision (saved answers are reused; replay mode never calls the AI). */
export async function defend(
  rule: LogicRule, decision: LogicDecision, pages: Page[], finding: { page: number; passage: string }, ctx: Context,
  key: string, recordingsDir: string, options: ReaderOptions = {}, v2?: V2Context,
): Promise<DefenseOutcome> {
  const gathered = gatherDefense(rule, pages, finding);
  const base = { searchedPages: pages.map((p) => p.page), passages: gathered.map(({ page, start, end, why }) => ({ page, start, end, why })), verdictBefore: decision.verdict };
  if (decision.verdict === "none" || decision.best < 0) {
    return { decision, added: [], rejected: [], record: { ...base, asked: false, returned: [], verdictAfter: decision.verdict, costUsd: 0, note: "Not asked: the answer is already none." } };
  }
  if (gathered.length === 0) {
    return { decision, added: [], rejected: [], record: { ...base, asked: false, returned: [], verdictAfter: decision.verdict, costUsd: 0, note: "Nothing in the handbook matched the search, so the AI was not asked." } };
  }
  const hr = decision.rules[decision.best];
  const ruleWords = [...(hr.words.consequence ?? []), ...(hr.words.reason ?? [])].join(" … ");
  const prompt = defenderPromptHash(rule);
  const textHash = passageVersion(gathered.map((g) => g.text).join("\n") + ruleWords);
  const file = join(/*turbopackIgnore: true*/ recordingsDir, `${encodeURIComponent(key)}.json`);
  let answer: DefenderAnswer | null = null;
  let costUsd = 0;
  let reused = false;
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    if (saved.prompt === prompt && saved.text === textHash) { answer = saved.answer; costUsd = saved.costUsd ?? 0; reused = true; }
  } catch {
    // no saved answer
  }
  if (!reused) {
    if ((options.mode ?? "replay") === "replay") {
      return { decision, added: [], rejected: [], record: { ...base, asked: false, returned: [], verdictAfter: decision.verdict, costUsd: 0, note: "Not asked: replay mode and no saved defender answer." } };
    }
    answer = await askModel({ prompt: (retry) => defenderPrompt(rule, ruleWords, gathered, retry), schema: DEFENDER_OUTPUT_SCHEMA, parse: parseDefender },
      { ...options, onUsage: (u) => { costUsd += u.costUsd; options.onUsage?.(u); } });
    await mkdir(recordingsDir, { recursive: true });
    await writeFile(file, `${JSON.stringify({ answer, prompt, text: textHash, costUsd }, null, 2)}\n`, "utf8");
  }
  const returned = answer?.facts ?? [];
  const added: KeptFact[] = [];
  const rejected: Rejected[] = [];
  let narrowed = hr;
  for (const f of returned) {
    const { page, ...fact } = f;
    const where = gathered.filter((g) => g.page === page).map((g) => g.text).join("\n");
    const why = !NARROWING.has(fact.slot) ? `slot ${fact.slot} cannot narrow a rule`
      : fact.slot === "force" && fact.value !== "forbidden" ? "only force=forbidden can narrow a rule"
      : !where ? `page ${page} was not among the parts sent`
      : !quoteInText(fact.words, where) ? "words are not in the parts sent for that page"
      : factProblem(fact, where) ?? defenderProblem(hr, fact) ?? (v2 ? v2DefenderProblem(hr, f, v2) : null);
    if (why) { rejected.push({ ...fact, why }); continue; }
    narrowed = narrow(narrowed, fact);
    added.push({ ...fact, rule: decision.best });
  }
  const rules = decision.rules.map((r, i) => (i === decision.best ? narrowed : r));
  const after = added.length ? decideRules(rule, rules, [...decision.kept, ...added], [...decision.rejected, ...rejected], ctx) : decision;
  return {
    decision: after, added, rejected,
    record: {
      ...base, asked: true, returned, verdictAfter: after.verdict, costUsd,
      note: `${reused ? "Saved answer reused. " : ""}${returned.length} fact(s) returned; ${added.length} kept after the word check, ${rejected.length} rejected.`,
    },
  };
}
