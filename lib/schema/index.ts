// Data contracts for By the Book. Field names match docs/ARCHITECTURE.md → "Data contracts" exactly.
// The lead lane owns this file. Ask on the BOARD ("schema") before changing a field.
// Every object is strict: an unknown or misspelled field is an error, not silently ignored.
import { z } from "zod";

const isoDate = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "must be an ISO date");
const schoolYear = z.string().regex(/^\d{4}-\d{2}$/, 'must look like "2025-26"');

export const SchoolSchema = z
  .object({
    cds: z.string().regex(/^\d{14}$/, "must be 14 digits"),
    name: z.string().min(1),
    district: z.string().min(1),
    districtCds: z.string().regex(/^\d{7}(0{7})?$/, "must be a 7-digit district code, or the same + 0000000"),
    county: z.string().min(1),
    city: z.string().min(1),
    gradeLow: z.string().min(1),
    gradeHigh: z.string().min(1),
    charter: z.boolean(),
    website: z.string().nullable(),
    lat: z.number().nullable(),
    lng: z.number().nullable(),
  })
  .strict();

export const DocSchema = z
  .object({
    id: z.string().regex(/^[0-9a-f]{16}$/, "first 16 hex characters of the sha256"),
    cds: z.string().nullable(),
    districtCds: z.string().min(1), // 7 or 14 digits; "external" for a file checked on /check
    scope: z.enum(["school", "district"]),
    url: z.string().min(1),
    title: z.string(),
    schoolYear: schoolYear.nullable(),
    fetchedAt: isoDate,
    kind: z.enum(["pdf", "html", "docx", "gdoc"]),
    pages: z.number().int().nonnegative(),
    textStatus: z.enum(["ok", "scanned", "failed"]),
    lang: z.string().min(1),
  })
  .strict();

export const PassageSchema = z
  .object({
    docId: z.string().min(1),
    page: z.number().int().positive(),
    text: z.string(),
  })
  .strict();

export const ReadingSchema = z
  .object({
    verdict: z.enum(["conflict", "no_conflict", "unclear"]),
    quote: z.string(),
    isPunishment: z.boolean(),
    gradesNamed: z.string().nullable(),
    safetyExceptionOnly: z.boolean(),
    why: z.string(),
  })
  .strict();

export const FindingChecksSchema = z
  .object({
    quoteInText: z.boolean(),
    scopeOk: z.boolean(),
    yearOk: z.boolean(),
    noOverride: z.boolean(),
    noPersonalData: z.boolean(),
  })
  .strict();

export const FindingSchema = z
  .object({
    id: z.string().min(1),
    cds: z.string().min(1),
    docId: z.string().min(1),
    ruleId: z.string().min(1),
    level: z.enum(["clear", "possible"]),
    quote: z.string().min(1),
    page: z.number().int().positive(),
    sourceUrl: z.string().min(1),
    schoolYear: schoolYear.nullable(),
    checks: FindingChecksSchema,
    humanChecked: z.boolean(),
    firstSeen: isoDate,
    lastSeen: isoDate,
    status: z.enum(["open", "fixed", "hidden"]),
    // Added Nov 26 (all optional so older findings still parse):
    note: z.string().min(1).optional(), // plain-words reason a finding is only "possible", e.g. the meal-time note
    alsoOnPage: z.array(z.object({ quote: z.string().min(1), level: z.enum(["clear", "possible"]), note: z.string().min(1).optional() }).strict()).optional(), // other quotes from the same page (one finding per page)
    handbookYear: schoolYear.nullable().optional(), // the school year of the handbook the quote is from
    newerVersionUnread: z.boolean().optional(), // the same website has a newer handbook we could not read in full
    formerIds: z.array(z.string().min(1)).optional(), // older ids of this finding, so old links still resolve
    // Added Nov 26 by the re-check (scripts/recheck.ts):
    lastChecked: isoDate.optional(), // the last day we re-downloaded the school's file and read it again
    fixedSeenOn: isoDate.optional(), // status "fixed": the day we first read a version without this text
    sourceMissing: z.boolean().optional(), // the school's link now answers "not found"; NOT a fix
  })
  .strict();

