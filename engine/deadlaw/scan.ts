// Finds handbook text that still prints a law that is gone (repealed) or moved (renumbered). Pure functions, no AI.
import rawCitations from "./citations.json";
import { CitationListSchema, type Citation } from "./schema";

export const CITATIONS: readonly Citation[] = CitationListSchema.parse(rawCitations);

/** Same limits as the engine's quote check (engine/validate): 6–60 words, found on the cited page. */
export const MIN_QUOTE_WORDS = 6;
export const MAX_QUOTE_WORDS = 60;
/** How far before and after a match we look for words saying the law is old ("formerly", "repealed"). */
export const NEGATION_WINDOW_CHARS = 160;
/** Words before the match kept when a sentence is too long and has to be cut down to MAX_QUOTE_WORDS. */
const WORDS_BEFORE_MATCH = 25;

// Words near a match that say the handbook already knows the law changed. English and Spanish (handbooks come in both).
const NEGATION = /\b(?:repeal\w*|formerly|previously|amended|no longer|delet\w*|eliminat\w*|supersed\w*|replaced|renumbered|SB\s?291|P\.?\s?A\.?\s?104-391|27-715|derog\w*|anteriormente|ya no)\b/i;

// An email address or a US phone number. Narrower than engine/validate's digit-run check on purpose: legal-reference
// lists ("35291.5-35291.7 … 48900-48926") are long digit runs but hold no personal data.
const PERSONAL_DATA = /[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/;

export const tidy = (value: string): string => value.replace(/\s+/g, " ").trim();
const wordCount = (value: string): number => value.trim().split(/\s+/).filter(Boolean).length;

export type Hit = {
  /** Exact text from the page (whitespace collapsed), 6–60 words, containing the match. */
  quote: string;
  /** What the pattern matched, e.g. "44807.5". */
  matched: string;
  /** True when the match came from the old rule's own words (not only its number). */
  phrase: boolean;
  /** True when the quote states the rule (who may do what), not only lists the section in a legal-reference list. */
  printsRule: boolean;
};

// The old rule's actor: a quote that names a teacher states the rule; a bare list of code sections does not.
const STATES_RULE = /\b(?:teachers?|maestr[oa]s?(?:\/a)?|staff)\b/i;

/**
 * Sentence starts: after ".", "!" or "?" followed by a space and a capital letter, opening quote, bullet or a numbered
 * heading ("4.4 RESTRICTION"). Not before
 * "(" or "[": a trailing "(E.C. 44807.5)" belongs to the sentence before it.
 */
function sentenceStarts(text: string): number[] {
  const starts = [0];
  const boundary = /[.!?]["”')\]]?\s+(?=[A-ZÁÉÍÓÚÑ¿¡"“●•▪]|\d+(?:\.\d+)+\s+[A-ZÁÉÍÓÚÑ])|\s[●•▪]\s/g;
  for (const m of text.matchAll(boundary)) starts.push((m.index ?? 0) + m[0].length);
  return starts;
}

/** The sentence around [from, to), widened to the next sentence while it is shorter than MIN_QUOTE_WORDS. */
function quoteAround(text: string, from: number, to: number): string {
  const starts = sentenceStarts(text);
  const startIndex = Math.max(0, starts.filter((s) => s <= from).length - 1);
  const begin = starts[startIndex];
  let endIndex = startIndex + 1;
  let end = starts[endIndex] ?? text.length;
  while (end < to || (wordCount(text.slice(begin, end)) < MIN_QUOTE_WORDS && end < text.length)) {
    endIndex += 1;
    end = starts[endIndex] ?? text.length;
  }
  const sentence = text.slice(begin, end).trim();
  if (wordCount(sentence) <= MAX_QUOTE_WORDS) return sentence;
  // Too long (a list of code sections): keep a word window that starts a little before the match.
  const words = sentence.split(" ");
  let at = 0;
  let matchWord = words.length - 1;
  for (let i = 0; i < words.length; i += 1) {
    if (begin + at + words[i].length > from) { matchWord = i; break; }
    at += words[i].length + 1;
  }
  const first = Math.max(0, Math.min(matchWord - WORDS_BEFORE_MATCH, words.length - MAX_QUOTE_WORDS));
  return words.slice(first, first + MAX_QUOTE_WORDS).join(" ");
}

/** Does the text near a match say the law was repealed, renumbered or changed? Then it is history, not a rule. */
export function isNegated(text: string, from: number, to: number): boolean {
  return NEGATION.test(text.slice(Math.max(0, from - NEGATION_WINDOW_CHARS), to + NEGATION_WINDOW_CHARS));
}

/** The engine's quote check: 6–60 words, on the page (whitespace and case ignored), no email or phone number. */
export function quoteOnPage(quote: string, pageText: string): boolean {
  const words = wordCount(quote);
  return words >= MIN_QUOTE_WORDS && words <= MAX_QUOTE_WORDS
    && tidy(pageText).toLowerCase().includes(tidy(quote).toLowerCase())
    && !PERSONAL_DATA.test(quote);
}

/** A pattern made of words only (no digits): the old rule's own wording rather than its section number. */
const isPhrasePattern = (source: string) => !/\d/.test(source.replace(/\\[a-z]/gi, ""));

/** Every place on one page where the old section is printed as a current rule. One hit per quote. */
export function findHits(pageText: string, citation: Pick<Citation, "patterns">): Hit[] {
  const text = tidy(pageText);
  const hits = new Map<string, Hit>();
  for (const source of citation.patterns) {
    for (const m of text.matchAll(new RegExp(source, "gi"))) {
      const from = m.index ?? 0;
      const to = from + m[0].length;
      if (isNegated(text, from, to)) continue;
      const quote = quoteAround(text, from, to);
      if (!quoteOnPage(quote, text)) continue;
      const known = hits.get(quote);
      const phrase = (known?.phrase ?? false) || isPhrasePattern(source);
      hits.set(quote, { quote, matched: known?.matched ?? m[0], phrase, printsRule: phrase || STATES_RULE.test(quote) });
    }
  }
  return [...hits.values()];
}

/** Has the school year (e.g. "2024-25") started after the law changed on effectiveDate? null when unknown. */
export function yearAfterChange(schoolYear: string | null, effectiveDate: string): boolean | null {
  if (!schoolYear || !/^\d{4}/.test(schoolYear)) return null;
  // A school year is taken to start on August 1 of its first year (stated in docs/DEADLAW.md).
  return `${schoolYear.slice(0, 4)}-08-01` > effectiveDate;
}
