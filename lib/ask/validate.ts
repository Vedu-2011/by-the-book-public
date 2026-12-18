// The quote check: an AI answer only reaches the page if CODE finds its quote, word for word, on the page it names.
import type { Candidate, AskPage } from "./retrieve";
import { CONTACT_LINE, normalizeForMatch } from "./text";

export interface ModelPick {
  id: string;
  page: number;
  quote: string;
}

export interface ProvenQuote {
  docId: string;
  page: number;
  /** The exact words as they appear on the page (taken from the page, not from the AI). */
  quote: string;
}

export interface Dropped {
  pick: ModelPick;
  why: "unknown-id" | "wrong-page" | "not-on-page" | "too-short" | "contact-details";
}

/** Shortest quote worth showing (a few words prove nothing). */
const MIN_QUOTE_WORDS = 5;

/** Finds `quote` inside `pageText` (never across a left-out part), ignoring only spacing, quote-mark and dash style; returns the page's own words. */
export function findOnPage(pageText: string, quote: string): string | null {
  // An empty line marks a left-out part of the page: a quote must sit inside one unbroken run of text.
  for (const run of pageText.split(/\n\s*\n/)) {
    const found = findInRun(run, quote);
    if (found) return found;
  }
  return null;
}

function findInRun(pageText: string, quote: string): string | null {
  const target = normalizeForMatch(quote);
  if (!target) return null;
  // Build the normalized page with a map back to the original characters, so the shown quote is the page's text.
  const source = pageText;
  let norm = "";
  const map: number[] = [];
  let lastSpace = true;
  for (let i = 0; i < source.length; i += 1) {
    const ch = normalizeForMatch(source[i] === "\n" ? " " : source[i]) || " ";
    if (ch === " ") {
      if (lastSpace) continue;
      lastSpace = true;
    } else lastSpace = false;
    for (const c of ch) {
      norm += c;
      map.push(i);
    }
  }
  // The quote must start and end on whole words ("ever" must not be cut out of "never").
  const isWordChar = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);
  let at = norm.indexOf(target);
  // An apostrophe or hyphen between letters is part of the word ("can't", "non-attendance").
  const joins = (c: string | undefined, next: string | undefined) => (c === "'" || c === "-") && isWordChar(next);
  const cutsWord = (i: number) => {
    const end = i + target.length;
    const before = isWordChar(norm[i - 1]) || (joins(norm[i - 1], norm[i - 2]) && isWordChar(target[0]));
    const after = isWordChar(norm[end]) || (joins(norm[end], norm[end + 1]) && isWordChar(target[target.length - 1]));
    return (before && isWordChar(target[0])) || (after && isWordChar(target[target.length - 1]));
  };
  while (at >= 0 && cutsWord(at)) {
    at = norm.indexOf(target, at + 1);
  }
  if (at < 0) return null;
  const start = map[at];
  const end = map[at + target.length - 1];
  return source.slice(start, end + 1).replace(/\s+/g, " ").trim();
}

/** Keeps only picks whose id is a real candidate, whose page matches, and whose quote is on that page word for word. */
export function validatePicks(
  picks: readonly ModelPick[],
  candidates: readonly Candidate[],
  pages: readonly AskPage[],
): { proven: ProvenQuote[]; dropped: Dropped[] } {
  const proven: ProvenQuote[] = [];
  const dropped: Dropped[] = [];
  for (const pick of picks) {
    const cand = candidates.find((c) => c.id === pick.id);
    if (!cand) { dropped.push({ pick, why: "unknown-id" }); continue; }
    if (cand.page !== pick.page) { dropped.push({ pick, why: "wrong-page" }); continue; }
    const page = pages.find((p) => p.docId === cand.docId && p.page === cand.page);
    const exact = page ? findOnPage(page.text, pick.quote) : null;
    if (!exact) { dropped.push({ pick, why: "not-on-page" }); continue; }
    if (exact.split(" ").length < MIN_QUOTE_WORDS) { dropped.push({ pick, why: "too-short" }); continue; }
    if (CONTACT_LINE.test(exact)) { dropped.push({ pick, why: "contact-details" }); continue; }
    if (proven.some((q) => q.docId === cand.docId && q.page === cand.page && q.quote === exact)) continue;
    proven.push({ docId: cand.docId, page: cand.page, quote: exact });
  }
  return { proven, dropped };
}
