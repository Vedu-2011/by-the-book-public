// The verdict line for a proven quote. It comes ONLY from what the site already decided (published findings) and
// the rule cards' own trigger words — never from the AI.
import type { Finding, RuleCard } from "@/lib/schema";
import { matchTerm } from "@/engine/retrieve";
import { normalizeForMatch } from "./text";
import type { ProvenQuote } from "./validate";

export type Verdict =
  /** A published finding covers this sentence: show its law and its level (clear / possible). */
  | { kind: "finding"; ruleId: string; level: "clear" | "possible" }
  /** The sentence is about a rule the site checks, and the check did not mark it. */
  | { kind: "checked"; ruleId: string }
  /** No rule card covers it. */
  | { kind: "not-checked" };

/** Words in a row two texts must share to count as the same sentence (findings quote a window, not a sentence). */
const SHARED_RUN = 8;

const words = (t: string) => normalizeForMatch(t).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(Boolean);

/** True when one text holds the other, or they share a run of SHARED_RUN words (or the whole of the shorter one). */
export function sameSentence(a: string, b: string): boolean {
  const wa = words(a);
  const wb = words(b);
  const ja = wa.join(" ");
  const jb = wb.join(" ");
  if (!ja || !jb) return false;
  if (ja.includes(jb) || jb.includes(ja)) return true;
  const run = Math.min(SHARED_RUN, wa.length, wb.length);
  const grams = new Set<string>();
  for (let i = 0; i + run <= wa.length; i += 1) grams.add(wa.slice(i, i + run).join(" "));
  for (let i = 0; i + run <= wb.length; i += 1) if (grams.has(wb.slice(i, i + run).join(" "))) return true;
  return false;
}

/** Does a card's own trigger (its must-words plus one near-word) appear in this text? */
export function cardCovers(card: RuleCard, text: string): boolean {
  const mode = card.find.match ?? "substring";
  if (!card.find.must.every((term) => matchTerm(text, term, mode, true))) return false;
  if (card.find.mustAny && !card.find.mustAny.some((term) => matchTerm(text, term, mode, true))) return false;
  return card.find.near.some((term) => matchTerm(text, term, mode, false));
}

/**
 * findings: the school's published findings (only those of switched-on laws).
 * cards: the switched-on rule cards for the school's state that its handbooks were read for.
 */
export function verdictFor(quote: ProvenQuote, findings: readonly Finding[], cards: readonly RuleCard[]): Verdict {
  const hit = findings.find(
    (f) => f.docId === quote.docId && f.page === quote.page &&
      [f.quote, ...(f.alsoOnPage ?? []).map((x) => x.quote)].some((q) => sameSentence(q, quote.quote)),
  );
  if (hit) {
    const also = (hit.alsoOnPage ?? []).find((x) => sameSentence(x.quote, quote.quote));
    const level = sameSentence(hit.quote, quote.quote) ? hit.level : (also?.level ?? hit.level);
    return { kind: "finding", ruleId: hit.ruleId, level };
  }
  const card = cards.find((c) => cardCovers(c, quote.quote));
  return card ? { kind: "checked", ruleId: card.id } : { kind: "not-checked" };
}
