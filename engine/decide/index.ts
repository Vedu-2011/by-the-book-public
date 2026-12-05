import type { Doc, Finding, Passage, Reading, RuleCard, School } from "@/lib/schema";
import { onlyGradesNote, validateReading } from "@/engine/validate";

type DecisionInput = { reading: Reading; passage: Passage; doc: Doc; school: School; card: RuleCard; documentText?: string; now?: string };

/** One finding per school, file, rule and page; the id says which (and is safe in a URL). */
export function findingId(cds: string, docId: string, ruleId: string, page: number): string {
  return `${cds}:${docId}:${ruleId}:p${page}`;
}
const CANONICAL_ID = /^[^:]+:[0-9a-f]{16}:[^:]+:p\d+$/;

/** The id findings had before Nov 26 (file, rule, page, start of the quote). Kept in `formerIds`. */
export function legacyFindingId(docId: string, ruleId: string, page: number, quote: string): string {
  return `${docId}:${ruleId}:${page}:${quote.slice(0, 32)}`;
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const phraseRegex = (phrase: string) => new RegExp(`\\b${phrase.trim().split(/[\s-]+/).map(escapeRegex).join("[\\s-]+")}(?:e?s)?\\b`, "giu");

// A recess time word joined to the phrase: "morning and lunch recess", "snack or lunch recess", "AM/lunch recess".
const SECOND_RECESS = String.raw`\b(?:morning|mid-?morning|snack|first|second|afternoon|am|pm|daily|break)\s*(?:and|or|&|,|/)\s*`;

/**
 * The card's "only a maybe" note when every place the quote names a must-word is inside one of the card's phrases,
 * e.g. "loss of lunch recess" (the law treats meal time separately from recess). Otherwise null.
 */
export function maybeNote(quote: string, card: Pick<RuleCard, "find" | "maybeWhenOnly">): string | null {
  for (const rule of card.maybeWhenOnly ?? []) {
    // "morning and lunch recess" names a second recess ("morning recess"): such a phrase does not count as lunch-only.
    const stripped = rule.phrases.reduce((text, phrase) => text.replace(new RegExp(`(?<!${SECOND_RECESS})${phraseRegex(phrase).source}`, "giu"), " "), quote);
    if (stripped === quote) continue;
    const stillNamed = card.find.must.some((term) => phraseRegex(term).test(stripped));
    if (!stillNamed) return rule.note;
  }
  return null;
}

/** The note of the first maybeWhen rule whose phrases the quote names (and none of its `unless` phrases). */
export function maybeWhenNote(quote: string, card: Pick<RuleCard, "maybeWhen">): string | null {
  const names = (phrase: string) => phraseRegex(phrase).test(quote);
  return (card.maybeWhen ?? []).find((rule) => rule.phrases.some(names) && !rule.unless.some(names))?.note ?? null;
}

// Words that tie a consequence to the offense named after it: "suspension FOR defiance", "suspension WHEN … defiance".
const LINK_WORDS = /\b(?:for|of|due to|because|when|if|involving|regarding|related to|after|following|over)\b/i;

/**
 * The card's consequenceFirstNote when the quote names a must-word (the consequence, "suspension") before every near-word
 * (the offense, "defiance") with no linking word between them, as in a flattened table row: "1-3 day suspension Disrupting
 * School Activities or Defiance to Staff" (the suspension cell belongs to the row above). Otherwise null.
 */
export function consequenceFirstNote(quote: string, card: Pick<RuleCard, "find" | "consequenceFirstNote">): string | null {
  if (!card.consequenceFirstNote) return null;
  const firstAt = (terms: readonly string[]) => Math.min(...terms.map((term) => quote.search(phraseRegex(term))).filter((at) => at >= 0));
  const consequenceAt = firstAt(card.find.must);
  const offenseAt = firstAt(card.find.near);
  if (!Number.isFinite(consequenceAt) || !Number.isFinite(offenseAt) || offenseAt < consequenceAt) return null;
  return LINK_WORDS.test(quote.slice(consequenceAt, offenseAt)) ? null : card.consequenceFirstNote;
}

export function decide(input: DecisionInput): Finding | null {
  const { reading, passage, doc, school, card } = input;
  const validation = validateReading(reading, passage, doc, school, card, input.documentText ?? passage.text);
  if (validation.ignored || !validation.checks.quoteInText || !validation.checks.noPersonalData) return null;
  if (!validation.checks.scopeOk && !validation.unknownScope) return null;
  if (!validation.checks.yearOk && !validation.unknownYear) return null;
  // isPunishment only matters for discipline rules (recess, defiance); fees, SSN and immigration conflicts are not punishments.
  const punishmentMissing = (card.needsPunishment ?? true) && !reading.isPunishment;
  if (reading.verdict === "no_conflict" || (reading.verdict === "conflict" && (punishmentMissing || reading.safetyExceptionOnly))) return null;
  const note = maybeNote(reading.quote, card) ?? maybeWhenNote(reading.quote, card) ?? consequenceFirstNote(reading.quote, card)
    ?? onlyGradesNote(validation.coveredGrades, card);
  const possible = reading.verdict === "unclear" || !validation.checks.noOverride || validation.unknownScope || validation.unknownYear || note !== null;
  const now = input.now ?? new Date().toISOString();
  return {
    id: findingId(school.cds, doc.id, card.id, passage.page),
    cds: school.cds,
    docId: doc.id,
    ruleId: card.id,
    level: possible ? "possible" : "clear",
    quote: reading.quote,
    page: passage.page,
    sourceUrl: doc.url,
    schoolYear: doc.schoolYear,
    checks: validation.checks,
    humanChecked: false,
    firstSeen: now,
    lastSeen: now,
    status: "open",
    ...(note ? { note } : {}),
    handbookYear: doc.schoolYear,
    formerIds: [legacyFindingId(doc.id, card.id, passage.page, reading.quote)],
  };
}

function quoteKey(quote: string) {
  return quote.trim().replace(/\s+/g, " ");
}

/** Keep one conservative finding per school, document, page, rule and distinct quote. */
export function dedupeFindings(findings: Finding[]): Finding[] {
  const unique = new Map<string, Finding>();
  for (const finding of findings) {
    const key = [finding.cds, finding.docId, finding.page, finding.ruleId, quoteKey(finding.quote)].join("\0");
    const previous = unique.get(key);
    if (!previous) {
      unique.set(key, finding);
      continue;
    }
    unique.set(key, {
      ...previous,
      level: previous.level === "possible" || finding.level === "possible" ? "possible" : "clear",
      checks: {
        quoteInText: previous.checks.quoteInText && finding.checks.quoteInText,
        scopeOk: previous.checks.scopeOk && finding.checks.scopeOk,
        yearOk: previous.checks.yearOk && finding.checks.yearOk,
        noOverride: previous.checks.noOverride && finding.checks.noOverride,
        noPersonalData: previous.checks.noPersonalData && finding.checks.noPersonalData,
      },
      humanChecked: previous.humanChecked && finding.humanChecked,
      firstSeen: previous.firstSeen < finding.firstSeen ? previous.firstSeen : finding.firstSeen,
      lastSeen: previous.lastSeen > finding.lastSeen ? previous.lastSeen : finding.lastSeen,
      status: previous.status === "hidden" || finding.status === "hidden" ? "hidden"
        : previous.status === "fixed" && finding.status === "fixed" ? "fixed" : "open",
      formerIds: unionIds(previous, finding),
      alsoOnPage: [...(previous.alsoOnPage ?? []), ...(finding.alsoOnPage ?? [])],
    });
  }
  return onePerPage([...unique.values()]);
}

/** Every id a finding has been known by (its legacy ids and any non-canonical id it carried). */
function unionIds(...findings: Finding[]): string[] {
  const ids = findings.flatMap((finding) => [...(finding.formerIds ?? []), ...(CANONICAL_ID.test(finding.id) ? [] : [finding.id])]);
  return [...new Set(ids)];
}

const quoteWords = (quote: string) => quote.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const MIN_OVERLAP_WORDS = 4;

/** One quote inside the other, or the end of one is the start of the other (4+ words). */
export function quotesOverlap(a: string, b: string): boolean {
  const [x, y] = [quoteWords(a).join(" "), quoteWords(b).join(" ")];
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const [wa, wb] = [x.split(" "), y.split(" ")];
  const tailMeetsHead = (first: string[], second: string[]) => {
    for (let n = Math.min(first.length, second.length) - 1; n >= MIN_OVERLAP_WORDS; n -= 1) {
      if (first.slice(-n).join(" ") === second.slice(0, n).join(" ")) return true;
    }
    return false;
  };
  return tailMeetsHead(wa, wb) || tailMeetsHead(wb, wa);
}

const strength = (finding: Pick<Finding, "level" | "quote">) => (finding.level === "clear" ? 1_000_000 : 0) + quoteWords(finding.quote).length;

/**
 * One finding per school, file, page and rule. The strongest quote (clear before possible, then the longest) is the
 * finding; the other quotes from that page go to `alsoOnPage`. Quotes that overlap a kept quote are the same words
 * and are dropped. The finding gets the page id; every older id stays in `formerIds`.
 */
export function onePerPage(findings: Finding[]): Finding[] {
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) {
    const key = [finding.cds, finding.docId, finding.page, finding.ruleId].join("\0");
    groups.set(key, [...(groups.get(key) ?? []), finding]);
  }
  return [...groups.values()].map((group) => {
    const candidates = group.flatMap((finding) => [
      { quote: finding.quote, level: finding.level, note: finding.note, finding },
      ...(finding.alsoOnPage ?? []).map((other) => ({ ...other, finding: null })),
    ]).sort((a, b) => strength(b) - strength(a));
    // Overlapping quotes are the same words read from two windows: one cluster. A cluster shows its longest wording,
    // and is "possible" (with its note) when any copy is, so a cut-off copy can't hide a maybe note.
    const clusters: (typeof candidates)[] = [];
    for (const candidate of candidates) {
      const home = clusters.find((cluster) => quotesOverlap(cluster[0].quote, candidate.quote));
      if (home) home.push(candidate); else clusters.push([candidate]);
    }
    const merged = clusters.map((cluster) => {
      const longest = [...cluster].sort((a, b) => quoteWords(b.quote).length - quoteWords(a.quote).length)[0];
      const maybe = cluster.find((c) => c.level === "possible" && c.note) ?? cluster.find((c) => c.level === "possible");
      const note = maybe?.note ?? cluster.find((c) => c.note)?.note;
      return { quote: longest.quote, level: maybe ? "possible" as const : cluster[0].level, note, finding: cluster[0].finding };
    }).sort((a, b) => strength(b) - strength(a));
    const [best, ...rest] = merged;
    const lead = best.finding ?? [...group].sort((a, b) => strength(b) - strength(a))[0];
    const alsoOnPage: NonNullable<Finding["alsoOnPage"]> = rest.map((other) => ({ quote: other.quote, level: other.level, ...(other.note ? { note: other.note } : {}) }));
    const { alsoOnPage: _old, note: _note, ...base } = lead;
    void _old; void _note;
    return {
      ...base,
      id: findingId(lead.cds, lead.docId, lead.ruleId, lead.page),
      quote: best.quote,
      level: best.level,
      ...(best.note ? { note: best.note } : {}),
      checks: best.finding?.checks ?? lead.checks,
      humanChecked: group.every((finding) => finding.humanChecked),
      firstSeen: group.map((finding) => finding.firstSeen).sort()[0],
      lastSeen: group.map((finding) => finding.lastSeen).sort().at(-1) ?? lead.lastSeen,
      status: group.some((finding) => finding.status === "hidden") ? "hidden" : group.every((finding) => finding.status === "fixed") ? "fixed" : "open",
      handbookYear: lead.handbookYear ?? lead.schoolYear,
      formerIds: unionIds(...group),
      ...(alsoOnPage.length ? { alsoOnPage } : {}),
    } satisfies Finding;
  });
}

/** Kept for older callers: one finding per page now (see onePerPage). */
export const mergeOverlappingQuotes = onePerPage;
