// Data contracts for the repealed-law finder (scripts/deadlaw.ts → public-data/live/deadlaw.json).
import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD");

export const CitationSchema = z
  .object({
    id: z.string().min(1),
    state: z.enum(["CA", "IL"]),
    kind: z.enum(["repealed", "renumbered"]),
    oldSection: z.string().min(1),
    /** Case-insensitive regular expressions: the section-number forms, plus (for a repeal) a phrase of the old rule. */
    patterns: z.array(z.string().min(1)).min(1),
    replacedBy: z.string().min(1),
    effectiveDate: day,
    /** File in engine/laws/ that holds the official text this entry is based on. */
    lawFile: z.string().regex(/^[\w.-]+\.md$/),
    sourceUrl: z.string().url(),
    dateRead: day,
  })
  .strict();
export type Citation = z.infer<typeof CitationSchema>;
export const CitationListSchema = z.array(CitationSchema).min(1);

export const DeadlawRowSchema = z
  .object({
    citationId: z.string().min(1),
    state: z.enum(["CA", "IL"]),
    kind: z.enum(["repealed", "renumbered"]),
    handbookId: z.string().regex(/^[0-9a-f]{16}$/),
    title: z.string(),
    /** How many schools the live site attaches this handbook to. */
    schools: z.number().int().positive(),
    page: z.number().int().positive(),
    quote: z.string().min(1),
    /** True when the quote states the old rule; false when the section only appears in a legal-reference list. */
    printsRule: z.boolean(),
    sourceUrl: z.string().min(1),
    /** The day we read the handbook. */
    dateRead: day,
    handbookYear: z.string().nullable(),
    /** True when the handbook's school year starts after the law changed; null when the year is unknown. */
    yearAfterChange: z.boolean().nullable(),
    newerVersionUnread: z.boolean(),
  })
  .strict();
export type DeadlawRow = z.infer<typeof DeadlawRowSchema>;

export const DeadlawTotalSchema = z
  .object({
    citationId: z.string().min(1),
    oldSection: z.string().min(1),
    kind: z.enum(["repealed", "renumbered"]),
    replacedBy: z.string().min(1),
    effectiveDate: day,
    lawUrl: z.string().url(),
    handbooksScanned: z.number().int().nonnegative(),
    handbooks: z.number().int().nonnegative(),
    schools: z.number().int().nonnegative(),
    /** Same counts, only handbooks whose quote states the old rule (not only a legal-reference list). */
    handbooksPrintingRule: z.number().int().nonnegative(),
    schoolsPrintingRule: z.number().int().nonnegative(),
    /** Same counts, only handbooks whose school year starts after the law changed. */
    handbooksYearAfterChange: z.number().int().nonnegative(),
    schoolsYearAfterChange: z.number().int().nonnegative(),
  })
  .strict();

export const DeadlawOutputSchema = z
  .object({
    generatedAt: z.string().datetime(),
    totals: z.array(DeadlawTotalSchema),
    rows: z.array(DeadlawRowSchema),
  })
  .strict();
export type DeadlawOutput = z.infer<typeof DeadlawOutputSchema>;