// The re-check's saved state (DATA_DIR/recheck/state.json). One entry per handbook and per finding it decided.
export const RecheckDocSchema = z
  .object({
    url: z.string().min(1),
    outcome: z.enum(["unchanged", "changed", "newer-year", "unreadable", "missing", "failed"]),
    lastTried: isoDate,
    lastChecked: isoDate.nullable(), // null until a re-check actually read the file (failures don't count)
    newDocId: z.string().regex(/^[0-9a-f]{16}$/).nullable(),
    detail: z.string().nullable(),
  })
  .strict();

export const RecheckFindingSchema = z
  .object({
    docId: z.string().min(1),
    outcome: z.enum(["still-there", "fixed", "replaced"]),
    newDocId: z.string().regex(/^[0-9a-f]{16}$/),
    decidedOn: isoDate,
    fixedSeenOn: isoDate.nullable(),
  })
  .strict();

export const RecheckStateSchema = z
  .object({
    docs: z.record(z.string(), RecheckDocSchema),
    findings: z.record(z.string(), RecheckFindingSchema),
    runs: z.array(z.object({ at: isoDate, counts: z.record(z.string(), z.number().int().nonnegative()), costUsd: z.number().nonnegative() }).strict()),
  })
  .strict();

export const SchoolResultSchema = z
  .object({
    cds: z.string().min(1),
    state: z.enum(["findings", "none_found", "no_handbook", "unreadable"]),
    findings: z.array(FindingSchema),
    docs: z.array(DocSchema),
    checkedAt: isoDate,
  })
  .strict();

const bilingual = z.object({ en: z.string(), es: z.string() }).strict();
const lawDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must look like "2029-07-01"');

// A sample passage the code checks must get right (vitest runs every card's test passages).
// positive = with a "conflict" answer from the reader, the code shows it as clear; negative = the code never shows it clear.
const CardTestPassage = z
  .object({ text: z.string().min(1), quote: z.string().min(1).optional(), gradeLow: z.string().optional(), gradeHigh: z.string().optional(), note: z.string() })
  .strict();

