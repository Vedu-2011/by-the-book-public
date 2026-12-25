// Limits on the text a check works with. The text comes from a stranger's file, so its size is never taken for granted.

/** Text of one page, and of the whole handbook. The longest real handbook is far below both (see tests/engine). */
export const MAX_PAGE_CHARS = 1_000_000;
export const MAX_TEXT_CHARS = 1_000_000;
/** A longer line is cut into several. */
export const MAX_LINE_CHARS = 4_000;

/** One space between words, at most one empty line between lines, no endless lines. */
export function tidyText(value: string, maxChars = MAX_PAGE_CHARS): string {
  const text = value
    .slice(0, maxChars * 2)
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .slice(0, maxChars)
    .trim();
  return text.split("\n").map(cutLine).join("\n");
}

function cutLine(line: string): string {
  if (line.length <= MAX_LINE_CHARS) return line;
  const parts: string[] = [];
  let at = 0;
  while (line.length - at > MAX_LINE_CHARS) {
    const space = line.lastIndexOf(" ", at + MAX_LINE_CHARS);
    const end = space > at ? space : at + MAX_LINE_CHARS;
    parts.push(line.slice(at, end));
    at = end;
  }
  parts.push(line.slice(at));
  return parts.map((part) => part.trim()).filter(Boolean).join("\n");
}
