// A handbook's title as people should read it. About a third of the saved titles are really file names
// ("Microsoft Word - ParentBook_cover_2018-19_final.docx", "parent-handbook_2023-24_with-forms-english.pdf") or page
// names ("Campbell Union School District", "PowerPoint Presentation"). Those get a plain title built from the school
// year and the kind of document ("2018-19 Parent Handbook"), and the real file name moves to a small "File:" line.
// Display only: the saved data and the link to the school's own file never change.
import { documentClaim } from "@/lib/ui/document-kind";
import { getLang, translator, type Lang } from "@/lib/ui/i18n";

const APP_PREFIX = /^Microsoft (Word|PowerPoint|Excel) - /i;
const APP_SUFFIX = /\s+-\s+Google (Docs|Drive|Slides)$/i;
const EXTENSION = /(\.(pdf|docx?|pptx?|html?|txt|rtf))+$/i;
// Words that say what a document is; a title without one that looks like a name is a page or organisation name.
const DOC_WORD =
  /handbook|hand book|manual|conduct|guide|polic|discipline|notic|notification|rights|code|expectation|behavior|agreement|plan|catalog|procedure|rules/i;
const ORG_END = /(school district|unified|elementary|schools?|academy|charter|district)\s*$/i;
const PLACEHOLDER =
  /^(powerpoint presentation|scanned image|in english|in spanish|untitled|document\d*|cover)$|opens in a new tab/i;

export interface TitleSource {
  /** The saved file's id: a file known not to be a handbook is never given a handbook's name. */
  id?: string;
  title: string;
  url?: string;
  schoolYear?: string | null;
  /** The document's language ("en", "es"). */
  lang?: string;
}

export interface HandbookTitle {
  /** What to show as the handbook's name. */
  title: string;
  /** The real file name, shown small ("File: …") when the title had to be rebuilt; null otherwise. */
  file: string | null;
}

type Kind = "document" | "annualNotice" | "conduct" | "family" | "parentStudent" | "parent" | "student" | "handbook";

function kindOf(text: string): Kind {
  const s = text.toLowerCase().replace(/[_\-./]+/g, " ");
  if (/annual ?notic|notification|\bantp\b|\bpan\b|parents? ?rights/.test(s)) return "annualNotice";
  if (/conduct|discipline/.test(s)) return "conduct";
  if (/family/.test(s)) return "family";
  if (/parent/.test(s) && /student/.test(s)) return "parentStudent";
  if (/parent/.test(s)) return "parent";
  if (/student/.test(s)) return "student";
  return "handbook";
}

/** "2026-27" from "2026-2027", "2026_27", "26-27", "Handbook-21-22"; null when there's no clear school year. */
export function yearIn(text: string): string | null {
  const long = /(20\d\d)\s*[-_/–]\s*(?:20)?(\d\d)(?!\d)/.exec(text);
  if (long && Number(long[2]) === (Number(long[1]) + 1) % 100) return `${long[1]}-${long[2]}`;
  const short = /(?<!\d)(\d\d)\s*[-_/]\s*(\d\d)(?!\d)/.exec(text);
  if (short && Number(short[2]) === Number(short[1]) + 1 && Number(short[1]) >= 10) return `20${short[1]}-${short[2]}`;
  return null;
}

function fileNameOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).at(-1) ?? "";
    const name = decodeURIComponent(last);
    return EXTENSION.test(name) ? name : null;
  } catch {
    return null;
  }
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function tidy(text: string): string {
  return text.replace(/_+/g, " ").replace(/\s+/g, " ").trim();
}

/** True when the raw title reads like a real document name, not a file or page name. */
function readable(stripped: string): boolean {
  const name = stripped.replace(EXTENSION, "").trim();
  if (!name.includes(" ") || PLACEHOLDER.test(tidy(name))) return false;
  if (!DOC_WORD.test(name) && (ORG_END.test(name) || name === name.toUpperCase())) return false;
  return true;
}

export function handbookTitle(doc: TitleSource | null | undefined, lang: Lang = getLang()): HandbookTitle {
  const { t } = translator(lang);
  const raw = (doc?.title ?? "").trim();
  if (!doc || (!raw && !doc.url)) return { title: t("note.untitled"), file: null };
  const stripped = raw.replace(APP_PREFIX, "").replace(APP_SUFFIX, "").trim();
  const looksLikeFile = APP_PREFIX.test(raw) || EXTENSION.test(stripped);
  const file = fileNameOf(doc.url) ?? (looksLikeFile && stripped ? stripped : null);

  if (stripped && readable(stripped)) {
    return { title: tidy(stripped.replace(EXTENSION, "")), file: looksLikeFile ? file : null };
  }
  const isHandbook = !doc.id || documentClaim(doc.id) === "handbook";
  const kind = t(`docTitle.kind.${isHandbook ? kindOf(`${raw} ${safeDecode(doc.url ?? "")}`) : "document"}`);
  const year = doc.schoolYear ?? yearIn(raw) ?? yearIn(doc.url ?? "");
  const named = year ? t("docTitle.withYear", { year, kind }) : kind;
  return { title: doc.lang === "es" ? t("docTitle.spanish", { title: named }) : named, file };
}

/** Just the title (for one-line uses: the handbook sheet header, the copyable note, share images). */
export function displayTitle(doc: TitleSource | null | undefined, lang: Lang = getLang()): string {
  return handbookTitle(doc, lang).title;
}

/** Whose handbook a result comes from: "From the school's own handbook." / "From the <district> handbook this school uses." */
export function whoseHandbook(doc: { scope: "school" | "district" }, district: string, lang: Lang = getLang()): string {
  const { t } = translator(lang);
  return doc.scope === "district" ? t("school.districtHandbook", { district }) : t("school.ownHandbook");
}