export const RuleCardSchema = z
  .object({
    // Rule card schema v2 (fields with defaults keep v1 cards, such as the sample card, readable).
    schemaVersion: z.literal(2).optional(),
    jurisdiction: z.string().min(1).default("CA"),
    kind: z.enum(["conflict", "must-exist"]).default("conflict"), // must-exist = the handbook should say something (not built yet)
    effectiveDate: lawDay.nullable().default(null), // a calendar date in the law; when the law names a school year, appliesFrom carries it
    sunsetDate: lawDay.nullable().default(null), // the law stops applying on this date (handbooks for school years starting then are skipped)
    tests: z.object({ positive: z.array(CardTestPassage), negative: z.array(CardTestPassage) }).strict().default({ positive: [], negative: [] }),
    // "Only a maybe" rules: when every place the quote names the card's must-word sits inside one of these phrases,
    // the finding is shown as possible with this note (e.g. "lunch recess": the law treats meal time separately).
    maybeWhenOnly: z.array(z.object({ phrases: z.array(z.string().min(1)).min(1), note: z.string().min(1) }).strict()).default([]),
    // "A maybe when the quote names this" rules: a quote naming any phrase is possible with the note, unless it also
    // names an `unless` phrase (e.g. "fundraise or donate" is a maybe, unless it says the student can't play without it).
    maybeWhen: z.array(z.object({ phrases: z.array(z.string().min(1)).min(1), unless: z.array(z.string().min(1)).default([]), note: z.string().min(1) }).strict()).default([]),
    // A quote that names the consequence first and the offense after it, with no linking word ("for", "of", "when"…),
    // often comes from a flattened table where that consequence belongs to another row: only a maybe, with this note.
    consequenceFirstNote: z.string().min(1).optional(),
    // Only a maybe when every grade the finding covers (the school's grades inside the card's scope, narrowed by grade
    // words in or above the quote) lies in this range, e.g. grade 6 alone for recess: Education Code 49056(c)(2)(C)
    // drops grade 6 of a middle school when those pupils get physical education under Section 51222.
    maybeWhenOnlyGrades: z.object({ gradeLow: z.string().min(1), gradeHigh: z.string().min(1), note: z.string().min(1) }).strict().optional(),
    // A law whose grade bands start and end on different dates (Education Code 48900(k)). When set, a handbook is past
    // the law's end only when every band it covers has ended, and the law's start for a set of grades is the earliest
    // start of a band they overlap. `until: null` = no end date in the law.
    gradeBands: z.array(z.object({ gradeLow: z.string().min(1), gradeHigh: z.string().min(1), from: lawDay, until: lawDay.nullable() }).strict()).optional(),
    // Context exclusions: drop the quote when one of these terms is in its passage or in the `chars` characters of the
    // file just before it, i.e. the quote sits in a section the law does not cover (an after-school program, college classes).
    ignoreNear: z.object({ terms: z.array(z.string().min(1)).min(1), chars: z.number().int().positive() }).strict().optional(),
    // A glossary entry that follows the law: drop the quote when the text within `chars` characters of it DEFINES the term
    // (one of `defines`) and restates at least `minLimits` of the law's own limits; never a quote naming one of `keep`.
    restatesLaw: z
      .object({
        defines: z.array(z.string().min(1)).min(1),
        limits: z.array(z.string().min(1)).min(1),
        minLimits: z.number().int().positive(),
        chars: z.number().int().positive(),
        keep: z.array(z.string().min(1)).default([]),
      })
      .strict()
      .optional(),
    id: z.string().min(1),
    title: z.string().min(1),
    titleEs: z.string().min(1).optional(), // Spanish title for /es (statute text stays English)
    status: z.enum(["on", "draft"]),
    law: z
      .object({
        cite: z.string().min(1),
        url: z.string().min(1),
        textFile: z.string(),
        fetchedAt: z.string(),
      })
      .strict(),
    appliesFrom: schoolYear,
    scope: z
      .object({ gradeLow: z.string(), gradeHigh: z.string(), charters: z.boolean() })
      .strict(),
    find: z
      .object({
        must: z.array(z.string()),
        near: z.array(z.string()),
        window: z.number().int().nonnegative(),
        // "word": must terms match whole words (plural s/es allowed), near terms match from the start of a word, so
        // "fee" no longer hits feet/coffee/feedback. Missing = "substring" (the recess and defiance cards, unchanged).
        match: z.enum(["substring", "word"]).optional(),
        // At least ONE of these must be on the trigger line too (for a rule with several names, e.g. recess / play time).
        mustAny: z.array(z.string().min(1)).optional(),
      })
      .strict(),
    // false for rules that are not about discipline (fees, SSN, immigration): a conflict counts even when the reader
    // says the sentence is not a punishment. Missing = true (recess, defiance).
    needsPunishment: z.boolean().optional(),
    overrides: z.array(z.string()),
    ignore: z.array(z.string()),
    question: z.string(),
    plain: bilingual,
    whatToDo: bilingual,
  })
  .strict();

// public-data/live/index.json — written by the engine lane (scripts/build-public-data.ts).
// Its presence switches the site from sample to live data.
const count = z.number().int().nonnegative();
// "2026-12-01", and a day that exists (rejects "2026-02-31").
const calendarDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must look like "2026-12-01"')
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "must be a real calendar day");

export const PublicIndexSchema = z
  .object({
    dataDate: calendarDay,
    generatedAt: isoDate,
    benchmarked: z.boolean(),
    aiSpendUsd: z.number().nonnegative(),
    counts: z
      .object({
        schools: count,
        handbooksRead: count,
        handbooksWithConflict: count,
        handbooksFixed: count,
      })
      .strict(),
  })
  .strict();

// public-data/live/coverage.json — written by the pipeline lane. One row per county.
export const CountyCoverageSchema = z
  .object({
    county: z.string().min(1),
    tried: count,
    withCandidate: count,
    readableSchool: count, // the school's own handbook was readable
    readableDistrict: count, // only the district's handbook was readable
    scanned: count,
    none: count,
    blocked: count,
  })
  .strict();

export const CoverageSchema = z
  .object({ generatedAt: isoDate, counties: z.array(CountyCoverageSchema) })
  .strict();

