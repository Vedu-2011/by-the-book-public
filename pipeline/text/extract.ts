// Stage 4: file → text, page by page.
// PDF: one entry per real page (unpdf / pdf.js). HTML and .docx have no pages, so their text is split into
// numbered parts of about PART_CHARS characters at paragraph breaks; for them "page" means "part".
import mammoth from "mammoth";
import { extractText, getDocumentProxy, getMeta } from "unpdf";
import { decodeEntities, extractTitle, withoutNoise } from "../find/html";

export type PageText = { page: number; text: string };
export type Extracted = {
  pages: PageText[];
  title: string;
  textStatus: "ok" | "scanned" | "failed";
  detail: string | null;
};

export const PART_CHARS = 3000;
const MAX_PDF_PAGES = 500;
/** A page with fewer letters than this is treated as having no text layer. */
const MIN_CHARS_PER_PAGE = 80;

function tidy(s: string): string {
  return s
    .replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** "scanned" when most pages have almost no letters (an image-only PDF). */
export function textStatusOf(pages: PageText[]): "ok" | "scanned" {
  if (pages.length === 0) return "scanned";
  const letters = (s: string) => (s.match(/\p{L}/gu) ?? []).length;
  const thin = pages.filter((p) => letters(p.text) < MIN_CHARS_PER_PAGE).length;
  return thin / pages.length > 0.6 ? "scanned" : "ok";
}

/** Splits long text into parts at paragraph breaks (or hard cuts if one paragraph is huge). */
export function splitParts(text: string, size = PART_CHARS): PageText[] {
  const paras = tidy(text).split(/\n\n+/);
  const parts: string[] = [];
  let cur = "";
  const push = () => {
    if (cur.trim()) parts.push(cur.trim());
    cur = "";
  };
  for (const para of paras) {
    if (cur && cur.length + para.length + 2 > size) push();
    if (para.length > size) {
      for (let i = 0; i < para.length; i += size) {
        cur = para.slice(i, i + size);
        push();
      }
      continue;
    }
    cur = cur ? `${cur}\n\n${para}` : para;
  }
  push();
  return parts.map((t, i) => ({ page: i + 1, text: t }));
}

export async function extractPdf(data: Buffer): Promise<Extracted> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(data), { verbosity: 0 });
    if (pdf.numPages > MAX_PDF_PAGES) {
      return { pages: [], title: "", textStatus: "failed", detail: `${pdf.numPages} pages (limit ${MAX_PDF_PAGES})` };
    }
    let title = "";
    try {
      const meta = await getMeta(pdf);
      const t = (meta.info as { Title?: unknown }).Title;
      title = typeof t === "string" ? t.trim() : "";
    } catch {
      // no metadata is fine
    }
    const { text } = await extractText(pdf, { mergePages: false });
    const pages = (text as string[]).map((t, i) => ({ page: i + 1, text: tidy(t) }));
    return { pages, title, textStatus: textStatusOf(pages), detail: null };
  } catch (err: unknown) {
    return { pages: [], title: "", textStatus: "failed", detail: err instanceof Error ? err.message : String(err) };
  }
}

export async function extractDocx(data: Buffer): Promise<Extracted> {
  try {
    const { value } = await mammoth.extractRawText({ buffer: data });
    const pages = splitParts(value);
    return { pages, title: "", textStatus: pages.length ? "ok" : "failed", detail: pages.length ? null : "empty" };
  } catch (err: unknown) {
    return { pages: [], title: "", textStatus: "failed", detail: err instanceof Error ? err.message : String(err) };
  }
}

const BLOCK_TAGS = /<\/?(p|div|section|article|li|ul|ol|h[1-6]|tr|table|br|hr|blockquote|dd|dt|main)\b[^>]*>/gi;

/** Main text of a web page: drops scripts, menus, headers and footers; keeps paragraphs. */
export function htmlMainText(html: string): string {
  let h = withoutNoise(html).replace(/<(nav|header|footer|aside|form)\b[\s\S]*?<\/\1>/gi, " ");
  const main = h.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? h.match(/<article\b[\s\S]*?<\/article>/i)?.[0];
  if (main) h = main;
  else h = h.match(/<body\b[\s\S]*<\/body>/i)?.[0] ?? h;
  const text = h
    .replace(/<\/(p|h[1-6]|li|tr|blockquote|section|article|div)>/gi, "\n\n")
    .replace(BLOCK_TAGS, "\n")
    .replace(/<[^>]*>/g, " ");
  return tidy(decodeEntities(text));
}

/** A web page or Word file with less text than this is a link list or a script-built page, not a handbook. */
export const MIN_DOC_CHARS = 300;

export function extractHtml(data: Buffer): Extracted {
  const html = data.toString("utf8");
  const pages = splitParts(htmlMainText(html));
  const chars = pages.reduce((n, p) => n + p.text.length, 0);
  const thin = chars < MIN_DOC_CHARS;
  return {
    pages,
    title: extractTitle(html),
    textStatus: thin ? "failed" : "ok",
    detail: thin ? `almost no text (${chars} characters): a link list or a page built by script` : null,
  };
}

/** Rough language guess for the Doc record: "es" when Spanish function words clearly outnumber English ones. */
export function guessLang(pages: PageText[]): string {
  const sample = pages.slice(0, 5).map((p) => p.text).join(" ").toLowerCase();
  const count = (words: string[]) => words.reduce((n, w) => n + (sample.match(new RegExp(`\\b${w}\\b`, "g"))?.length ?? 0), 0);
  const es = count(["el", "los", "las", "del", "para", "estudiantes", "padres", "escuela", "que", "por"]);
  const en = count(["the", "and", "of", "to", "students", "parents", "school", "will", "for", "with"]);
  return es > en * 1.5 && es > 20 ? "es" : "en";
}
