// "Did schools fix it?" (public-data/live/history-fix/; docs/HISTORY-FIX.md). Derived from saved Internet Archive copies only.
import { z } from "zod";

const IsoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** What the saved copies say about one flagged sentence. Never "fixed": we do not know why a sentence went away. */
export const HistoryFixOutcomeSchema = z.enum(["still-there", "removed", "added-after-law", "cant-tell"]);
/** Why we can't tell (only for outcome "cant-tell"). */
export const HistoryFixReasonSchema = z.enum([
  "no-saved-copy", // the Archive never saved this handbook link
  "none-readable", // saved, but every checked copy was a scan, a cut-off file or a page of links
  "never-in-a-readable-copy", // readable copies exist, none has the sentence (they are other versions of the file)
  "other-file", // the only readable copies are of the school's OTHER handbook file (an older year or a landing page), not this link
]);
export const HistoryFixCopySchema = z
  .object({
    date: IsoDay,
    archiveUrl: z.string().url(),
    mark: z.enum(["present", "not present", "could not read"]),
  })
  .strict();
export const HistoryFixRowSchema = z
  .object({
    id: z.string(), // same id as the row in public-data/live/history
    kind: z.enum(["finding", "repealed-rule"]),
    state: z.enum(["CA", "IL"]),
    ruleId: z.string(),
    docId: z.string(),
    page: z.number().int().nullable(),
    quote: z.string(),
    sourceUrl: z.string().url(),
    linkUsed: z.string().url(),
    otherLink: z.boolean(),
    /** Published finding ids that share this sentence in this handbook (empty for repealed-rule rows). */
    findingIds: z.array(z.string()),
    /** The day the law (or the change in the law) took effect. */
    lawStart: IsoDay,
    outcome: HistoryFixOutcomeSchema,
    reason: HistoryFixReasonSchema.nullable(),
    copiesSaved: z.number().int().nonnegative(),
    copiesRead: z.number().int().nonnegative(), // readable copies among the checked ones
    /** First / last readable copy that has the sentence. */
    firstSeen: IsoDay.nullable(),
    lastSeen: IsoDay.nullable(),
    /** removed: date of the first readable copy after the last one that has it, and the sentence is not in it. */
    firstCopyWithout: IsoDay.nullable(),
    /** added-after-law: date of the last readable copy before the first one that has it, and it lacks the sentence. */
    lastCopyWithout: IsoDay.nullable(),
    /** The newest readable copy (the one the outcome rests on). */
    newestReadableDate: IsoDay.nullable(),
    /** Present in a readable copy dated before lawStart. */
    thereBeforeLaw: z.enum(["yes", "no", "no copy before the law"]),
    /** removed: the copy without it is dated on or after lawStart (so it can't be only a change made before the law). */
    changeOnOrAfterLaw: z.boolean().nullable(),
    /** still-there: an older readable copy did not have it (it came and stayed). */
    olderCopyLackedIt: z.boolean(),
    copies: z.array(HistoryFixCopySchema).max(5),
    checkedAt: z.string(),
  })
  .strict()
  .refine((r) => (r.outcome === "cant-tell") === (r.reason !== null), { message: "reason is set exactly when the outcome is cant-tell" });
const OutcomeCounts = z
  .object({
    "still-there": z.number().int().nonnegative(),
    removed: z.number().int().nonnegative(),
    "added-after-law": z.number().int().nonnegative(),
    "cant-tell": z.number().int().nonnegative(),
  })
  .strict();
const ReasonCounts = z
  .object({
    "no-saved-copy": z.number().int().nonnegative(),
    "none-readable": z.number().int().nonnegative(),
    "never-in-a-readable-copy": z.number().int().nonnegative(),
    "other-file": z.number().int().nonnegative(),
  })
  .strict();
export const HistoryFixCountsSchema = z
  .object({
    /** Distinct handbook sentences (finding rows only). */
    rows: OutcomeCounts,
    /** Published clear findings (a row can cover many schools' findings). */
    findings: OutcomeCounts,
    /** Why the "cant-tell" findings can't be told. */
    cantTellFindingsBy: ReasonCounts,
    /** Handbook passages that still print the repealed rule, counted apart. */
    repealedRuleRows: OutcomeCounts,
  })
  .strict();
export const HistoryFixStateSchema = z
  .object({
    state: z.enum(["CA", "IL"]),
    generatedAt: z.string(), // = the time the saved copies were last checked, so a rebuild gives the same file
    counts: HistoryFixCountsSchema,
    /** Published finding id → the row (and its outcome) that answers it. */
    byFinding: z.record(z.string(), z.object({ rowId: z.string(), outcome: HistoryFixOutcomeSchema }).strict()),
    rows: z.array(HistoryFixRowSchema),
  })
  .strict();
export const HistoryFixSummarySchema = z
  .object({
    generatedAt: z.string(),
    counts: HistoryFixCountsSchema,
    byState: z.record(z.enum(["CA", "IL"]), HistoryFixCountsSchema),
    /** States with clear findings but no look-up yet (the time machine covers California and Illinois only). */
    statesNotCovered: z.array(z.string()),
    method: z.string(),
  })
  .strict();
export type HistoryFixOutcome = z.infer<typeof HistoryFixOutcomeSchema>;
export type HistoryFixReason = z.infer<typeof HistoryFixReasonSchema>;
export type HistoryFixRow = z.infer<typeof HistoryFixRowSchema>;
export type HistoryFixCounts = z.infer<typeof HistoryFixCountsSchema>;
export type HistoryFixState = z.infer<typeof HistoryFixStateSchema>;
export type HistoryFixSummary = z.infer<typeof HistoryFixSummarySchema>;