// public-data/live/baseline.json — By the Book vs. the simple ways (scripts/baseline.ts, docs/BASELINE.md).
const baselineSystem = z.enum(["by-the-book", "plain-ai", "plain-ai-with-law"]);
export const BaselineSchema = z
  .object({
    generatedAt: isoDate,
    model: z.string().min(1),
    search: z.array(
      z
        .object({
          ruleId: z.string().min(1),
          state: z.string().min(1),
          word: z.string().min(1),
          handbooksWithWord: count,
          handbooksClear: count,
          pagesWithWord: count,
          pagesClear: count,
        })
        .strict(),
    ),
    passages: z.array(
      z
        .object({
          set: z.string().min(1),
          ruleId: z.string().min(1),
          n: count,
          system: baselineSystem,
          keyName: z.string().min(1),
          keyLabel: z.string().min(1), // plain name of the answer key (keyName is its id)
          clearCalls: count,
          clearRight: count,
          clearOrPossibleCalls: count, // the review pile: clear OR possible ("can't tell" for plain AI) on decided passages
          clearOrPossibleRight: count,
          decided: count,
          keyConflicts: count, // passages this answer key marks conflict (so a page can show "catches X of Y")
          quotesNotInText: count.nullable(),
        })
        .strict(),
    ),
    handbooks: z
      .object({
        n: count,
        seed: z.string().min(1),
        rows: z.array(
          z
            .object({
              system: baselineSystem,
              foundKnown: count,
              ofKnown: count,
              quoteOnPage: count,
              quotesGiven: count,
              flagsOnClean: count,
              ofClean: count,
              usd: z.number().nonnegative(),
              seconds: z.number().nonnegative(),
            })
            .strict(),
        ),
      })
      .strict(),
    // Cost per handbook only. A total = usdPerHandbook × the live handbook count from public-data/live (never stored here).
    scale: z.array(
      z
        .object({
          system: baselineSystem,
          usdPerHandbook: z.number().nonnegative(),
          laws: z.enum(["all", "one"]), // "all" = every law it read (By the Book's ledgers); "one" = recess only
          basis: z.string().min(1),
        })
        .strict(),
    ),
  })
  .strict();
export type Baseline = z.infer<typeof BaselineSchema>;

export { ReuseSchema, type ReuseData } from "@/lib/schema/reuse";
// ---- time machine (public-data/live/history/; docs/HISTORY.md). Owned by the history lane. ----
const IsoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** Why a copy was picked; one copy can fill several roles. */
export const HistoryPickSchema = z.enum(["oldest", "last-before-law", "first-after-law", "middle", "newest"]);
/** Word-for-word check of the quoted sentence in one saved copy. Never a guess: unreadable is its own answer. */
export const HistoryMarkSchema = z.enum(["present", "not present", "could not read"]);
export const HistoryCopySchema = z
  .object({
    date: IsoDay,
    timestamp: z.string().regex(/^\d{14}$/),
    archiveUrl: z.string().url(),
    picks: z.array(HistoryPickSchema).min(1),
    mark: HistoryMarkSchema,
    note: z.string().nullable(),
  })
  .strict();
const ThereBeforeLawSchema = z.enum(["yes", "no", "no copy before the law"]);
const NewestCopySchema = z.enum(["present", "not present", "could not read", "no copy"]);
export const HistorySchema = z
  .object({
    id: z.string(),
    kind: z.enum(["finding", "repealed-rule"]),
    state: z.enum(["CA", "IL"]),
    ruleId: z.string(),
    docId: z.string(),
    sourceUrl: z.string().url(),
    page: z.number().int().nullable(),
    quote: z.string(),
    /** The day the law (or the change in the law) took effect. */
    lawStart: IsoDay,
    /** Published finding ids that share this sentence in this handbook (empty for repealed-rule rows). */
    findingIds: z.array(z.string()),
    cds: z.array(z.string()),
    /** The link whose saved copies were read: the row's own link, or (when that link has no readable copy) another
     * published handbook link of the same school. */
    linkUsed: z.string().url(),
    otherLink: z.boolean(),
    /** Distinct saved copies the Archive holds for linkUsed (0 = no history). */
    copiesSaved: z.number().int().nonnegative(),
    copies: z.array(HistoryCopySchema).max(5),
    firstSeen: IsoDay.nullable(),
    lastSeen: IsoDay.nullable(),
    /** Present in a readable copy dated before lawStart: yes / no / no readable copy from before the law. */
    thereBeforeLaw: ThereBeforeLawSchema,
    /** The newest saved copy: present / not present / could not read / no copy. */
    newestCopy: NewestCopySchema,
    /** Present in a copy, then not present in a later readable copy. */
    removedInLaterCopy: z.boolean(),
    checkedAt: z.string(),
  })
  .strict();
