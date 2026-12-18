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

export const SuspensionFileSchema = z.strictObject({
  source: z.strictObject({
    url: z.url({ protocol: /^https$/ }),
    downloadedOn: z.iso.date(),
  }),
  rows: z.array(SuspensionRowSchema),
});

export type SuspensionFile = z.infer<typeof SuspensionFileSchema>;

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
