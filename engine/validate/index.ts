import type { Doc, Passage, Reading, RuleCard, School } from "@/lib/schema";

export type Validation = {
  checks: { quoteInText: boolean; scopeOk: boolean; yearOk: boolean; noOverride: boolean; noPersonalData: boolean };
  unknownScope: boolean;
  unknownYear: boolean;
  ignored: boolean;
  reasons: string[];
  /** The grades the finding covers: the school's grades inside the card's scope, narrowed by the quote's grade words. */
  coveredGrades: [number, number] | null;
};

const tidy = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();
const wordCount = (value: string) => value.trim().split(/\s+/).filter(Boolean).length;
const tokens = (value: string) => value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

// "recess" also matches "recesses", "privilege" also matches "privileges".
const sameWord = (found: string | undefined, wanted: string) => found === wanted || found === `${wanted}s` || found === `${wanted}es`;

function containsTerm(text: string, term: string) {
  const haystack = tokens(text);
  const needle = tokens(term);
  return needle.length > 0 && haystack.some((_, index) => needle.every((word, offset) => sameWord(haystack[index + offset], word)));
}

/** Sentences of a quote; "e.g.", "i.e.", "etc." and "vs." do not end a sentence. */
const sentences = (quote: string) => quote.replace(/\b(e\.g|i\.e|etc|vs)\./gi, (abbr) => abbr.replaceAll(".", "")).split(/[.!?]+/);
/**
 * A card exclusion drops the quote only when EVERY part (sentence or bullet) that names the rule's consequence
 * contains an exclusion, so "Loss of recess. Lunch is not recess." still counts the first part.
 */
function isIgnored(quote: string, card: RuleCard): boolean {
  const hasExclusion = (text: string) => card.ignore.some((term) => tidy(text).includes(tidy(term)));
  if (!hasExclusion(quote)) return false;
  // Parts = sentences, bullets and clauses (split at ",", ";" and "but").
  const relevant = sentences(quote).flatMap((s) => s.split(/[●•▪;,]|\bbut\b/i)).filter((part) =>
    card.find.must.every((term) => containsTerm(part, term)) && card.find.near.some((term) => containsTerm(part, term)));
  return relevant.length === 0 || relevant.every(hasExclusion);
}

/** A last sentence cut off mid-thought ("… Loss of recess or") does not count as saying anything. */
const DANGLING_END = /\b(?:or|and|of|the|a|to|for|with|by|in)\s*$|[,;:–-]\s*$/i;
const MIN_FRAGMENT_WORDS = 6;
function completeSentences(quote: string): string[] {
  const all = sentences(quote).filter((s) => s.trim());
  const last = all.at(-1);
  if (last && DANGLING_END.test(last) && wordCount(last) < MIN_FRAGMENT_WORDS) return all.slice(0, -1);
  return all;
}

export const gradeNumber = (grade: string): number | null => {
  const normalized = grade.trim().toUpperCase();
  if (normalized === "PK" || normalized === "EC") return -1; // pre-K (Illinois PK, Minnesota EC): below kindergarten
  if (normalized === "TK" || normalized === "K" || normalized === "TK/K") return 0;
  if (normalized === "ADULT") return 13; // adult-ed / special-ed programs past grade 12 (same as lib/ui/laws gradeRank)
  const value = Number(normalized.replace(/^GRADE\s*/, ""));
  return Number.isInteger(value) && value >= 0 && value <= 12 ? value : null;
};

/** How far above a quote a grade heading ("Lunch Recess (Middle School)", "grades 5-8") still limits it. */
export const GRADE_CONTEXT_CHARS = 600;
const GRADES_NAMED = /\b(?:grades?|grade levels?)\s+(TK|K|\d+)\s*(?:(?:[-–]|to|through)\s*(TK|K|\d+))?/i;
const ORDINAL_GRADES = /\b(\d+)(?:st|nd|rd|th)\s*(?:[-–]|to|through)\s*(\d+)(?:st|nd|rd|th)\s+grades?\b/i;
// A short heading line naming a school level. Nearest one wins, so an "Elementary" heading resets an earlier "Middle School".
const LEVEL_HEADINGS: [RegExp, [number, number]][] = [
  [/\bjunior high\b/i, [7, 8]],
  [/\bmiddle school\b|\bmiddle level\b/i, [6, 8]],
  [/\bhigh school\b/i, [9, 12]],
  [/\belementary\b|\bprimary\b/i, [0, 5]],
];
const MAX_HEADING_CHARS = 60;
// Words that only fit a high-school section; two different ones just above a quote limit it to grades 9-12.
const HIGH_SCHOOL_WORDS = [/\bzero period\b/i, /\bcredits\b/i, /\bsixth period\b/i, /\btranscripts?\b/i, /\bvaledictorian\b/i, /\bgraduation requirements?\b/i];
const MIN_HIGH_SCHOOL_WORDS = 2;