export const HistoryIndexSchema = z
  .object({
    generatedAt: z.string(),
    counts: z
      .object({
        rows: z.number().int(),
        handbooks: z.number().int(),
        handbooksWithCopies: z.number().int(),
        rowsWithHistory: z.number().int(),
        rowsWithNoCopy: z.number().int(),
        rowsAllUnreadable: z.number().int(),
        rowsFromOtherLink: z.number().int(),
        presentBeforeLaw: z.number().int(),
        stillInNewest: z.number().int(),
        removedInLaterCopy: z.number().int(),
        findingsCovered: z.number().int(),
        findingsWithNoCopy: z.number().int(),
      })
      .strict(),
    rows: z.array(
      z
        .object({
          file: z.string(),
          id: z.string(),
          kind: z.enum(["finding", "repealed-rule"]),
          state: z.enum(["CA", "IL"]),
          ruleId: z.string(),
          docId: z.string(),
          cds: z.array(z.string()),
          findingIds: z.array(z.string()),
          linkUsed: z.string(),
          otherLink: z.boolean(),
          copiesSaved: z.number().int(),
          checked: z.number().int(),
          firstSeen: IsoDay.nullable(),
          lastSeen: IsoDay.nullable(),
          thereBeforeLaw: ThereBeforeLawSchema,
          newestCopy: NewestCopySchema,
          removedInLaterCopy: z.boolean(),
        })
        .strict(),
    ),
  })
  .strict();
export type HistoryPick = z.infer<typeof HistoryPickSchema>;
export type HistoryMark = z.infer<typeof HistoryMarkSchema>;
export type HistoryCopy = z.infer<typeof HistoryCopySchema>;
export type History = z.infer<typeof HistorySchema>;
export type HistoryIndex = z.infer<typeof HistoryIndexSchema>;

// public/evidence/index.json — isolated handbook page cut-outs for verified findings.
export const EvidenceSchema = z.object({
  generatedAt: isoDate,
  rows: z.array(z.object({
    findingId: z.string().min(1),
    id: z.string().min(1),
    ruleId: z.string().min(1),
    handbookUrl: z.string().url(),
    page: z.number().int().positive(),
    pageCount: z.number().int().positive(),
    image: z.string().startsWith("/evidence/"),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    boxes: z.array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), w: z.number().min(0).max(1), h: z.number().min(0).max(1) }).strict()).min(1),
    fileHash: z.string().regex(/^[a-f0-9]{64}$/),
    dateRead: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    quote: z.string().min(1),
    quotePart: z.string().min(1).optional(),
    docId: z.string().min(1),
    crop: z.object({ x: z.number().nonnegative(), y: z.number().nonnegative(), width: z.number().positive(), height: z.number().positive() }).strict(),
  }).strict()),
}).strict();
export type Evidence = z.infer<typeof EvidenceSchema>;
export type EvidenceRow = Evidence["rows"][number];

export type School = z.infer<typeof SchoolSchema>;
export type Doc = z.infer<typeof DocSchema>;
export type Passage = z.infer<typeof PassageSchema>;
export type Reading = z.infer<typeof ReadingSchema>;
export type FindingChecks = z.infer<typeof FindingChecksSchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type SchoolResult = z.infer<typeof SchoolResultSchema>;
export type RuleCard = z.infer<typeof RuleCardSchema>;
export type PublicIndex = z.infer<typeof PublicIndexSchema>;
export type CountyCoverage = z.infer<typeof CountyCoverageSchema>;
export type Coverage = z.infer<typeof CoverageSchema>;
export type RecheckDoc = z.infer<typeof RecheckDocSchema>;
export type RecheckFinding = z.infer<typeof RecheckFindingSchema>;
export type RecheckState = z.infer<typeof RecheckStateSchema>;

// The logic check (engine/logic): facts and check files.
export * from "./logic";

// "Did schools fix it?" (docs/HISTORY-FIX.md).
export * from "./history-fix";
