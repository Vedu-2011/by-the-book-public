// Text helpers shared by the corpus builder, retrieval and the quote validator. No I/O.

/** An email address or a phone number: such lines never enter the corpus, and quotes with them are dropped. */
export const CONTACT_LINE = /[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?\d[\d ().-]{7,}\d)/;

/** Keep line breaks (sentences are cut on them) but collapse runs of spaces and tabs. */
export function tidyPageText(text: string): string {
  return text.split(/\r?\n/).map((l) => l.replace(/[ \t ]+/g, " ").trim()).filter(Boolean).join("\n");
}

/** One line of whitespace, curly quotes made straight, dashes made plain: used only to COMPARE text. */
export function normalizeForMatch(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”‟″]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** The question as a cache key: lower case, letters and numbers only, one space. */
export function normalizeQuestion(q: string): string {
  return q.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