/** The grade band one line names: "grades 5-8", "6th-8th grade", or a short school-level heading. Null if none. */
function bandOfLine(line: string): [number, number] | null {
  const named = line.match(GRADES_NAMED) ?? line.match(ORDINAL_GRADES);
  if (named) {
    const low = gradeNumber(named[1]);
    const high = gradeNumber(named[2] ?? named[1]);
    return low === null || high === null ? null : [Math.min(low, high), Math.max(low, high)];
  }
  const text = line.trim();
  if (text.length === 0 || text.length > MAX_HEADING_CHARS || /[.!?]$/.test(text)) return null;
  return LEVEL_HEADINGS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/** The raw text of the file just before the quote (found through its own passage), or the passage text before it. */
/** Matches `text` with any run of whitespace (a passage joins the page's lines with spaces). */
const looseRegex = (text: string) => {
  const words = text.trim().split(/\s+/).filter(Boolean).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return words.length ? new RegExp(words.join("\\s+")) : null;
};

function rawTextBefore(quote: string, passage: string, documentText: string, chars: number): string {
  const passageMatch = looseRegex(passage)?.exec(documentText);
  if (passageMatch) {
    const inPassage = looseRegex(quote)?.exec(passageMatch[0]);
    if (inPassage) {
      const at = passageMatch.index + inPassage.index;
      return documentText.slice(Math.max(0, at - chars), at);
    }
  }
  const loose = looseRegex(quote)?.exec(passage);
  return loose ? passage.slice(0, loose.index) : "";
}

/**
 * The grades a quote is about: grades it names itself, else the nearest line in the GRADE_CONTEXT_CHARS before it that
 * names grades or is a school-level heading, else grades named anywhere in its passage. Null = not limited.
 */
export function quoteGradeBand(quote: string, passage: string, documentText: string): [number, number] | null {
  const own = bandOfLine(quote.replace(/[\r\n]+/g, " "));
  if (own && (GRADES_NAMED.test(quote) || ORDINAL_GRADES.test(quote))) return own;
  const lines = rawTextBefore(quote, passage, documentText, GRADE_CONTEXT_CHARS).split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const band = bandOfLine(lines[i]);
    if (band) return band;
  }
  // No heading, but the section talks about things only high schools have ("zero period", "30 credits per semester").
  const before = lines.join("\n");
  if (HIGH_SCHOOL_WORDS.filter((word) => word.test(before)).length >= MIN_HIGH_SCHOOL_WORDS) return [9, 12];
  const named = passage.match(GRADES_NAMED);
  if (!named) return null;
  const low = gradeNumber(named[1]);
  const high = gradeNumber(named[2] ?? named[1]);
  return low === null || high === null ? null : [Math.min(low, high), Math.max(low, high)];
}

type Scope = { ok: boolean; unknown: boolean; covered: [number, number] | null };

function gradeScope(passage: string, school: School, card: RuleCard, band: [number, number] | null): Scope {
  const schoolLow = gradeNumber(school.gradeLow);
  const schoolHigh = gradeNumber(school.gradeHigh);
  const cardLow = gradeNumber(card.scope.gradeLow);
  const cardHigh = gradeNumber(card.scope.gradeHigh);
  if (school.charter && !card.scope.charters) return { ok: false, unknown: false, covered: null };
  if (schoolLow === null || schoolHigh === null || cardLow === null || cardHigh === null) return { ok: false, unknown: true, covered: null };
  const applicableSchool = schoolLow <= cardHigh && schoolHigh >= cardLow;
  if (!applicableSchool) return { ok: false, unknown: false, covered: null };
  const schoolInLaw: [number, number] = [Math.max(schoolLow, cardLow), Math.min(schoolHigh, cardHigh)];
  if (!band) return { ok: true, unknown: false, covered: schoolInLaw };
  const [low, high] = band;
  const passageFitsLaw = low <= cardHigh && high >= cardLow;
  const passageFitsSchool = low <= schoolHigh && high >= schoolLow;
  const ok = passageFitsLaw && passageFitsSchool;
  return { ok, unknown: false, covered: ok ? [Math.max(schoolInLaw[0], low), Math.min(schoolInLaw[1], high)] : null };
}

