import type { Doc, Passage } from "@/lib/schema";

// Terms that identify a school-family handbook or student discipline policy.
// Check only the opening pages so unrelated files from a school website are cheap to reject.
const HANDBOOK_TERMS = /\b(?:handbooks?|discipline|student conduct|code of conduct|parent[- ]student|student[- ]parent|student[- ]family|family[- ]student|school rules|manual(?:\s+del?\s+(?:estudiante|alumno|padre|familia))?|reglamento|disciplina|c[oó]digo de conducta|normas escolares)\b/i;

// A handbook written for employees, not for students and families (it tells staff what to do; it is not school rules).
const STAFF_TITLE = /\b(?:staff|employee|faculty|teachers?|certificated|classified|personnel)\b/i;
const FAMILY_TITLE = /\b(?:students?|parents?|famil(?:y|ies)|estudiantes?|padres|familias?)\b/i;
const OFF_TOPIC_TITLE = /\b(?:volunteer|chromebooks?|ipads?|transportation|athlet\w*|preschool|pre-?k|yearbook|advisory committee|violence prevention|staff handbook|employee handbook|administrative handbook|administrative procedure|field trips?|computer take.?home|injury and illness prevention|covid(?:-19)?|distance learning|digital learning|e-?learning|one.?to.?one learning|student services|safety partnership|sacc|after.?school care|development academy program|orientation packet|parent orientation handbook)\b/i;
const DEVICE_TITLE = /\b(?:technology resource|student technology|technology handbook|technology lending)\b/i;

// Casino advertising that spammers plant on hacked school websites. It calls itself a "complete handbook", so the terms
// above let it in. A real handbook can ban gambling or announce a casino night: over all 2,155 counted texts (Dec 25,
// 2026) no school document passed 1.4 of these words per 1,000 or 5 different ones; the spam pages had 35+ and 17+.
const GAMBLING_WORDS = /\b(?:casinos?|pokies?|slots?|slot machines?|roulette|blackjack|baccarat|poker|jackpots?|sportsbooks?|bookmakers?|betting|bets?|wager(?:s|ing)?|gambl(?:e|ing|ers?)|free spins?|spins?|live dealers?|paylines?|punters?|welcome bonus(?:es)?|deposit bonus(?:es)?|igaming)\b/gi;
const GAMBLING_SPAM_PER_1000_WORDS = 10;
const GAMBLING_SPAM_DIFFERENT_WORDS = 8;

/** True when a page is mostly gambling talk: many of the words above for its length, and many different ones. */
export function isGamblingSpam(title: string, passages: readonly Pick<Passage, "text">[]): boolean {
  const text = [title, ...passages.map((passage) => passage.text)].join("\n");
  const hits = (text.match(GAMBLING_WORDS) ?? []).map((word) => word.toLowerCase());
  if (new Set(hits).size < GAMBLING_SPAM_DIFFERENT_WORDS) return false;
  const words = text.split(/\s+/).filter(Boolean).length;
  return (hits.length / words) * 1000 >= GAMBLING_SPAM_PER_1000_WORDS;
}

export function isStaffHandbook(title: string): boolean {
  return STAFF_TITLE.test(title) && !FAMILY_TITLE.test(title);
}

export function isLikelyHandbook(doc: Pick<Doc, "pages" | "title">, passages: Passage[]): boolean {
  if (doc.pages < 3) return false;
  if (OFF_TOPIC_TITLE.test(doc.title) && !/code of conduct/i.test(doc.title)) return false;
  if (DEVICE_TITLE.test(doc.title)) return false;
  if (isStaffHandbook(doc.title)) return false;
  if (isGamblingSpam(doc.title, passages)) return false;
  return HANDBOOK_TERMS.test(doc.title) || passages
    .filter((passage) => passage.page <= 5)
    .some((passage) => HANDBOOK_TERMS.test(passage.text));
}

