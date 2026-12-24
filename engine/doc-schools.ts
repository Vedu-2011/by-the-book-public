// Which schools a school-level handbook belongs to. Several charters can share one website (a network), so the crawler
// links every file on it to all of them. There, a file goes only to the charters its title or file name names. Anywhere,
// a "High School" file never goes to a school without high-school grades.
import type { Doc, School } from "@/lib/schema";

const GENERIC = new Set([
  "academy", "charter", "school", "schools", "elementary", "middle", "high", "junior", "senior", "intermediate", "primary",
  "learning", "center", "community", "public", "unified", "district", "county", "office", "education", "the", "and",
  "for", "of", "at", "early", "college", "preparatory", "prep", "international", "magnet", "program", "independent",
  "study", "virtual", "online", "steam", "stem", "arts", "science", "technology", "leadership", "global", "language",
  "immersion", "dual", "home", "options", "alternative", "continuation", "opportunity", "sciences", "math",
  "family", "families", "student", "students", "parent", "parents", "handbook", "children", "kids", "youth",
]);
const MIN_TOKEN = 4;

const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "");
const words = (value: string) => value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

function docText(doc: Pick<Doc, "title" | "url">): string {
  let path = doc.url;
  try {
    path = decodeURIComponent(new URL(doc.url).pathname);
  } catch {
    // keep the raw URL
  }
  return squash(`${doc.title} ${path}`);
}

const gradeNumber = (grade: string) =>
  /^(PK|EC)$/i.test(grade.trim()) ? -1 : /^(TK|K|P)$/i.test(grade.trim()) ? 0 : /^adult$/i.test(grade.trim()) ? 13 : Number(grade);
const servesHighSchool = (school: School) => gradeNumber(school.gradeHigh) >= 9;

/**
 * Name words that tell this school apart from the others sharing the file: 4+ letters, not generic, not shared by
 * all the others, and not part of any district name ("Chula Vista Hills" must not match a "Chula Vista ESD" file).
 */
function distinctiveTokens(school: School, others: School[]): string[] {
  const shared = (token: string) => others.length > 0 && others.every((other) => words(other.name).includes(token));
  const districtWords = new Set([school, ...others].flatMap((s) => words(s.district)));
  return words(school.name).filter((token) => token.length >= MIN_TOKEN && !GENERIC.has(token) && !shared(token) && !districtWords.has(token));
}

// Words left out of a school's initials: "Guajome Park Academy Charter" is "GPA", not "GPAC".
const NOT_IN_INITIALS = new Set(["charter", "school", "schools", "public", "the", "of", "and"]);
/** "Learning Without Limits" → "lwl" (3+ letters; matched only as a whole word of the title). */
const initials = (name: string) => words(name).filter((word) => !NOT_IN_INITIALS.has(word)).map((word) => word[0]).join("");

/** Capitalised words of the title and file name, as written ("GPPA", "THS"). */
function capitalWords(doc: Pick<Doc, "title" | "url">): string[] {
  let file = doc.url;
  try { file = decodeURIComponent(new URL(doc.url).pathname.split("/").pop() ?? ""); } catch { /* keep the raw URL */ }
  return `${doc.title} ${file}`.split(/[^A-Za-z]+/).filter((word) => word.length >= 2 && word === word.toUpperCase());
}

/** "GPPA" / "SYVCS" stand for initials "gpa" / "syv": same first letter, the initials in order, at most 2 extra letters. */
function acronymFits(word: string, acronym: string): boolean {
  const w = word.toLowerCase();
  if (acronym.length < 3 || w.length > acronym.length + 2 || w[0] !== acronym[0]) return false;
  let at = 0;
  for (const letter of w) if (letter === acronym[at]) at++;
  return at === acronym.length;
}

/** A capitalised "THS" / "WHS" in the title or file name: a high school's own handbook. */
const HIGH_SCHOOL_ACRONYM = /^[A-Z]{1,3}HS$/;
function isHighSchoolFile(doc: Pick<Doc, "title" | "url">): boolean {
  const text = docText(doc);
  return (/highschool/.test(text) && !/juniorhighschool/.test(text)) || capitalWords(doc).some((word) => HIGH_SCHOOL_ACRONYM.test(word));
}