/** The card's maybeWhenOnlyGrades note when every covered grade lies inside its range (e.g. grade 6 alone); else null. */
export function onlyGradesNote(covered: [number, number] | null, card: Pick<RuleCard, "maybeWhenOnlyGrades">): string | null {
  const rule = card.maybeWhenOnlyGrades;
  if (!rule || !covered) return null;
  const low = gradeNumber(rule.gradeLow);
  const high = gradeNumber(rule.gradeHigh);
  return low !== null && high !== null && covered[0] >= low && covered[1] <= high ? rule.note : null;
}

/** The card's grade bands that overlap these grades (all bands when the grades are unknown). */
export function bandsFor(card: Pick<RuleCard, "gradeBands">, grades: [number, number] | null) {
  return (card.gradeBands ?? []).filter((b) => {
    const low = gradeNumber(b.gradeLow);
    const high = gradeNumber(b.gradeHigh);
    return !grades || (low !== null && high !== null && low <= grades[1] && high >= grades[0]);
  });
}

/** A California school year starts July 1 (Education Code § 37200); a law that stops before that start does not apply. */
function afterSunset(schoolYear: string, card: RuleCard, covered: [number, number] | null): boolean {
  const start = `${schoolYear.slice(0, 4)}-07-01`;
  // Grade bands: past the end only when every band these grades fall in has ended (K-5 of 48900(k) has no end).
  if (card.gradeBands?.length) {
    const bands = bandsFor(card, covered);
    return bands.length > 0 && bands.every((b) => b.until !== null && start >= b.until);
  }
  return card.sunsetDate !== null && start >= card.sunsetDate;
}

// The law's own ban restated: a negation, then withholding recess, then "based on / because of / for" unfinished work
// ("will not use recess detention based on incomplete schoolwork", "prohibited to withhold recess because a student has
// incomplete schoolwork"). Any other negation ("may not complete schoolwork during recess") is not the ban.
const FORBIDS = /\b(?:not|never|no|prohibited|cannot)\b(?:\W+\w+){0,4}?\W+(?:use|using|withhold|withheld|withholding|deny|denied|take|taken|exclude|excluded|delay|delayed)\b[^.]{0,80}?\b(?:based on|because|for)\b[^.]{0,40}?\b(?:incomplete|unfinished|missed|missing)\s+(?:schoolwork|work|assignments?)\b/i;

/** Where the quote starts in the tidied file text, found through its own passage (never a second copy elsewhere); -1 if not. */
function quoteOffset(quote: string, passage: string, doc: string): { at: number; quoteAt: number; window: string } {
  const window = tidy(passage);
  const passageAt = doc.indexOf(window);
  const quoteAt = window.indexOf(tidy(quote));
  return { at: passageAt >= 0 && quoteAt >= 0 ? passageAt + quoteAt : -1, quoteAt, window };
}

