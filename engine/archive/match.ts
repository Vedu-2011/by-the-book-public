// "Is this exact sentence in that old copy?" — no AI, just text. Pure functions.
// Near-exact means: same words in the same order, ignoring case, spacing, line breaks, punctuation,
// curly vs straight quotes and HTML entities (&rsquo; and friends).

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: "-", mdash: "-", hellip: "...",
};

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    const c = code.toLowerCase();
    try {
      if (c.startsWith("#x")) return String.fromCodePoint(parseInt(c.slice(2), 16));
      if (c.startsWith("#")) return String.fromCodePoint(parseInt(c.slice(1), 10));
    } catch {
      return m;
    }
    return NAMED[c] ?? m;
  });
}

/** Lowercase words joined by single spaces. Apostrophes inside words are dropped ("student's" → "students"). */
export function matchForm(text: string): string {
  return decode(text)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’ʼ'`]/g, "")
    .replace(/-\s*\n\s*/g, "") // a word broken across lines in a PDF: "disci-\nplinary"
    .match(/[\p{L}\p{N}]+/gu)
    ?.join(" ") ?? "";
}

/** Fewer words than this is too short to prove anything. */
export const MIN_QUOTE_WORDS = 6;

/**
 * Does this copy talk about the rule's topic at all (every one of the card's "must" terms appears)?
 * A copy that never says "recess" is a link list, a stub page or a different file — it can't show the sentence
 * was removed, so it counts as "unreadable", never as "not there".
 */
export function mentionsTopic(pages: readonly { text: string }[], mustTerms: readonly string[]): boolean {
  if (mustTerms.length === 0) throw new Error("No topic terms given");
  const haystack = ` ${matchForm(pages.map((p) => p.text).join("\n"))} `;
  return mustTerms.every((term) => {
    const t = matchForm(term);
    return t !== "" && [t, `${t}s`, `${t}es`].some((form) => haystack.includes(` ${form} `));
  });
}

/** True when every word of the quote appears, in order, in the text (pages joined, so a quote may cross a page). */
export function quoteInPages(quote: string, pages: readonly { text: string }[]): boolean {
  const needle = matchForm(quote);
  if (needle.split(" ").length < MIN_QUOTE_WORDS) throw new Error("Quote too short to match safely");
  const haystack = matchForm(pages.map((p) => p.text).join("\n"));
  return ` ${haystack} `.includes(` ${needle} `);
}
