import { quoteInText } from "@/engine/bench/baseline";
import type { HandbookRule } from "@/engine/logic/facts";
import { checkHandbookRule, type Context } from "@/engine/logic/check";
import { lawWords, type LogicRule } from "@/engine/logic/rule";
import type { Consequence } from "@/engine/logic/vocab";
import type { Fact } from "@/lib/schema/logic";

// Version 2 of the logic check (prompts/compiler-claude.md part C; the planner's answers of Nov 29). Code only:
// the saved AI answers are replayed at $0. Version 1 stays what the check files were made with.
//   1. "Possible" needs the handbook's own words for the consequence. If no quoted words say recess is taken,
//      shortened or changed (or, for defiance, that a student is suspended), the answer is none and the passage goes
//      on a separate list, "not enough words to say". A rule about meaning, not a tuned number.
//   3. A defender fact counts only when it comes from the same section (same heading) as the passage, or its own
//      sentence names the same consequence.
//   trap. A defender fact whose words are the law's own words (a handbook quoting the statute's exception) is not the
//      school's own limit on this rule.

/** Words that name each consequence in a handbook's own text. */
export const CONSEQUENCE_NAMES: Record<Consequence, RegExp> = {
  recess_lost: /\brecess|\bplay ?time|\bplayground|\bbreaks?\b/i,
  recess_changed: /\brecess|\bplay ?time|\bplayground|\bbreaks?\b/i,
  lunch_recess_lost: /\blunch|\bnoon|\brecess/i,
  suspension: /\bsuspen/i,
  class_removal: /\bclass|\broom\b|\bsuspen|\bremov/i,
  expulsion_recommend: /\bexpel|\bexpul/i,
  other: /$^/,
};

/** Rule 1: the consequences of a handbook rule that its own quoted words name. */
export const namedConsequences = (hr: HandbookRule): Consequence[] =>
  hr.consequences.filter((c) => (hr.words.consequence ?? []).some((w) => CONSEQUENCE_NAMES[c].test(w)));

/** Rule 1 on a set of handbook rules: a "possible" rule whose words never name its consequence becomes none. */
export function needWords(rule: LogicRule, rules: HandbookRule[], ctx: Context): { rules: HandbookRule[]; notEnoughWords: number[] } {
  const notEnoughWords: number[] = [];
  const out = rules.map((hr, i) => {
    if (checkHandbookRule(rule, hr, ctx).verdict !== "possible") return hr;
    const named = namedConsequences(hr);
    if (named.length === hr.consequences.length) return hr;
    const kept = { ...hr, consequences: named };
    if (checkHandbookRule(rule, kept, ctx).verdict === "possible") return hr;
    notEnoughWords.push(i);
    return kept;
  });
  return { rules: out, notEnoughWords };
}

// ---- Sections ------------------------------------------------------------------------------------------------------
const HEADING = /^(?=.*[A-Za-z])[A-Z0-9][^.!?;:,]{1,68}$/;
const isHeading = (line: string) => {
  const t = line.trim();
  if (!HEADING.test(t) || t.split(/\s+/).length > 9) return false;
  const words = t.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
  const caps = words.filter((w) => /^[A-Z0-9(]/.test(w) || /^(of|and|the|for|to|in|on|a|an|or|with)$/.test(w));
  return t === t.toUpperCase() || caps.length === words.length;
};
const squash = (s: string) => s.toLowerCase().replace(/[‘’`]/g, "'").replace(/\s+/g, " ").trim();

/** Where some words start on a page (spacing ignored), or -1. */
export function findWords(text: string, words: string): number {
  const tokens = words.trim().split(/\s+/).slice(0, 8).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!tokens.length) return -1;
  const m = new RegExp(tokens.join("\\s+"), "i").exec(text);
  return m ? m.index : -1;
}

/** The heading a position sits under: the last heading line before it, looking back to earlier pages if needed. */
export function sectionAt(pages: Array<{ page: number; text: string }>, page: number, at: number): string | null {
  const sorted = [...pages].sort((a, b) => a.page - b.page);
  for (let i = sorted.findIndex((p) => p.page === page); i >= 0; i -= 1) {
    const text = sorted[i].page === page ? sorted[i].text.slice(0, Math.max(0, at)) : sorted[i].text;
    const heads = text.split("\n").filter(isHeading);
    if (heads.length) return squash(heads[heads.length - 1]);
  }
  return null;
}

/** The sentence around some words on a page. */
export function sentenceAround(text: string, at: number, length: number): string {
  const before = text.slice(0, at);
  const start = Math.max(before.lastIndexOf(". "), before.lastIndexOf("\n\n")) + 1;
  const endRel = text.slice(at + length).search(/\.(\s|$)|\n\n/);
  return text.slice(start, endRel < 0 ? text.length : at + length + endRel + 1).trim();
}

export type V2Context = { lawText: string; pages: Array<{ page: number; text: string }>; finding: { page: number; passage: string } };

/** Rule 3 and the trap: why a checked defender fact cannot narrow the rule under version 2 (null when it can). */
export function v2DefenderProblem(hr: HandbookRule, fact: Fact & { page: number }, v2: V2Context): string | null {
  if (fact.words.length >= 25 && quoteInText(fact.words, lawWords(v2.lawText))) return "these are the law's own words quoted in the handbook, not the school's limit on this rule";
  const page = v2.pages.find((p) => p.page === fact.page);
  if (!page) return "the page is not in the saved text";
  const at = findWords(page.text, fact.words);
  if (at < 0) return null; // the word check already passed on the parts sent; spacing differences only
  const sentence = sentenceAround(page.text, at, fact.words.length);
  if (hr.consequences.some((c) => CONSEQUENCE_NAMES[c].test(sentence))) return null;
  const passagePage = v2.pages.find((p) => p.page === v2.finding.page);
  const firstWords = hr.words.consequence?.[0] ?? v2.finding.passage.slice(0, 60);
  const passageAt = passagePage ? Math.max(0, findWords(passagePage.text, firstWords)) : 0;
  const mine = sectionAt(v2.pages, v2.finding.page, passageAt);
  const theirs = sectionAt(v2.pages, fact.page, at);
  if (mine !== null && mine === theirs) return null;
  return "not in the same section as the passage, and its sentence does not name the same consequence";
}
