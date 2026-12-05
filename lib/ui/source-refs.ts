// What docs/SOURCES.md actually cites: Markdown link destinations (inline "[label](dest)", "[label](<dest>)", and
// reference definitions "[id]: dest") plus the plain text left once every link label is taken out. A label never
// counts as a citation, only where its link points. Pure; no file reads.
import path from "node:path";

export interface SourceRefs {
  /** Link destinations, as written. */
  targets: string[];
  /** The text with every link (label and destination) removed. */
  text: string;
}

// A reference definition as one unit: "[id]:", the destination (on the same line or the next), and an optional title
// (on the same line or the next; it may wrap and hold escaped quotes). The whole definition is removed from the text; only a used one cites.
const DEFINITION =
  /^[ \t]{0,3}\[([^\]]+)\]:[ \t]*\n?[ \t]*(?:<([^>\n]*)>|(\S+))(?:[ \t]*\n?[ \t]*(?:"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|\((?:[^)\\]|\\[\s\S])*\)))?[ \t]*$/gm;

const label = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

/** Index of the "]" that closes the "[" at `open` (nested brackets balanced, "\" escapes skipped), or -1. */
function closeBracket(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") i++;
    else if (c === "[") depth++;
    else if (c === "]" && --depth === 0) return i;
    else if (c === "\n" && /^\n[ \t]*\n/.test(text.slice(i))) return -1;
  }
  return -1;
}

/** "(dest "title")" starting at the "(": the destination and the index after ")", or null if it isn't one. */
function readDestination(text: string, paren: number): { dest: string; end: number } | null {
  let i = paren + 1;
  const skipSpace = () => {
    while (i < text.length && /[ \t\n]/.test(text[i])) i++;
  };
  skipSpace();
  let dest: string;
  if (text[i] === "<") {
    const close = text.indexOf(">", i);
    if (close < 0 || /[\n<]/.test(text.slice(i + 1, close))) return null;
    dest = text.slice(i + 1, close);
    i = close + 1;
  } else {
    const begin = i;
    let depth = 0;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === "\\") i++;
      else if (c === "(") depth++;
      else if (c === ")") {
        if (depth === 0) break;
        depth--;
      } else if (/\s/.test(c)) break;
    }
    if (depth !== 0) return null;
    dest = text.slice(begin, i);
  }
  skipSpace();
  const quote = text[i];
  if (quote === '"' || quote === "'" || quote === "(") {
    // The title runs to its unescaped closing delimiter ("\"" inside it is part of it).
    const closer = quote === "(" ? ")" : quote;
    let close = i + 1;
    while (close < text.length && text[close] !== closer) close += text[close] === "\\" ? 2 : 1;
    if (close >= text.length) return null;
    i = close + 1;
    skipSpace();
  }
  return text[i] === ")" ? { dest: dest.trim(), end: i + 1 } : null;
}

/**
 * Takes every link out of the text and records where each one points: inline "[label](dest)" (labels may hold nested
 * brackets; destinations keep balanced parentheses; an optional title in quotes or parentheses) and reference links
 * "[label][id]", "[label][]" and "[label]" that use a definition. A label is never a citation. Something that starts
 * like an inline link but isn't a complete one is dropped up to the end of its line: when in doubt, it doesn't cite.
 */
function takeLinks(
  text: string,
  definitions: Map<string, string>,
  targets: string[],
  keepLabels = false,
): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf("[", i);
    if (open < 0) break;
    const close = closeBracket(text, open);
    if (close < 0) {
      out += text.slice(i, open + 1);
      i = open + 1;
      continue;
    }
    // An image "![alt](src)": its alt text isn't readable prose and its source isn't a citation.
    const image = open > 0 && text[open - 1] === "!";
    out += text.slice(i, image ? open - 1 : open);
    if (text[close + 1] === "(") {
      const link = readDestination(text, close + 1);
      if (link) {
        if (!image) targets.push(link.dest);
        out += keepLabels && !image ? text.slice(open + 1, close) : " \u0000 ";
        i = link.end;
      } else {
        // Not a complete link: drop the rest of its paragraph (a title may wrap), so nothing in it cites.
        const para = /\n[ \t]*\n/.exec(text.slice(close));
        out += " ";
        i = para ? close + para.index : text.length;
      }
      continue;
    }
    let end = close + 1;
    let id = text.slice(open + 1, close);
    if (text[close + 1] === "[") {
      const second = closeBracket(text, close + 1);
      if (second > 0) {
        const named = text.slice(close + 2, second);
        if (named.trim() !== "") id = named;
        end = second + 1;
      }
    }
    const used = definitions.get(label(id));
    if (used === undefined) {
      // No definition: Markdown shows the brackets as plain text. Readers see it, so keep it for the quote check;
      // it still never cites. Only this first group is consumed; a second group is read on its own.
      // (An image-looking one is dropped: it may be an image whose definition lives elsewhere.)
      out += keepLabels && !image ? text.slice(open, close + 1) : " \u0000 ";
      i = close + 1;
      continue;
    }
    // A reference image ("![alt][id]") neither cites nor shows its alt text as prose.
    if (!image) targets.push(used);
    // A label is never a citation (readers still see its words).
    out += keepLabels && !image ? text.slice(open + 1, close) : " \u0000 ";
    i = end;
  }
  return out + text.slice(i);
}