/**
 * Schools whose every distinctive name word is in the file's title or file name ("Los Banos Valley … Handbook" →
 * Valley Los Banos Community). When several fit, the ones with the most matched words win (Valley Merced Community's
 * only word, "valley", is also in the Los Banos file). Empty when none fits.
 */
function schoolsNamedInFile(doc: Pick<Doc, "title" | "url">, schools: School[]): School[] {
  const text = docText(doc);
  const scored = schools.map((school) => {
    const tokens = distinctiveTokens(school, schools.filter((other) => other.cds !== school.cds));
    return { school, score: tokens.length > 0 && tokens.every((token) => text.includes(token)) ? tokens.length : 0 };
  });
  const best = Math.max(0, ...scored.map((row) => row.score));
  return best === 0 ? [] : scored.filter((row) => row.score === best).map((row) => row.school);
}

/** Schools in the network that the file's title or file name names. */
function namedSchools(doc: Pick<Doc, "title" | "url">, network: School[]): School[] {
  const text = docText(doc);
  const titleWords = new Set(words(doc.title));
  return network.filter((school) => {
    const others = network.filter((other) => other.cds !== school.cds);
    const acronym = initials(school.name);
    return distinctiveTokens(school, others).some((token) => text.includes(token))
      || (acronym.length >= 3 && (titleWords.has(acronym) || capitalWords(doc).some((word) => acronymFits(word, acronym))));
  });
}

/**
 * The schools a school-level file belongs to. `linked` = schools the crawler linked it to; `network` = every school on
 * the same website (defaults to `linked`). Inside a charter network, a file that names a school goes to that school
 * (even one the crawler did not link); a file that names none stays with the linked schools.
 */
export function schoolsForSchoolDoc(doc: Pick<Doc, "title" | "url">, linked: School[], network: School[] = linked, district: School[] = []): School[] {
  // A file linked to one school that names ANOTHER school of the same district is that school's book (a county office
  // site listing its community schools' handbooks on its charter's page).
  const elsewhere = schoolsNamedInFile(doc, district).filter((school) => !linked.some((own) => own.cds === school.cds));
  if (elsewhere.length > 0 && namedSchools(doc, linked).length === 0) return elsewhere;
  // Name matching only inside a charter network (several charters on one website). District sites link one district
  // handbook to many schools, and their file names often contain words that are also in school names.
  const pool = [...new Map([...linked, ...network].map((school) => [school.cds, school] as const)).values()];
  if (pool.length > 1 && pool.every((school) => school.charter)) {
    const named = namedSchools(doc, pool);
    if (named.length > 0) return named;
  }
  return isHighSchoolFile(doc) ? linked.filter(servesHighSchool) : linked;
}

/**
 * The district schools a district-level file belongs to, from its title and file name: the school it names (a COE
 * site's "Los Banos Valley … Handbook"), else only high schools for a high-school file ("THS Student Handbook"), else all.
 */
export function districtFileSchools(doc: Pick<Doc, "title" | "url">, districtSchools: School[]): School[] {
  const named = districtSchools.length > 1 ? schoolsNamedInFile(doc, districtSchools) : [];
  if (named.length > 0) return named;
  return isHighSchoolFile(doc) ? districtSchools.filter(servesHighSchool) : districtSchools;
}

/**
 * The one school a district-level file's title or file name names ("Marigold_Creek_Handbook_25-26.pdf" on the Sample
 * Valley site → Marigold F. Creek Elementary): that school's own book. Null when it names none or several, and
 * also when the file still reads as a district book: "District" in its title or file name ("2026-2027 Elementary
 * District Handbook"), a school matched only by a district abbreviation ("LSUSD Home School" ← "LSUSD Parent
 * Handbook"), or a high-school file named after a school without high-school grades ("Pinecrest High School" →
 * Pinecrest Elementary).
 * Never for a web page: its title often names the school site hosting it, not who wrote the policy ("Code of Conduct -
 * <School>"). And never when any other district school is named too ("Marigold Creek and Foxglove Handbook").
 */
