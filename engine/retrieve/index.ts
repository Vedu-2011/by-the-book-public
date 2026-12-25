import type { Passage, RuleCard } from "@/lib/schema";

// Preserve headings and punctuation exactly enough for a human labeler to find them again.
const tidy = (value: string) => value.replace(/\s+/g, " ").trim();
const words = (value: string) => tidy(value).toLowerCase().split(/\s+/).filter(Boolean);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Letters, numbers and combining marks (\p{M}) all count as "inside a word", so "fee" + a combining accent is not a match.
const NOT_WORD_BEFORE = "(?<![\\p{L}\\p{M}\\p{N}])";
const NOT_WORD_AFTER = "(?![\\p{L}\\p{M}\\p{N}])";
const termPattern = (term: string) => tidy(term).toLowerCase().split(" ").map(escapeRe).join("[\\s-]+");

/** "substring": anywhere (the old way). "word" + whole: the whole word, plural s/es allowed. "word" + start: from a word's start. */
export function matchTerm(text: string, term: string, mode: "substring" | "word" = "substring", whole = true) {
  const hay = tidy(text).toLowerCase();
  if (mode === "substring") return hay.includes(tidy(term).toLowerCase());
  return new RegExp(`${NOT_WORD_BEFORE}${termPattern(term)}${whole ? `(?:e?s)?${NOT_WORD_AFTER}` : ""}`, "u").test(hay);
}

export type Pick = { passage: Passage; trigger: number; start: number; end: number }; // line indexes, end inclusive

/** Page text as tidy, non-empty lines (the units shortlist windows are made of). */
export const pageLines = (page: Passage) => page.text.split(/\r?\n/).map(tidy).filter(Boolean);

/** Find small, reviewable windows, with the lines each one covers. It never fetches or calls a model. */
export function shortlistLines(page: Passage, card: RuleCard, maxPicks = Infinity): Pick[] {
  const lines = pageLines(page);
  const hits: Pick[] = [];
  for (let i = 0; i < lines.length && hits.length < maxPicks; i += 1) {
    const line = lines[i];
    const mode = card.find.match ?? "substring";
    if (!card.find.must.every((term) => matchTerm(line, term, mode, true))) continue;
    if (card.find.mustAny && !card.find.mustAny.some((term) => matchTerm(line, term, mode, true))) continue;
    const nearby = lines.slice(Math.max(0, i - 2), Math.min(lines.length, i + 3)).join(" ");
    const hasNear = card.find.near.some((term) => matchTerm(nearby, term, mode, false));
    if (!hasNear) continue;
    const start = Math.max(0, i - 3);
    const selected: string[] = [];
    let count = 0;
    let first = i;
    for (let j = i; j >= start && count < card.find.window; j -= 1) {
      const lineWords = words(lines[j]);
      selected.unshift(lines[j]);
      count += lineWords.length;
      first = j;
    }
    let last = i;
    for (let j = i + 1; j < lines.length && count < card.find.window; j += 1) {
      selected.push(lines[j]);
      count += words(lines[j]).length;
      last = j;
    }
    const text = tidy(selected.join(" "));
    if (!hits.some((hit) => hit.passage.text === text)) hits.push({ passage: { ...page, text }, trigger: i, start: first, end: last });
  }
  return hits;
}

/** Find small, reviewable windows. It never fetches or calls a model. */
export function shortlist(page: Passage, card: RuleCard, maxPicks = Infinity): Passage[] {
  return shortlistLines(page, card, maxPicks).map((pick) => pick.passage);
}

export function shortlistText(docId: string, page: number, text: string, card: RuleCard): Passage[] {
  return shortlist({ docId, page, text }, card);
}