/** A fence line at any indent, or right after list markers ("- ```"), so fences nested in lists count too: its run of ` or ~ and the rest of the line. */
const FENCE = /^[ \t]*(?:(?:[-*+]|\d+[.)])[ \t]+)*(`{3,}|~{3,})(.*)$/;
/** A blockquote line, also inside a list item ("- > …"). Quoted text is someone else's words or an example, never a citation, so it is dropped. */
const QUOTED = /^[ \t]*(?:(?:[-*+]|\d+[.)])[ \t]+)*>/;
/**
 * Indented 4+ spaces (or a tab). Markdown makes that code after a blank line or a heading, and a paragraph's continuation
 * otherwise; telling them apart needs the block around it, so every such line is dropped: when in doubt, it doesn't cite.
 */
const INDENTED = /^(?: {4}| {0,3}\t)/;
/** A closing fence: only the fence run on its line (never after a list marker, which makes it code). */
const CLOSING_FENCE = /^[ \t]*(`{3,}|~{3,})[ \t]*$/;
/** Inline code: a run of backticks, the code, the same run again. */
const CODE_SPAN = /(`+)((?:(?!\n[ \t]*\n)[\s\S])*?[^`])\1(?!`)/g;

/**
 * Inline code keeps its words (a path written as `bench/census/mn` still names that folder) but can't open a comment
 * or form a link: the characters that would are blanked out.
 */
const quietCode = (line: string) =>
  line.replace(CODE_SPAN, (_, ticks: string, code: string) => `${ticks}${code.replace(/<|\[|\]|\(|\)|:\/\//g, " ")}${ticks}`);

/** A line opening a raw HTML block: a tag at the start of the line (up to 3 spaces in). */
const HTML_BLOCK = /^ {0,3}<\/?[A-Za-z][A-Za-z0-9-]*(?=[\s/>]|$)/;
/** HTML blocks whose content is code or hidden, never prose: removed whole (an unclosed one hides the rest). */
const HTML_CODE = /<(pre|code|kbd|samp|script|style|textarea|template)\b(?:[^<>"']|"[^"]*"|'[^']*')*>[\s\S]*?(?:<\/\1\s*>|$)/gi;
/**
 * An HTML tag with its attributes, quoted values read whole (a ">" inside one doesn't end the tag). A title or href in
 * markup is never a citation or the quote. Autolinks ("<https://…>") have ":" and aren't tags.
 */
const HTML_TAG = /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s(?:[^<>"']|"[^"]*"|'[^']*')*)?\/?>/g;

/** Raw HTML out: code-like elements with their content, and every tag with its attributes; text between tags stays. */
// Removed code is a break no quote can match across ("would <code>not</code> be helpful" never reads "would be helpful").
/** Other raw HTML blocks that never render as Markdown: CDATA, processing instructions, declarations. */
const HTML_RAW = /<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<\?[\s\S]*?(?:\?>|$)|<![A-Za-z][\s\S]*?(?:>|$)/g;
const withoutHtml = (text: string) =>
  text.replace(HTML_RAW, " \u0000 ").replace(HTML_CODE, " \u0000 ").replace(HTML_TAG, " ");

/** Removes HTML comments from one line, carrying an open comment to the next. Returns the kept text. */
function stripComments(line: string, state: { inComment: boolean }): string {
  let rest = line;
  let kept = "";
  if (state.inComment) {
    const end = rest.indexOf("-->");
    if (end < 0) return "";
    state.inComment = false;
    rest = rest.slice(end + 3);
    kept = " ";
  }
  for (;;) {
    const start = rest.indexOf("<!--");
    if (start < 0) return kept + rest;
    kept += `${rest.slice(0, start)} `;
    const end = rest.indexOf("-->", start + 4);
    if (end < 0) {
      state.inComment = true;
      return kept;
    }
    rest = rest.slice(end + 3);
  }
}

/**
 * The doc as readers see it, without examples, read top to bottom in one pass: fenced code blocks, indented code
 * blocks, blockquotes and HTML comments removed; inline code can't open a comment or a link. So a "<!--" shown inside
 * code hides nothing, and a fence inside a comment opens nothing. A fence closes only on a line of the same character,
 * at least as long, with nothing else on it; an unclosed fence or comment hides the rest. When in doubt a line is
 * dropped: a citation that is missed only hides a section, never shows an uncited one.
 */
export function proseText(doc: string): string {
  const out: string[] = [];
  let fence: { char: string; size: number; indent: number } | null = null;
  const state = { inComment: false };
  let inQuote = false;
  // Inline code first, over the whole doc: a span may wrap across lines of one paragraph.
  // Windows line endings read the same as Unix ones.
  for (const line of quietCode(doc.replace(/\r\n?/g, "\n")).split("\n")) {
    if (fence) {
      const close = CLOSING_FENCE.exec(line);
      // A closing fence is indented no deeper than its opening one; deeper, it is still code.
      // Stricter than Markdown on purpose: an example that might still be open hides what follows, never shows it.
      const indent = line.length - line.trimStart().length;
      const closes = close && close[1][0] === fence.char && close[1].length >= fence.size;
      // A tab in the indent makes the depth ambiguous (tab stops), so such a line never closes: it stays code.
      if (closes && !/^[ ]*\t/.test(line) && indent <= fence.indent) {
        // Shallower than a fence opened inside a list, the line ends the list and opens a new top-level fence
        // (CommonMark); either way what follows stays code until a real closer.
        fence = indent < fence.indent && close ? { char: close[1][0], size: close[1].length, indent } : null;
      }
      out.push("");
      continue;
    }
    if (!state.inComment) {
      // Dropped lines still open and close comments ("<!--" in a dropped line can hide the next lines).
      if (INDENTED.test(line)) {
        stripComments(line, state);
        out.push("");
        continue;
      }
      const open = FENCE.exec(line);
      if (open && !(open[1][0] === "`" && open[2].includes("`"))) {
        // Its indent is where the fence itself starts, after any list markers.
        fence = { char: open[1][0], size: open[1].length, indent: line.indexOf(open[1]) };
        out.push("");
        continue;
      }
      // A blockquote runs to the next blank line: unprefixed lines right after a ">" line belong to it (lazy
      // continuation), so they are dropped too.
      // A raw HTML block ("<div hidden>" at the start of a line) runs to the next blank line; nothing in it is
      // Markdown, so it is dropped whole, like a blockquote.
      if (QUOTED.test(line) || HTML_BLOCK.test(line) || (inQuote && line.trim() !== "")) {
        inQuote = true;
        stripComments(line, state);
        out.push("");
        continue;
      }
      inQuote = false;
    }
    out.push(stripComments(line, state));
  }
  return withoutHtml(out.join("\n"));
}

/** A line that ends a "## " section: a heading of level 1 or 2, a setext underline, or a thematic break. */
const SECTION_END = /^ {0,3}(?:#{1,2}(?:\s|$)|=+\s*$|-{2,}\s*$|([-*_])(?:[ \t]*\1){2,}[ \t]*$)/;

/**
 * The list item ("- **Name**, …" and its indented lines) that names this person in bold, inside the section under
 * this exact "## heading", as readers see it (link labels kept; no comments, code, link destinations or titles); or null. A quote counts as approved only inside its speaker's own
 * entry in the section that records written permission.
 */
export function personEntry(doc: string, name: string, heading: string): string | null {
  const lines = proseText(doc).split("\n");
  const top = lines.findIndex((line) => /^ {0,3}## /.test(line) && line.trim().replace(/\s+#*$/, "") === `## ${heading}`);
  if (top < 0) return null;
  const next = lines.findIndex((line, i) => i > top && SECTION_END.test(line));
  const section = lines.slice(top + 1, next < 0 ? undefined : next);
  const start = section.findIndex((line) => line.startsWith(`- **${name}**`));
  if (start < 0) return null;
  // The entry is its first line plus the lines indented 2+ under it; it ends at a blank line or any list item
  // (a sibling bullet indented 1–3 spaces is still the next person's entry).
  const end = section.findIndex((line, i) => i > start && (!/^ {2,}\S/.test(line) || /^\s*(?:[-*+]|\d+[.)])\s/.test(line)));
  // What a reader sees of it: link words kept, no inline code, no link destinations or titles.
  // Inline code becomes a break no quote can match across ("would `not` be helpful" never reads "would be helpful").
  const entry = section.slice(start, end < 0 ? undefined : end).join("\n").replace(CODE_SPAN, " \u0000 ");
  return takeLinks(entry, new Map(), [], true);
}

export function sourceRefs(doc: string): SourceRefs {
  const targets: string[] = [];
  // Reference definitions: the first one for a label wins, and it counts only if a link uses it.
  const definitions = new Map<string, string>();
  const prose = proseText(doc);
  // A definition can't interrupt a paragraph: it counts only at the start, after a blank line or a heading, or right
  // after another definition. A definition-looking line inside a paragraph is just text.
  let lastDefinitionEnd = -1;
  const withoutDefinitions = prose.replace(
    DEFINITION,
    (whole: string, id: string, angled: string | undefined, bare: string | undefined, offset: number) => {
      const before = prose.slice(0, offset).replace(/\n$/, "");
      const previous = before.slice(before.lastIndexOf("\n") + 1);
      const atBlockStart =
        offset === 0 ||
        previous.trim() === "" ||
        /^ {0,3}#{1,6}(?:\s|$)/.test(previous) ||
        SECTION_END.test(previous) ||
        lastDefinitionEnd === offset - 1;
      // Out of the text either way: a definition is invisible, and a definition-looking line inside a paragraph is
      // too ambiguous to count. Only one at a block start defines anything.
      if (!atBlockStart) return " ";
      lastDefinitionEnd = offset + whole.length;
      const key = label(id);
      if (!definitions.has(key)) definitions.set(key, (angled ?? bare ?? "").trim());
      return " ";
    },
  );
  // Autolinks "<https://…>" are explicit destinations too, counted exactly as written.
  const text = takeLinks(withoutDefinitions, definitions, targets).replace(
    /<([a-z][a-z0-9+.-]*:[^\s<>]*)>/gi,
    (_, url: string) => {
      targets.push(url);
      return " ";
    },
  );
  return { targets: targets.filter(Boolean), text };
}

/**
 * A bare URL as GitHub links it: sentence punctuation off the end, and a ")" off the end only while the parentheses
 * are unbalanced. "data.zip(draft(2026))" stays whole, so it never stands in for "data.zip".
 */
function bareUrl(raw: string): string {
  let url = raw;
  for (;;) {
    const trimmed = url.replace(/[.,;:!?*_~]+$/, "");
    const opens = (trimmed.match(/\(/g) ?? []).length;
    const closes = (trimmed.match(/\)/g) ?? []).length;
    const next = trimmed.endsWith(")") && closes > opens ? trimmed.slice(0, -1) : trimmed;
    if (next === url) return url;
    url = next;
  }
}

/**
 * Every complete web link cited, so a longer link never stands in for a shorter one. A link destination counts exactly
 * as written (the browser follows it with any trailing period); only a bare URL in prose loses its sentence punctuation.
 */
export function citedUrls(doc: string): Set<string> {
  const { targets, text } = sourceRefs(doc);
  // A bare URL keeps balanced parentheses ("districts.zip(draft)" is its own link); only sentence punctuation goes.
  const bare = (text.match(/https?:\/\/[^\s<>[\]"'`]+/g) ?? []).map(bareUrl);
  return new Set([...targets.filter((t) => /^https?:\/\//i.test(t)), ...bare]);
}

/**
 * Whether the doc (in docs/) cites a repo folder or a file in it: a relative link by where it resolves, plain text only
 * as the whole path ("bench/census/mn-archive", "archive/bench/census/mn", "bench/census/mn.old" don't count).
 */
export function citesFolder(doc: string, folder: string): boolean {
  const { targets, text } = sourceRefs(doc);
  const inFolder = (p: string) => p === folder || p.startsWith(`${folder}/`);
  const linked = targets
    .filter((t) => !/^[a-z][a-z0-9+.-]*:/i.test(t) && !t.startsWith("#"))
    .flatMap((t) => {
      // A destination that can't be decoded (say a bare "%") is not a citation of anything; skip it, never throw.
      try {
        return [path.posix.normalize(path.posix.join("docs", decodeURI(t.split(/[?#]/)[0]))).replace(/\/$/, "")];
      } catch {
        return [];
      }
    });
  // Plain text: every whole relative path written, resolved ("bench/census/mn/../ok/x" names ok, not mn), with
  // sentence punctuation dropped from its end.
  // Web addresses go first: a path inside one ("…?path=bench/census/mn") is part of that address, not a repo path.
  const local = text.replace(/[a-z][a-z0-9+.-]*:\/\/[^\s<>]*/gi, " ");
  const written = local.match(/(?<![\w/.-])[\w.-]+(?:\/[^\s<>()[\]"'`]*)+/g) ?? [];
  const plain = written.map((p) => path.posix.normalize(p.replace(/[.,;:]+$/, "")).replace(/\/$/, ""));
  return linked.some(inFolder) || plain.some(inFolder);
}
