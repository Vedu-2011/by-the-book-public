import { createHash } from "node:crypto";

// Plain-AI baseline helpers (prompts/baseline-claude.md). Pure functions only, so the scoring rules are tested and frozen.

export type Level = "clear" | "possible" | "none";

/** Same normalisation the engine's quote check uses (engine/validate tidy): lower case, one space between words. */
export const tidy = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();

/** Straight quotes and dashes, so a curly apostrophe in an answer is not counted as a changed word. */
const plainMarks = (value: string) => value.replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-");

/** Remove the quote marks a model puts around a quote (and nothing inside it). */
export function stripOuterQuotes(quote: string): string {
  return quote.trim().replace(/^["'“”‘’`]+/, "").replace(/["'“”‘’`]+$/, "").trim();
}

/** Word-for-word: the quote (outer quote marks removed) appears in the text, ignoring case, spacing and curly marks. */
export function quoteInText(quote: string, text: string): boolean {
  const q = tidy(plainMarks(stripOuterQuotes(quote)));
  if (!q) return false;
  return tidy(plainMarks(text)).includes(q);
}

export type PlainVerdict = "yes" | "no" | "cant_tell" | "unparsed";
export type PlainAnswer = { verdict: PlainVerdict; quote: string };

function verdictOf(word: string): PlainVerdict {
  const w = word.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim();
  if (/^(can'?t|cannot|can not) tell\b/.test(w) || /^unclear\b/.test(w)) return "cant_tell";
  if (/^yes\b/.test(w)) return "yes";
  if (/^no\b/.test(w)) return "no";
  return "unparsed";
}

const ANSWER_LINE = /^\s*\**\s*answer\s*\**\s*:\s*\**/i;
const QUOTE_LINE = /^\s*\**\s*quote\s*\**\s*:\s*/i;

/** Reads "ANSWER: yes | no | can't tell" and "QUOTE: ..." lines. Anything else is "unparsed" (never re-asked). */
export function parsePlainAnswer(text: string): PlainAnswer {
  const lines = text.replace(/\r/g, "").split("\n");
  const answerLine = lines.find((line) => ANSWER_LINE.test(line));
  const quoteIndex = lines.findIndex((line) => QUOTE_LINE.test(line));
  const verdict = verdictOf(answerLine ? answerLine.replace(ANSWER_LINE, "") : text.trim());
  const quote = quoteIndex >= 0
    ? [lines[quoteIndex].replace(QUOTE_LINE, ""), ...lines.slice(quoteIndex + 1)].join(" ").trim()
    : "";
  return { verdict, quote: /^(none|n\/a|-)?\.?$/i.test(stripOuterQuotes(quote)) ? "" : quote };
}

/** yes → "clear", can't tell (or an answer we could not read) → "possible", no → "none". */
export function plainLevel(verdict: PlainVerdict): Level {
  if (verdict === "yes") return "clear";
  if (verdict === "no") return "none";
  return "possible";
}

export type HandbookFlag = { page: number | null; quote: string };

const FLAG_LINE = /page\s*\**\s*:?\s*\**\s*([0-9]+)?[^|]*\|\s*\**\s*quote\s*\**\s*:\s*(.+)$/i;
const QUOTE_ONLY = /^\s*\**\s*quote\s*\**\s*:\s*(.+)$/i;

/** "PAGE: 12 | QUOTE: ..." lines; "NONE" (or no such line) → no flags. */
export function parseHandbookAnswer(text: string): HandbookFlag[] {
  const flags: HandbookFlag[] = [];
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.replace(/^\s*[-*\d.)]*\s*(?=page|quote)/i, "");
    const m = FLAG_LINE.exec(line);
    if (m) { flags.push({ page: m[1] ? Number(m[1]) : null, quote: stripOuterQuotes(m[2]) }); continue; }
    const q = QUOTE_ONLY.exec(line);
    if (q) flags.push({ page: null, quote: stripOuterQuotes(q[1]) });
  }
  return flags.filter((flag) => flag.quote.length > 0);
}

const words = (value: string) => tidy(plainMarks(value)).replace(/[^a-z0-9' ]/g, " ").split(/\s+/).filter(Boolean);

/** The two texts share a run of at least n words in a row (how "found the known sentence" is decided). */
export function sharesRun(a: string, b: string, n = 6): boolean {
  const wa = words(a);
  const wb = ` ${words(b).join(" ")} `;
  if (wa.length === 0) return false;
  if (wa.length < n) return wb.includes(` ${wa.join(" ")} `);
  for (let i = 0; i + n <= wa.length; i += 1) if (wb.includes(` ${wa.slice(i, i + n).join(" ")} `)) return true;
  return false;
}

/** A repeatable random draw: order by sha256(seed + id), take the first n. */
export function seededPick<T>(items: readonly T[], idOf: (item: T) => string, seed: string, n: number): T[] {
  const rank = (item: T) => createHash("sha256").update(`${seed}\0${idOf(item)}`).digest("hex");
  return [...items].map((item) => ({ item, r: rank(item) })).sort((a, b) => (a.r < b.r ? -1 : a.r > b.r ? 1 : 0)).slice(0, n).map((x) => x.item);
}

/** The whole word, any case ("recess" matches "Recess" and "recess." but not "recessed"). */
export function hasWord(text: string, word: string): boolean {
  return new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text);
}

/** Fill {name} slots in a frozen prompt template. Every slot must be given. */
export function fillTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (!(name in values)) throw new Error(`Prompt slot {${name}} has no value.`);
    return values[name];
  });
}

/** File name of the engine's saved reader answer for one passage (scripts/run-engine.ts key, URI-encoded). */
export function recordingName(docId: string, page: number, ruleId: string, passageId: string): string {
  return `${encodeURIComponent(`${docId}:${page}:${ruleId}:${passageId}`)}.json`;
}

export type QuotedCall = { level: Level; quote: string | null; text: string };

/** Clear calls whose (non-empty) quote is not word-for-word in the passage, and clear calls with no quote at all. */
export function clearQuoteCounts(calls: readonly QuotedCall[]): { clear: number; notInText: number; withoutQuote: number } {
  const clear = calls.filter((c) => c.level === "clear");
  const quoted = clear.filter((c) => c.quote && c.quote.trim());
  return { clear: clear.length, notInText: quoted.filter((c) => !quoteInText(c.quote!, c.text)).length, withoutQuote: clear.length - quoted.length };
}

/** The same job at scale: cost per handbook × handbooks (the count is always read from the published data, never typed). */
export function atScale(usdPerHandbook: number, handbooks: number): number {
  if (!Number.isFinite(usdPerHandbook) || usdPerHandbook < 0 || !Number.isInteger(handbooks) || handbooks < 0) throw new Error("atScale needs a cost ≥ 0 and a whole handbook count ≥ 0.");
  return usdPerHandbook * handbooks;
}
