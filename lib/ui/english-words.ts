// Finds English left in Spanish page text (mock judges, Dec 6 + Dec 17). Quotes from handbooks and laws are evidence and
// stay in English; the page marks them lang="en" (or puts them in <q>/<blockquote>), and the browser check skips those.
// This file only scores plain text: a run of words with several English-only function words is English.

/** Common English words that are not also Spanish words. */
const ENGLISH_ONLY = new Set(
  (
    "the and with this that these those which from have been were will would should could their they them your you " +
    "our only every about because into what when where who how not for are was its it's is or of to in on at by an be " +
    "it we if than then there here also does did can"
  ).split(" "),
);

/**
 * Text that stays in English on every page: the site's own name, and words quoted inside a Spanish sentence
 * («…» or “…”), which are a handbook's or law's own words.
 */
const KEEP = [/\bBy the Book\b/gi, /«[^»]*»/g, /“[^”]*”/g];

/** English-only words in one text, in order (lower case). */
export function englishWords(text: string): string[] {
  const cleaned = KEEP.reduce((s, re) => s.replace(re, " "), text);
  return (cleaned.toLowerCase().match(/[a-z']+/g) ?? []).filter((w) => ENGLISH_ONLY.has(w));
}

/** A text reads as English when it has at least `min` English-only words. */
export function looksEnglish(text: string, min = 3): boolean {
  return englishWords(text).length >= min;
}
