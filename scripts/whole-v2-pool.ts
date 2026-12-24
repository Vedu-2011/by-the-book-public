import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { poolCatchRange, poolWeightedCatch, sameSentence, type FlagCall, type Scoped, type Stratum } from "@/engine/bench/whole-v2";

// Job btbx1 500 ($0, saved answers only): the catch rate weighted back to the pool the 100 handbooks were drawn from. The test
// took all 23 handbooks By the Book had flagged but only 77 of the 417 it had left clear, so conflicts it missed are
// under-counted in the plain total. This counts handbooks, not sentences; 28 of 44 sentences stays the measured result.

const OUT = join(process.cwd(), "data/bench/whole-handbook-v2");
export const POOL_FILE = join(OUT, "pool-rate.json");
export const DRAWS = 20_000;
export const BOOTSTRAP_SEED = 20261223;

type System = "by-the-book" | "plain-ai";
type DetailFlag = { page: number | null; quote: string; call: FlagCall };
type Detail = { docId: string; state: string; stratum: "known" | "clean"; agreedRecess: Scoped[] } & Record<System, DetailFlag[]>;
type Pools = Record<string, { known: number; clean: number }>;

export type SystemPoolRate = { conflictHandbooks: number; caught: number; missed: number; rate: number };
export type RangedPoolRate = SystemPoolRate & { low: number; high: number };
export type PoolFile = {
  pool: { total: number; byState: Pools }; draws: number; bootstrapSeed: number;
  groups: Array<{ name: string; pool: number; picked: number; conflictHandbooks: number; caught: Record<System, number> }>;
  byTheBook: RangedPoolRate;
  /** No range: plain AI missed nothing in the two groups that were sampled, so redrawing them would give a range that is falsely narrow. */
  plainAi: SystemPoolRate;
};

/** The four groups (state x flagged or left clear) with, per handbook, whether both keys found a conflict and the system flagged one. */
export function strataOf(details: readonly Detail[], pools: Pools, system: System): Stratum[] {
  return Object.keys(pools).sort().flatMap((state) => (["known", "clean"] as const).map((stratum) => ({
    name: `${state} ${stratum}`, pool: pools[state]![stratum],
    docs: details.filter((d) => d.state === state && d.stratum === stratum).map((d) => {
      const conflicts = d.agreedRecess.filter((i) => i.status === "conflict");
      return { positive: conflicts.length > 0, caught: conflicts.some((c) => d[system].some((f) => sameSentence(f.quote, c.quote))) };
    }),
  })));
}

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

export function poolRates(details: readonly Detail[], pools: Pools): PoolFile {
  const strata = { "by-the-book": strataOf(details, pools, "by-the-book"), "plain-ai": strataOf(details, pools, "plain-ai") };
  const rateOf = (s: Stratum[]): SystemPoolRate => {
    const r = poolWeightedCatch(s);
    if (r.rate === null) throw new Error("no handbook with a conflict, so there is no rate");
    return { conflictHandbooks: round(r.conflictHandbooks, 1), caught: round(r.caught, 1), missed: round(r.missed, 1), rate: round(r.rate, 4) };
  };
  const range = poolCatchRange(strata["by-the-book"], { draws: DRAWS, seed: BOOTSTRAP_SEED });
  const caughtIn = (s: Stratum) => s.docs.filter((d) => d.positive && d.caught).length;
  return {
    pool: { total: Object.values(pools).reduce((n, p) => n + p.known + p.clean, 0), byState: pools }, draws: DRAWS, bootstrapSeed: BOOTSTRAP_SEED,
    groups: strata["by-the-book"].map((s, i) => ({ name: s.name, pool: s.pool, picked: s.docs.length, conflictHandbooks: s.docs.filter((d) => d.positive).length,
      caught: { "by-the-book": caughtIn(s), "plain-ai": caughtIn(strata["plain-ai"][i]!) } })),
    byTheBook: { ...rateOf(strata["by-the-book"]), low: round(range.low, 4), high: round(range.high, 4) }, plainAi: rateOf(strata["plain-ai"]),
  };
}

/** What both write-ups say about it, in plain words. */
export function poolSentence(f: PoolFile): string {
  const { byTheBook: b, plainAi: p } = f;
  const pct = (n: number) => Math.round(n * 100);
  const clean = f.groups.filter((g) => g.name.endsWith("clean"));
  const sum = (k: "pool" | "picked") => clean.reduce((n, g) => n + g[k], 0);
  const cleanConflicts = clean.reduce((n, g) => n + g.conflictHandbooks, 0);
  return `The script drew the 100 from a pool of ${f.pool.total}: every handbook there that By the Book had flagged, but only ${sum("picked")} of the ${sum("pool")} where it had found nothing. Weighted back to the whole pool, By the Book caught about ${Math.round(b.caught)} of an estimated ${Math.round(b.conflictHandbooks)} handbooks with a conflict (${pct(b.rate)}%, 95% range ${pct(b.low)}–${pct(b.high)}%) and plain AI about ${Math.round(p.caught)}. That is a rough estimate, because it rests on ${cleanConflicts} handbooks with a conflict in the group where it had found nothing.`;
}

export async function computePoolFile(): Promise<PoolFile> {
  const read = async (name: string) => JSON.parse(await readFile(join(OUT, name), "utf8"));
  const picked = await read("picked.json") as { pools: Pools };
  const pools = Object.fromEntries(Object.entries(picked.pools).map(([state, p]) => [state, { known: p.known, clean: p.clean }]));
  return poolRates(await read("details.json") as Detail[], pools);
}

export async function pool() {
  const file = await computePoolFile();
  await writeFile(POOL_FILE, `${JSON.stringify(file, null, 2)}\n`, "utf8");
  for (const g of file.groups) console.log(`${g.name.padEnd(9)} pool ${g.pool} · picked ${g.picked} · with a conflict ${g.conflictHandbooks} · caught: By the Book ${g.caught["by-the-book"]}, plain AI ${g.caught["plain-ai"]}`);
  const { byTheBook: b, plainAi: p } = file;
  console.log(`By the Book: about ${Math.round(b.caught)} of ${Math.round(b.conflictHandbooks)} conflict handbooks in the ${file.pool.total}-handbook pool = ${Math.round(b.rate * 100)}% (95% bootstrap range ${Math.round(b.low * 100)}–${Math.round(b.high * 100)}%, ${file.draws} draws)`);
  console.log(`plain AI: about ${Math.round(p.caught)} of ${Math.round(p.conflictHandbooks)} (no range, see scripts/whole-v2-pool.ts)`);
}