export function districtFileOwnSchool(doc: Pick<Doc, "title" | "url"> & { kind?: string }, districtSchools: School[]): School | null {
  if (doc.kind === "html") return null;
  // Only the title and the file's own name count, not a folder it sits in (/schools/<School>/files/Handbook.pdf can
  // hold a district book).
  const nameOnly = { title: doc.title, url: `https://file.invalid/${encodeURIComponent(fileName(doc))}` };
  const named = districtSchools.length > 1 ? schoolsNamedInFile(nameOnly, districtSchools) : [];
  if (named.length !== 1) return null;
  const school = named[0];
  if (namedSchools(doc, districtSchools).some((other) => other.cds !== school.cds)) return null;
  if (/district/.test(squash(`${doc.title} ${fileName(doc)}`))) return null;
  const others = districtSchools.filter((other) => other.cds !== school.cds);
  if (distinctiveTokens(school, others).every((token) => /^[a-z]{1,4}sd$/.test(token))) return null;
  if (isHighSchoolFile(doc) && !servesHighSchool(school)) return null;
  return school;
}

function fileName(doc: Pick<Doc, "url">): string {
  try { return decodeURIComponent(new URL(doc.url).pathname.split("/").pop() ?? ""); } catch { return doc.url; }
}

// File-name words that are not names ("…Handbook-2026-27-FINAL-ENG.pdf").
const FILE_WORDS = new Set(["final", "english", "eng", "spanish", "espanol", "update", "updated", "draft", "version", "revised",
  "copy", "approved", "board", "year", "guide", "policy", "policies", "rules", "code", "conduct", "discipline", "annual",
  "notification", "notifications", "notice", "rights", "edit", "document", "uploads", "content", "assets", "files", "images",
  "docs", "pdf", "docx", "manual", "agreement", "information", "info", "packet", "night", "welcome", "back", "calendar"]);

/** Name-like words in a file's title and file name that are not this school's, its district's or its site's. */
function foreignNameWords(doc: Pick<Doc, "title" | "url">, school: School): string[] {
  let file = doc.url;
  try { file = decodeURIComponent(new URL(doc.url).pathname.split("/").pop() ?? ""); } catch { /* keep the raw URL */ }
  const own = new Set([...words(school.name), ...words(school.district), ...words(school.website ?? "")]);
  const months = /^(january|february|march|april|june|july|august|september|october|november|december)$/;
  return [...new Set(words(`${doc.title} ${file}`))].filter((word) => word.length >= MIN_TOKEN && !/\d/.test(word)
    && !GENERIC.has(word) && !FILE_WORDS.has(word) && !own.has(word) && !months.test(word));
}

/**
 * Files on a one-school website that are another school's book (Agape's Carter G. Woodson handbook on W.E.B. DuBois's
 * site): linked only to that school, from that site only; some other file there names the school; this one names it
 * nowhere in its title or file name, and names someone else (2+ name-like words of its own).
 */
export function booksOfOtherSchools(
  docs: Pick<Doc, "id" | "title" | "url">[],
  links: { docId: string; scope: string; cds: string[]; site?: string | null }[],
  schoolsByCds: Map<string, School>,
): Set<string> {
  const bySite = new Map<string, { docIds: Set<string>; cds: Set<string> }>();
  for (const link of links) {
    if (link.scope !== "school" || !link.site) continue;
    const entry = bySite.get(link.site) ?? { docIds: new Set<string>(), cds: new Set<string>() };
    entry.docIds.add(link.docId);
    for (const code of link.cds) entry.cds.add(code);
    bySite.set(link.site, entry);
  }
  const docsById = new Map(docs.map((doc) => [doc.id, doc] as const));
  const linkCount = new Map<string, number>();
  for (const link of links) linkCount.set(link.docId, (linkCount.get(link.docId) ?? 0) + 1);
  const out = new Set<string>();
  for (const { docIds, cds } of bySite.values()) {
    if (cds.size !== 1) continue;
    const school = schoolsByCds.get([...cds][0]);
    if (!school) continue;
    const siteDocs = [...docIds].flatMap((id) => docsById.get(id) ?? []);
    const named = siteDocs.filter((doc) => namedSchools(doc, [school]).length > 0);
    if (named.length === 0) continue;
    for (const doc of siteDocs) {
      if (named.includes(doc) || linkCount.get(doc.id) !== 1) continue;
      if (foreignNameWords(doc, school).length >= 2) out.add(doc.id);
    }
  }
  return out;
}