// Dashes, quote marks and colons vary by file ("Recess Detention – …", "\"Recess detention\" means …").
const plainWords = (value: string) => tidy(value).replace(/[\u2010-\u2015-]/g, " - ").replace(/["\u201c\u201d'\u2018\u2019]/g, "").replace(/\s+/g, " ");

/**
 * The quote sits in a passage that DEFINES the term and restates the law's limits: the definition and at least
 * `minLimits` limits are in the text within `chars` characters before or after the quote. A quote naming one of `keep`
 * (e.g. recess taken for missed schoolwork, which the law forbids outright) is never dropped, unless it says the school
 * does NOT do that (the law's own ban restated).
 */
export function restatesLaw(quote: string, passage: string, documentText: string, card: Pick<RuleCard, "restatesLaw">): boolean {
  if (!card.restatesLaw) return false;
  const { defines, limits, minLimits, chars, keep } = card.restatesLaw;
  const names = (text: string, term: string) => text.includes(plainWords(term));
  // A schoolwork quote is kept unless it is the law's own ban ("will not use recess detention based on incomplete schoolwork").
  if (keep.some((term) => names(plainWords(quote), term)) && !FORBIDS.test(quote)) return false;
  const doc = tidy(documentText);
  const { at, window } = quoteOffset(quote, passage, doc);
  const around = at >= 0 ? doc.slice(Math.max(0, at - chars), at + tidy(quote).length + chars) : window;
  const text = plainWords(`${around} ${quote}`);
  return defines.some((term) => names(text, term)) && limits.filter((term) => names(text, term)).length >= minLimits;
}

/** A card's context exclusion: a term in the passage, or in the `chars` characters of the file just before the quote. */
function inIgnoredSection(quote: string, passage: string, documentText: string, card: RuleCard): boolean {
  if (!card.ignoreNear) return false;
  const { terms, chars } = card.ignoreNear;
  const doc = tidy(documentText);
  const { at, quoteAt, window } = quoteOffset(quote, passage, doc);
  // The quote and the text BEFORE it count (the section it sits in), never a later section of the same passage.
  const before = at >= 0 ? doc.slice(Math.max(0, at - chars), at) : window.slice(0, Math.max(0, quoteAt));
  const context = `${before} ${tidy(quote)}`;
  return terms.some((term) => containsTerm(context, term));
}

export function validateReading(reading: Reading, passage: Passage, doc: Doc, school: School, card: RuleCard, documentText = passage.text): Validation {
  const normalizedPage = tidy(passage.text);
  const normalizedQuote = tidy(reading.quote);
  const quoteHasRequiredAndRelevant = completeSentences(reading.quote).some((sentence) =>
    card.find.must.every((term) => containsTerm(sentence, term))
      && card.find.near.some((term) => containsTerm(sentence, term)));
  const quoteInText = wordCount(reading.quote) >= 6 && wordCount(reading.quote) <= 60
    && normalizedPage.includes(normalizedQuote) && quoteHasRequiredAndRelevant;
  const noPersonalData = !/[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?\d[\d ().-]{7,}\d)/.test(reading.quote);
  const scope = gradeScope(passage.text, school, card, quoteGradeBand(reading.quote, passage.text, documentText));
  const yearOk = doc.schoolYear === null || (doc.schoolYear.slice(0, 4) >= card.appliesFrom.slice(0, 4) && !afterSunset(doc.schoolYear, card, scope.covered));
  const unknownYear = doc.schoolYear === null;
  const normalizedPassage = tidy(passage.text);
  const normalizedDocument = tidy(documentText);
  const passageOverrides = card.overrides.filter((term) => !term.startsWith("document: "));
  const documentOverrides = card.overrides.filter((term) => term.startsWith("document: ")).map((term) => term.slice("document: ".length));
  const noOverride = !passageOverrides.some((term) => normalizedPassage.includes(tidy(term)))
    && !documentOverrides.some((term) => normalizedDocument.includes(tidy(term)));
  const ignored = isIgnored(reading.quote, card) || inIgnoredSection(reading.quote, passage.text, documentText, card)
    || restatesLaw(reading.quote, passage.text, documentText, card);
  const reasons: string[] = [];
  if (!quoteInText) reasons.push("quote is missing, too short, too long, or not in the page text");
  if (!noPersonalData) reasons.push("quote contains personal contact data");
  if (!scope.ok && !scope.unknown) reasons.push("school or passage is outside the card scope");
  if (scope.unknown) reasons.push("grade scope is unknown");
  if (!yearOk) reasons.push("handbook predates the card");
  if (unknownYear) reasons.push("handbook year is unknown");
  if (!noOverride) reasons.push("nearby text says the opposite or gives an allowed exception");
  if (ignored) reasons.push("passage matches a card exclusion");
  return { checks: { quoteInText, scopeOk: scope.ok, yearOk, noOverride, noPersonalData }, unknownScope: scope.unknown, unknownYear, ignored, reasons, coveredGrades: scope.covered };
}
