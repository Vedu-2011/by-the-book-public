// What /method shows about the accuracy test, read from public-data/live/bench.json (written by scripts/bench.ts).
// The shape is read loosely on purpose: the engine lane owns that file and adds keys over time; we only need these.
import { z } from "zod";

const ClearScore = z.object({
  predicted: z.number(),
  truePositive: z.number(),
  precision: z.number().nullable(),
});
const GroupScore = z.object({ decided: z.number(), clear: ClearScore });

export const BenchFileSchema = z.object({
  benchmarked: z.boolean(),
  publicWording: z.string().nullable().optional(),
  split: z.object({ dev: z.number(), frozen: z.number() }),
  keys: z.array(
    z.object({
      id: z.string(),
      kind: z.string(),
      labeled: z.number(),
      /** Did whoever made this key label it without seeing the engine's answers? */
      blind: z.boolean().optional(),
      /** One person ("Vedhanth"), or several labelers with how many passages each ("Codex (blind)": 100). */
      labeler: z.string().optional(),
      labelers: z.record(z.string(), z.number()).optional(),
    }),
  ),
  /** The pass rule and whether this test passed it (the defiance file says passed: false until it does). */
  gate: z.object({ passed: z.boolean() }).optional(),
  scores: z.record(z.string(), z.object({ dev: GroupScore, frozen: GroupScore }).partial()),
});
export type BenchFile = z.infer<typeof BenchFileSchema>;

export interface BenchRow {
  keyId: string;
  /** "person" or "ai" */
  kind: string;
  /** Which passages these numbers are on. */
  group: "frozen" | "dev";
  decided: number;
  clearPredicted: number;
  clearRight: number;
  precision: number | null;
}

/** One row per answer key: the hidden (frozen) set when that key labelled it, else the practice set. */
export function benchRows(bench: BenchFile): BenchRow[] {
  return bench.keys.flatMap((key) => {
    const scores = bench.scores[key.id];
    if (!scores) return [];
    const group = scores.frozen && scores.frozen.decided > 0 ? "frozen" : "dev";
    const score = scores[group];
    if (!score || score.decided === 0) return [];
    return [
      {
        keyId: key.id,
        kind: key.kind,
        group,
        decided: score.decided,
        clearPredicted: score.clear.predicted,
        clearRight: score.clear.truePositive,
        precision: score.clear.precision,
      },
    ];
  });
}

/** Who made one answer key, as written in the file (the engine writes these in English). */
export function keyMakers(bench: BenchFile, keyId: string): { who: string; count: number | null }[] {
  const key = bench.keys.find((k) => k.id === keyId);
  if (!key) return [];
  if (key.labelers) return Object.entries(key.labelers).map(([who, count]) => ({ who, count }));
  return key.labeler ? [{ who: key.labeler, count: null }] : [];
}

/** Tests at or under this size get a plain-words range next to their count on /method. */
export const SMALL_TEST = 50;

/**
 * The 95% Wilson score range for k out of n: how high or low the true rate could still be, given a test this small.
 * 22 of 22 → as low as 85%; 20 of 21 → 77%; 0 of 10 → up to about 28%.
 */
export function wilsonRange(k: number, n: number): { low: number; high: number } | null {
  if (n <= 0 || k < 0 || k > n) return null;
  const z = 1.96;
  const p = k / n;
  const z2 = z * z;
  const centre = p + z2 / (2 * n);
  const spread = z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  const denom = 1 + z2 / n;
  return { low: Math.max(0, (centre - spread) / denom), high: Math.min(1, (centre + spread) / denom) };
}

/** "79–96%": the 95% Wilson range in one short piece, for a sentence that already says "95% range". Empty when there is no range. */
export function shortRange(k: number, n: number): string {
  const r = wilsonRange(k, n);
  return r ? `${Math.round(r.low * 100)}–${Math.round(r.high * 100)}%` : "";
}

/** A whole percent for a range end ("85%"): these are rough by nature, so no decimals. */
export function roundPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** "95%" from 0.95; one decimal only when it matters ("97.5%"). */
export function formatPercent(value: number): string {
  const pct = Math.round(value * 1000) / 10;
  return `${Number.isInteger(pct) ? pct.toFixed(0) : pct.toFixed(1)}%`;
}