/** How often a file's text must name a school, and the most it may name each other school, to count as that school's own book. */
export const OWN_BOOK_MIN_MENTIONS = 5;
export const OWN_BOOK_MAX_OTHER_MENTIONS = 1;

/** Words that must follow a school's name for a mention to count ("Herbert Green Middle", "Ron Nunn Elementary"). */
const SCHOOL_WORD = "(?:elementary|middle|high|intermediate|junior|primary|school|academy|charter|es|ms|hs)";

/**
 * "Herbert C. Green Middle" → /herbert(?: c\.?)? green\W+(elementary|middle|school|…)/: the school's distinctive name
 * words (initials allowed between) followed by a school word, so plain words in names ("Date", "Safety") don't count.
 */
function nameRegex(school: School, others: School[]): RegExp | null {
  const tokens = distinctiveTokens(school, others);
  if (tokens.length === 0) return null;
  return new RegExp(`\\b${tokens.join("(?:[\\s.]+[a-z]{1,2}\\.?)*[\\s.]+")}[\\s.'’]+${SCHOOL_WORD}\\b`, "gi");
}

/**
 * A district file that is really one school's own book: its text names that school at least OWN_BOOK_MIN_MENTIONS
 * times and every other district school at most OWN_BOOK_MAX_OTHER_MENTIONS times (e.g. a middle-school handbook a
 * district site links for all its schools). Returns that school, or null when the file reads as district-wide.
 */
export function ownBookSchool(documentText: string, districtSchools: School[]): School | null {
  if (districtSchools.length < 2) return null;
  const regexes = districtSchools.map((school) => nameRegex(school, districtSchools.filter((other) => other.cds !== school.cds)));
  // A school we can't name (its words are all generic or the district's own) could be the real owner: don't guess.
  if (regexes.some((regex) => regex === null)) return null;
  const counts = districtSchools.map((school, i) => ({ school, mentions: (documentText.match(regexes[i]!) ?? []).length }));
  const top = counts.filter((c) => c.mentions >= OWN_BOOK_MIN_MENTIONS);
  if (top.length !== 1) return null;
  return counts.every((c) => c === top[0] || c.mentions <= OWN_BOOK_MAX_OTHER_MENTIONS) ? top[0].school : null;
}

/**
 * The schools a district-level file belongs to. Normally every school in the district. But when the crawler ALSO found
 * the file on a school's own page, and its text is clearly one school's own book (ownBookSchool), it belongs to that
 * school only: e.g. Herbert C. Green Middle's handbook linked from Charles F. Brown Elementary's page.
 */
export function schoolsForDistrictDoc(documentText: string, districtSchools: School[], links: { scope: string }[], doc?: Pick<Doc, "title" | "url">): School[] {
  if (doc) {
    const fromTitle = districtFileSchools(doc, districtSchools);
    if (fromTitle.length !== districtSchools.length) return fromTitle;
  }
  if (!links.some((link) => link.scope === "school")) return districtSchools;
  const own = ownBookSchool(documentText, districtSchools);
  return own ? [own] : districtSchools;
}

/** Every school that shares a website with one of these schools (a charter network's sites). */
export function sameWebsite(schools: School[], all: School[]): School[] {
  const sites = new Set(schools.map((school) => school.website).filter((site): site is string => Boolean(site)));
  return all.filter((school) => school.website && sites.has(school.website));
}

/** Every school the crawler linked to this file (school-level links), found in the school list. */
export function linkedSchools(links: { scope: string; cds: string[] }[], schoolsByCds: Map<string, School>): School[] {
  const cds = new Set(links.filter((link) => link.scope === "school").flatMap((link) => link.cds));
  return [...cds].flatMap((code) => schoolsByCds.get(code) ?? []);
}

/** Does any grade the school serves fall inside a rule's grade range? (TK/K/P = 0.) */
export function gradesFit(school: Pick<School, "gradeLow" | "gradeHigh">, scope: { gradeLow: string; gradeHigh: string }): boolean {
  const [low, high, from, to] = [school.gradeLow, school.gradeHigh, scope.gradeLow, scope.gradeHigh].map(gradeNumber);
  if ([low, high, from, to].some((n) => !Number.isFinite(n))) return false;
  return low <= to && high >= from;
}
