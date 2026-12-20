import { z } from "zod";

const count = z.number().int().nonnegative().nullable();

export const SuspensionRowSchema = z.strictObject({
  cds: z.string().regex(/^\d{14}$/),
  year: z.string().regex(/^\d{4}-\d{2}$/),
  enrollment: count,
  totalSuspensions: count,
  defianceOnlySuspensions: count,
  defianceOnlySuspensionsPer100: z.number().nonnegative().nullable(),
});

export type SuspensionRow = z.infer<typeof SuspensionRowSchema>;

export const SuspensionFileSchema = z.strictObject({
  source: z.strictObject({
    url: z.url({ protocol: /^https$/ }),
    downloadedOn: z.iso.date(),
  }),
  rows: z.array(SuspensionRowSchema),
});

export type SuspensionFile = z.infer<typeof SuspensionFileSchema>;

/**
 * Same school-year counts, but only for students with disabilities (CDE ReportingCategory "SD"):
 * enrollment, totalSuspensions, defianceOnlySuspensions and the per-100 rate all describe that student group.
 * A hidden ("*") or missing cell is null, never zero.
 */
export const DisabilityFileSchema = z.strictObject({
  source: SuspensionFileSchema.shape.source.extend({ layoutUrl: z.url({ protocol: /^https$/ }) }),
  studentGroup: z.literal("SD"),
  rows: z.array(SuspensionRowSchema),
});

export type DisabilityFile = z.infer<typeof DisabilityFileSchema>;

/** One honest line for /method: what flagged schools reported to the state. Counts of schools only. */
export const SuspensionSummarySchema = z.strictObject({
  year: z.string().regex(/^\d{4}-\d{2}$/),
  source: SuspensionFileSchema.shape.source,
  flaggedSchools: z.number().int().nonnegative(),
  reportedAny: z.number().int().nonnegative(),
  reportedNone: z.number().int().nonnegative(),
  noStateNumber: z.number().int().nonnegative(),
});

export type SuspensionSummary = z.infer<typeof SuspensionSummarySchema>;

/**
 * Students with disabilities, at the same flagged schools. School counts for the first three; the four totals add up
 * only the schools where the state published BOTH the all-students and the disability defiance-only count (and
 * both enrollments). Raw counts, never a rate between groups.
 */
export const DisabilitySummarySchema = z.strictObject({
  year: z.string().regex(/^\d{4}-\d{2}$/),
  source: DisabilityFileSchema.shape.source,
  flaggedSchools: z.number().int().nonnegative(),
  reportedAny: z.number().int().nonnegative(),
  reportedNone: z.number().int().nonnegative(),
  noStateNumber: z.number().int().nonnegative(),
  bothPublishedSchools: z.number().int().nonnegative(),
  disabilityEnrollment: z.number().int().nonnegative(),
  allStudentsEnrollment: z.number().int().nonnegative(),
  disabilityDefianceOnly: z.number().int().nonnegative(),
  allStudentsDefianceOnly: z.number().int().nonnegative(),
});

export type DisabilitySummary = z.infer<typeof DisabilitySummarySchema>;
