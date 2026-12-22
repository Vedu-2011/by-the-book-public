// What the engine called on EVERY passage it read, law by law (public-data/live/calls.json, written by scripts/calls.ts).
// A precision number alone hides how often the engine said "can't tell"; this file shows that next to it.
// Pure functions only: the file read is in lib/ui/data.ts.
import { z } from "zod";

/** The engine's final label for one passage (bench-predictions.jsonl) and the AI reader's own verdict (recordings). */
export type Prediction = "clear" | "possible" | "none";
export type ReaderVerdict = "conflict" | "no_conflict" | "unclear" | null;

export type CallBucket = "clear" | "possible" | "cantTell" | "none";

/**
 * One passage into one of four buckets that never overlap:
 * - clear: the reader saw a conflict and every code check passed (the only label that becomes a finding);
 * - possible: the reader saw a conflict but a code check turned it into "worth a look";
 * - cantTell: the reader itself said it can't tell (shown as "worth a look" only when the checks pass, never as a finding);
 * - none: everything else (no conflict, or the checks dropped it).
 */
export function bucketCall(prediction: Prediction, verdict: ReaderVerdict): CallBucket {
  if (prediction === "clear") return "clear";
  if (verdict === "unclear") return "cantTell";
  if (prediction === "possible") return "possible";
  return "none";
}

export const CallsLawSchema = z.object({
  ruleId: z.string(),
  state: z.string(),
  read: z.number().int().nonnegative(),
  clear: z.number().int().nonnegative(),
  possible: z.number().int().nonnegative(),
  cantTell: z.number().int().nonnegative(),
  /** Of the can't-tell passages, how many still passed the checks and are shown as "worth a look". */
  cantTellShown: z.number().int().nonnegative(),
  none: z.number().int().nonnegative(),
  /** Passages with a saved label but no saved reader answer (counted in none). */
  noSavedAnswer: z.number().int().nonnegative(),
});
export type CallsLaw = z.infer<typeof CallsLawSchema>;

export const CallsFileSchema = z.object({
  generatedAt: z.string(),
  basis: z.string(),
  laws: z.array(CallsLawSchema),
});
export type CallsFile = z.infer<typeof CallsFileSchema>;

/** Count the buckets for one law. */
export function countCalls(
  ruleId: string,
  state: string,
  rows: readonly { prediction: Prediction; verdict: ReaderVerdict }[],
): CallsLaw {
  const out: CallsLaw = { ruleId, state, read: 0, clear: 0, possible: 0, cantTell: 0, cantTellShown: 0, none: 0, noSavedAnswer: 0 };
  for (const row of rows) {
    const bucket = bucketCall(row.prediction, row.verdict);
    out.read += 1;
    out[bucket] += 1;
    if (bucket === "cantTell" && row.prediction === "possible") out.cantTellShown += 1;
    if (row.verdict === null) out.noSavedAnswer += 1;
  }
  return out;
}

/** Share of the passages read, 0–1 (0 when nothing was read). */
export function share(part: number, read: number): number {
  return read > 0 ? part / read : 0;
}