/** A stable family key for counting an edition once across years and language copies. */
export function handbookFamilyKey(title: string, url: string, owner: string): string {
  const material = `${title} ${url}`.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  let filename = url;
  try { filename = new URL(url).pathname.split("/").at(-1) ?? url; } catch { /* keep a non-URL filename */ }
  const normalizeFamily = (source: string) => source
    .toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/parentstudent/g, "parent student").replace(/studentparent/g, "student parent")
    .replace(/studentfamily/g, "student family").replace(/familystudent/g, "family student")
    .replace(/parenthandbook/g, "parent handbook").replace(/studenthandbook/g, "student handbook")
    .replace(/familyhandbook/g, "family handbook").replace(/handbook(?:english|spanish|vietnamese|chinese|french|korean)/g, "handbook")
    .replace(/20\d{2}(?:[-–/]\d{2,4})?|\b(?:fy)?\d{2}[-–/]\d{2,4}\b/gi, " ")
    .replace(/\b(?:english|spanish|espanol|chinese|mandarin|cantonese|simplified|traditional|vietnamese|korean|arabic|portuguese|french|tagalog|filipino|punjabi|russian|japanese|farsi|persian|somali|urdu|armenian|hmong|khmer|german|italian|hebrew|greek|thai|polish|romanian|ukrainian|czech|slovak|danish|dutch|swedish|norwegian|finnish|icelandic|serbian|croatian|bosnian|albanian|kurdish|pashto|dari|bengali|gujarati|hindi|kannada|telugu|tamil|marathi|nepali|sinhala|lao|burmese|myanmar|indonesian|malay|swahili|yoruba|igbo|amharic|tigrinya|oromo|hausa|creole|haitian|asl|bilingual|multilingual|translated|translation|edition|eng|spa|vie|kor|zh|vi|ko|ar|pt|fr|tl|pa|ru|ja|fa|so|ur|hy|km|en|es|final|draft|v\d+)\b/g, " ")
    .replace(/\b(?:school|district|handbooks?|parent|parents|student|students|family|families|for|the|and|of|a|cover)\b/g, " ")
    .replace(/\b(?:pdf|docx?|google|docs?)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ")
    .split(" ").filter((token) => token.length > 1).join(" ");
  const family = normalizeFamily(`${title} ${filename}`);
  // Keep titles such as “Elementary Student Handbook” and “Middle School Family
  // Handbook” separate within a district that links both documents to all its schools.
  const general = /handbook/i.test(material)
    && /(?:parent.?student|student.?parent|student.?family|family.?student|parent.?handbook|student.?handbook|family.?handbook)/i.test(material)
    && !/\b(?:conduct|discipline|athlet|transport|technology|chromebook|ipad|preschool|pre-?k|safety|volunteer|staff|employee|annual notice|annual notification|injury|illness)\b/i.test(material);
  return `${owner}|${general ? `general-handbook${family ? `:${family}` : ""}` : family || title.toLowerCase().trim()}`;
}

/** First year of the school year; unknown years sort before dated editions. */
export function handbookYearRank(schoolYear: string | null, title: string, url: string): number {
  const yearPattern = /\b(20\d{2})(?:[-–/]\d{2,4})?\b/;
  const structured = schoolYear?.match(yearPattern);
  if (structured) return Number(structured[1]);
  const documented = title.match(yearPattern) ?? url.match(yearPattern);
  return documented ? Number(documented[1]) : 0;
}

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};
const yearStart = (schoolYear: string | null) => (schoolYear ? Number(schoolYear.slice(0, 4)) : null);

/**
 * Is there a newer handbook from the same district (and, for a school's own file, the same school) on the same website
 * that we could not read in full? (Berkeley: the 2025-26 PDF was read; the 2026-27 handbook is a flip-book we could read
 * only 1–2 pages of.) "Could not read" = its text failed, or it gave under 3 pages, and it was not read as a handbook.
 * A newer file counts when its title or link says "handbook" (not a staff one).
 */
export function hasNewerUnreadHandbook(
  doc: Pick<Doc, "id" | "url" | "schoolYear" | "districtCds" | "scope" | "cds">,
  allDocs: readonly Pick<Doc, "id" | "url" | "title" | "schoolYear" | "districtCds" | "scope" | "cds" | "pages" | "textStatus">[],
  readIds: ReadonlySet<string>,
): boolean {
  const year = yearStart(doc.schoolYear);
  const site = host(doc.url);
  if (year === null || site === null) return false;
  return allDocs.some((other) => {
    const otherYear = yearStart(other.schoolYear);
    const sameOwner = other.scope === doc.scope && other.districtCds === doc.districtCds && (doc.scope === "district" || other.cds === doc.cds);
    const unreadable = !readIds.has(other.id) && (other.textStatus !== "ok" || other.pages < 3);
    return other.id !== doc.id && otherYear !== null && otherYear > year && sameOwner && unreadable && host(other.url) === site
      && /handbook/i.test(`${other.title} ${other.url}`) && !isStaffHandbook(other.title);
  });
}
