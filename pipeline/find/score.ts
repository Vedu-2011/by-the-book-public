// Scores a link (or a page) for "is this the school's handbook?". Every point comes with a reason,
// so candidates.jsonl explains itself.

export type CandidateKind = "pdf" | "docx" | "gdoc" | "gdrive" | "html";

export type Scored = { score: number; reasons: string[] };

const STRONG = [
  "handbook",
  "parent handbook",
  "student handbook",
  "family handbook",
  "parent-student",
  "parent student",
  "student-parent",
  "student parent",
  "code of conduct",
  "rights and responsibilities",
  "annual notification",
  "annual notice",
  "manual de padres",
  "manual del estudiante",
  "manual para padres",
  "guidebook",
];
const MEDIUM = ["discipline", "behavior", "behaviour", "conduct", "expectations", "policies", "procedures"];
const NOT_FOR_FAMILIES = [
  "staff handbook",
  "employee",
  "teacher handbook",
  "athletic",
  "coach",
  "volunteer handbook",
  "substitute",
  "faculty",
  "bargaining",
  "board meeting",
  "agenda",
  "minutes",
  "budget",
  "lcap",
  "menu",
  "calendar",
  "sarc",
  "complaint log",
  "complaint register",
  "williams complaint",
  "quarterly report",
  "sign-in",
  "sign in sheet",
  "permission slip",
  "application form",
  "request form",
  "enrollment form",
  "governance",
  "board handbook",
  "facility use",
  "device handbook",
  "athlete",
];
/** Words that make a page worth visiting even when it isn't a handbook itself. */
const NAV_HINTS = ["parent", "families", "family", "student", "resources", "documents", "about", "forms", "info", "padres"];

/** Normalizes link text + URL into one lowercase string with separators turned into spaces. */
export function haystack(url: string, text: string): string {
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    // keep the raw URL
  }
  return `${text} ${decoded}`.toLowerCase().replace(/[_+]/g, " ").replace(/\s+/g, " ");
}

export function kindOf(url: string): CandidateKind | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  const p = u.pathname.toLowerCase();
  if (host === "docs.google.com" && p.startsWith("/document/d/")) return "gdoc";
  if (host === "drive.google.com" && (p.startsWith("/file/d/") || u.searchParams.has("id"))) return "gdrive";
  if (p.endsWith(".pdf")) return "pdf";
  if (p.endsWith(".docx")) return "docx";
  return null;
}

/** School years named in the text, e.g. "2025-26", "2025–2026", "handbook2018-19" or "26_27", as start years. */
export function yearsMentioned(s: string): number[] {
  const out = new Set<number>();
  for (const m of s.matchAll(/(?<!\d)(20\d{2})\s*[-–—/_ ]\s*(20)?(\d{2})(?!\d)/g)) {
    const start = Number(m[1]);
    if (Number(`20${m[3]}`) === start + 1) out.add(start);
  }
  // Two-digit pairs like "26_27" or "25-26", only for plausible recent years.
  for (const m of s.matchAll(/(?<![\d-])(\d{2})\s*[-–_.]\s*(\d{2})(?![\d-])/g)) {
    const a = Number(m[1]);
    if (a >= 18 && a <= 35 && Number(m[2]) === a + 1) out.add(2000 + a);
  }
  return [...out];
}

/** One spelling per document: Google Drive/Docs links by file id, other links unchanged. */
export function canonicalUrl(url: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  const host = u.hostname.toLowerCase();
  const fileId = u.pathname.match(/\/(?:file|document)\/d\/([\w-]{10,})/)?.[1] ?? u.searchParams.get("id");
  if (host === "drive.google.com" && fileId) return `https://drive.google.com/file/d/${fileId}/view`;
  if (host === "docs.google.com" && u.pathname.startsWith("/document/d/") && fileId) {
    return `https://docs.google.com/document/d/${fileId}/edit`;
  }
  return url;
}

export function scoreLink(url: string, text: string, currentStartYear: number): Scored {
  const h = haystack(url, text);
  const reasons: string[] = [];
  let score = 0;
  const strong = STRONG.filter((w) => h.includes(w));
  if (strong.length > 0) {
    score += 5;
    reasons.push(`handbook words: ${strong.slice(0, 3).join(", ")}`);
    if (/(parent|student|family|famil|padres|estudiante)/.test(h)) {
      score += 2;
      reasons.push("for parents/students");
    }
  }
  const medium = MEDIUM.filter((w) => h.includes(w));
  if (medium.length > 0) {
    score += 2;
    reasons.push(`rule words: ${medium.slice(0, 3).join(", ")}`);
  }
  const bad = NOT_FOR_FAMILIES.filter((w) => h.includes(w));
  if (bad.length > 0) {
    score -= 5;
    reasons.push(`probably not the family handbook: ${bad.slice(0, 2).join(", ")}`);
  }
  const years = yearsMentioned(h);
  if (years.length > 0) {
    const newest = Math.max(...years);
    if (newest >= currentStartYear) {
      score += 2;
      reasons.push(`current year ${newest}-${String(newest + 1).slice(2)}`);
    } else if (newest === currentStartYear - 1) {
      score += 1;
      reasons.push(`last year ${newest}-${String(newest + 1).slice(2)}`);
    } else {
      score -= 2;
      reasons.push(`old year ${newest}-${String(newest + 1).slice(2)}`);
    }
  }
  const kind = kindOf(url);
  if (kind && kind !== "html") {
    score += 1;
    reasons.push(`document (${kind})`);
  }
  return { score, reasons };
}

/** Should the crawler open this same-site page? Handbook-looking first, then parent/student pages. */
export function followPriority(url: string, text: string): number {
  const h = haystack(url, text);
  if (STRONG.some((w) => h.includes(w))) return 3;
  if (MEDIUM.some((w) => h.includes(w))) return 2;
  if (NAV_HINTS.some((w) => h.includes(w))) return 1;
  return 0;
}

/** First year of the current school year: Jul 2026 – Jun 2027 → 2026. */
export function currentSchoolStartYear(now: Date): number {
  return now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}

/** Minimum score to keep a link as a candidate. */
export const CANDIDATE_MIN_SCORE = 5;
