// Handbook web pages → plain text. The page comes from a link anyone can send, so every step here walks the page once:
// no pattern that can look for a missing end tag again and again (a small page of "<!--<!--<!--" used to take minutes).

const DROPPED = new Set(["script", "style", "noscript", "svg", "form", "nav", "header", "footer"]);
const NEW_LINE_AFTER = new Set(["p", "div", "li", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "td", "section", "article", "blockquote", "br", "hr"]);
const TAG_NAME = /^<(\/?)([a-z][a-z0-9]*)/i;
/** The longest part of one <input> tag that is looked at for type="password". */
const MAX_INPUT_TAG = 2_000;
const LOGIN_WORD_WITHIN = 2_500;
const FORM_END_WITHIN = 500;

export const LOGIN_MESSAGE = "This page requires a login and can't be checked.";

/** Lower case for A–Z only, so every position in the copy is the same position in the page. */
const asciiLower = (value: string) => value.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[\da-f]{1,8}|#\d{1,10}|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity: string) => {
    if (entity.startsWith("#")) {
      const hex = entity[1] === "x" || entity[1] === "X";
      const codePoint = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isSafeInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : "\uFFFD";
    }
    return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " } as Record<string, string>)[entity.toLowerCase()] ?? match;
  }).replace(/&#x?[\da-f]{8,400};/gi, "\uFFFD");
}

/** Where the first `</name>` at or after `from` starts and ends, or null. */
function endTag(lower: string, name: string, from: number): { start: number; end: number } | null {
  const needle = `</${name}`;
  for (let at = lower.indexOf(needle, from); at !== -1; at = lower.indexOf(needle, at + needle.length)) {
    const next = lower[at + needle.length];
    if (next !== ">" && next !== undefined && !/\s/.test(next)) continue;
    const close = lower.indexOf(">", at + needle.length);
    return close === -1 ? null : { start: at, end: close + 1 };
  }
  return null;
}

/** The page with its tags taken out. Scripts, menus, forms and comments go with everything inside them. */
export function stripTags(source: string): string {
  const lower = asciiLower(source);
  const out: string[] = [];
  // An end that was not found once is never looked for again: that is what keeps this one pass.
  const missing = new Set<string>();
  let at = 0;
  while (at < source.length) {
    const open = source.indexOf("<", at);
    if (open === -1) { out.push(source.slice(at)); break; }
    out.push(source.slice(at, open));
    if (!missing.has("comment") && source.startsWith("<!--", open)) {
      const end = source.indexOf("-->", open + 4);
      if (end !== -1) { out.push(" "); at = end + 3; continue; }
      missing.add("comment");
    }
    const close = source.indexOf(">", open + 1);
    if (close === -1) { out.push(source.slice(open)); break; }
    if (close === open + 1) { out.push("<>"); at = close + 1; continue; }
    const tag = TAG_NAME.exec(source.slice(open, open + 16));
    const name = tag?.[2].toLowerCase() ?? "";
    if (tag && !tag[1] && DROPPED.has(name) && !missing.has(name)) {
      const end = endTag(lower, name, close + 1);
      if (end) { out.push(" "); at = end.end; continue; }
      missing.add(name);
    }
    const newLine = name === "br" || name === "hr" || (tag?.[1] === "/" && NEW_LINE_AFTER.has(name));
    out.push(newLine ? "\n" : " ");
    at = close + 1;
  }
  return out.join("");
}

/** Each <input> is read up to its ">", the next <input> or the limit, so no part of the page is read twice. */
function hasPasswordField(lower: string): boolean {
  let close = -1;
  for (let at = lower.indexOf("<input"); at !== -1; ) {
    const next = lower.indexOf("<input", at + 6);
    if (close < at) close = lower.indexOf(">", at);
    if (close === -1) return false;
    const end = Math.min(close, next === -1 ? close : next, at + MAX_INPUT_TAG);
    if (/\btype\s{0,20}=\s{0,20}["']?password\b/.test(lower.slice(at, end))) return true;
    at = next;
  }
  return false;
}

/** A form with login words near its start and its end close behind them. */
function hasLoginForm(lower: string): boolean {
  let formStart = -1;
  let nextStart = lower.indexOf("<form");
  let formEnd = lower.indexOf("</form>");
  for (const word of lower.matchAll(/sign\s{0,20}in|log\s{0,20}in|password/g)) {
    while (nextStart !== -1 && nextStart < word.index) { formStart = nextStart; nextStart = lower.indexOf("<form", nextStart + 5); }
    while (formEnd !== -1 && formEnd < word.index) formEnd = lower.indexOf("</form>", formEnd + 7);
    if (formStart === -1) continue;
    if (formEnd === -1) return false;
    if (word.index - formStart <= LOGIN_WORD_WITHIN + 5 && formEnd - (word.index + word[0].length) <= FORM_END_WITHIN) return true;
  }
  return false;
}

export function htmlToText(source: string, finalUrl: string): { text: string; title: string } {
  const lower = asciiLower(source);
  let pathname = "";
  try { pathname = new URL(finalUrl).pathname; } catch { /* use body signals only */ }
  if (hasPasswordField(lower) || hasLoginForm(lower) || /\/(?:login|signin|sign-in)(?:\/|$)/i.test(pathname)) throw new Error(LOGIN_MESSAGE);

  const titleOpen = lower.indexOf("<title");
  const titleStart = titleOpen === -1 ? -1 : lower.indexOf(">", titleOpen);
  const titleEnd = titleStart === -1 ? null : endTag(lower, "title", titleStart + 1);
  const title = titleEnd ? decodeEntities(stripTags(source.slice(titleStart + 1, titleEnd.start))).replace(/\s+/g, " ").trim() : "";
  return { text: decodeEntities(stripTags(source)), title };
}
