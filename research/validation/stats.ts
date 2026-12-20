// Small, dependency-free statistics for the validation table. Every function is pure; validate.ts feeds them our files.

export interface Interval { low: number; high: number }

/** Wilson score interval for a proportion `successes / total` (95% by default). null when total is 0. */
export function wilson(successes: number, total: number, z = 1.959964): Interval | null {
  if (total <= 0) return null;
  const p = successes / total;
  const z2 = z * z;
  const centre = (p + z2 / (2 * total)) / (1 + z2 / total);
  const half = (z / (1 + z2 / total)) * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total));
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

/** Cohen's kappa for two readers over the same rows. null when there are no rows. 1 when chance agreement is already 1. */
export function kappa(pairs: readonly (readonly [string, string])[]): number | null {
  if (pairs.length === 0) return null;
  const n = pairs.length;
  const labels = [...new Set(pairs.flatMap(([a, b]) => [a, b]))];
  const observed = pairs.filter(([a, b]) => a === b).length / n;
  const expected = labels.reduce((sum, l) => sum + (pairs.filter(([a]) => a === l).length / n) * (pairs.filter(([, b]) => b === l).length / n), 0);
  return expected === 1 ? 1 : (observed - expected) / (1 - expected);
}

export const round = (value: number | null, places = 3): number | null => (value === null ? null : Number(value.toFixed(places)));
