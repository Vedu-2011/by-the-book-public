import { quoteInText, sharesRun } from "@/engine/bench/baseline";

// Whole-handbook test, round 3 (job 081b): pure helpers so the picking and scoring rules are tested and frozen.
// Truth comes from two blind AI answer keys; neither system's output is shown to a key.

// ---- Grades -------------------------------------------------------------------------------------------------------------

const GRADE_ORDER = ["PK", "TK", "K", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

/** Position of a grade in PK < TK < K < 1 … 12, or -1 when it is not a grade we know ("UG", "Adult", empty). */
export function gradeIndex(grade: string | null | undefined): number {
  const g = String(grade ?? "").trim().toUpperCase().replace(/^0+(?=\d)/, "");
  return GRADE_ORDER.indexOf(g);
}

/** A school's grade span touches the law's grade span (both ends inclusive). Unknown grades never overlap. */
export function gradesOverlap(low: string | null | undefined, high: string | null | undefined, scopeLow: string, scopeHigh: string): boolean {
  const [a, b, c, d] = [gradeIndex(low), gradeIndex(high), gradeIndex(scopeLow), gradeIndex(scopeHigh)];
  if (a < 0 || b < 0 || c < 0 || d < 0) return false;
  return a <= d && c <= b;
}

/** 16-hex ids in a text: how a file in bench/ names the handbooks and passages it used. */
export function hexIds(text: string): string[] {
  return [...new Set(text.match(/\b[0-9a-f]{16}\b/g) ?? [])];
}

/** Split a total across states in proportion to pool size (largest remainder; never more than a pool holds). */
export function allocate(total: number, pools: Record<string, number>): Record<string, number> {
  const names = Object.keys(pools).sort();
  const sum = names.reduce((n, k) => n + pools[k], 0);
  if (sum === 0) return Object.fromEntries(names.map((k) => [k, 0]));
  const want = Math.min(total, sum);
  const raw = names.map((k) => ({ k, exact: (want * pools[k]) / sum }));
  const out: Record<string, number> = Object.fromEntries(raw.map((r) => [r.k, Math.min(pools[r.k], Math.floor(r.exact))]));
  let left = want - names.reduce((n, k) => n + out[k], 0);
  const order = [...raw].sort((x, y) => (y.exact - Math.floor(y.exact)) - (x.exact - Math.floor(x.exact)) || (x.k < y.k ? -1 : 1));
  while (left > 0) {
    let moved = false;
    for (const r of order) if (left > 0 && out[r.k] < pools[r.k]) { out[r.k] += 1; left -= 1; moved = true; }
    if (!moved) break;
  }
  return out;
}

// ---- Statistics ---------------------------------------------------------------------------------------------------------

export type Rate = { k: number; n: number; rate: number | null; low: number | null; high: number | null };

/** Wilson score interval, 95% by default. n = 0 → no rate. */
export function wilson(k: number, n: number, z = 1.959963984540054): Rate {
  if (n === 0) return { k, n, rate: null, low: null, high: null };
  const p = k / n;
  const z2 = z * z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return { k, n, rate: p, low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

/** Exact two-sided McNemar test: b = only system 1 right, c = only system 2 right. p = 1 when there are no discordant pairs. */
export function mcnemarExact(b: number, c: number): { b: number; c: number; p: number } {
  const n = b + c;
  if (n === 0) return { b, c, p: 1 };
  const k = Math.min(b, c);
  let logC = 0; // log(n choose 0)
  let tail = 0;
  for (let i = 0; i <= k; i += 1) {
    if (i > 0) logC += Math.log(n - i + 1) - Math.log(i);
    tail += Math.exp(logC - n * Math.LN2);
  }
  return { b, c, p: Math.min(1, 2 * tail) };
}

// ---- Answer keys --------------------------------------------------------------------------------------------------------

export type KeyStatus = "conflict" | "unsure";
export type KeyPart = "recess-taken-away" | "other";
export type KeyItem = { page: number | null; status: KeyStatus; part: KeyPart; quote: string };

const KEY_LINE = /page\s*\**\s*:?\s*\**\s*([0-9]+)?[^|]*\|\s*\**\s*label\s*\**\s*:\s*\**\s*([a-z]+)[^|]*\|\s*\**\s*part\s*\**\s*:\s*\**\s*([a-z-]+)[^|]*\|\s*\**\s*quote\s*\**\s*:\s*(.+)$/i;

const stripQuotes = (q: string) => q.trim().replace(/^["'“”‘’`]+/, "").replace(/["'“”‘’`]+$/, "").trim();

/** "PAGE: n | LABEL: conflict|unsure | PART: recess-taken-away|other | QUOTE: …" lines; NONE or anything else → nothing. */
export function parseKeyAnswer(text: string): KeyItem[] {
  const items: KeyItem[] = [];
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const m = KEY_LINE.exec(raw.replace(/^\s*[-*\d.)]*\s*(?=page)/i, ""));
    if (!m) continue;
    const label = m[2].toLowerCase();
    if (label !== "conflict" && label !== "unsure") continue;
    const quote = stripQuotes(m[4]);
    if (!quote) continue;
    items.push({ page: m[1] ? Number(m[1]) : null, status: label, part: m[3].toLowerCase().startsWith("recess") ? "recess-taken-away" : "other", quote });
  }
  return items;
}

/** Two quotes name the same sentence: one holds a 6-word run of the other (either way round). */
export function sameSentence(a: string, b: string): boolean {
  return sharesRun(a, b) || sharesRun(b, a);
}

/**
 * Scope "recess": what By the Book checks (recess taken away as discipline). Conflicts with other parts become "other".
 * Scope "any": every part of the law counts as a conflict.
 */
export type Scope = "recess" | "any";
export type Scoped = { quote: string; page: number | null; status: "conflict" | "other" | "unsure" };

export function scopeItems(items: readonly KeyItem[], scope: Scope): Scoped[] {
  return items.map((i) => ({ quote: i.quote, page: i.page,
    status: i.status === "unsure" ? "unsure" : scope === "any" || i.part === "recess-taken-away" ? "conflict" : "other" }));
}

/**
 * One item per sentence: a key may list a sentence a handbook repeats on several pages, which would count one sentence as
 * several conflicts. Copies with the same label merge (first page kept); copies with different labels become "unsure".
 */
export function mergeRepeats(items: readonly Scoped[]): Scoped[] {
  const out: Scoped[] = [];
  for (const x of items) {
    const i = out.findIndex((y) => sameSentence(x.quote, y.quote));
    if (i === -1) out.push({ ...x });
    else if (out[i]!.status !== x.status) out[i] = { ...out[i]!, status: "unsure" };
  }
  return out;
}

/** The agreed key: a sentence is a conflict (or "other") only when both keys say so; any disagreement becomes "unsure". */
export function agreedItems(a: readonly Scoped[], b: readonly Scoped[]): Scoped[] {
  const out: Scoped[] = a.map((x) => {
    const twin = b.find((y) => sameSentence(x.quote, y.quote));
    return { ...x, status: twin && twin.status === x.status ? x.status : "unsure" };
  });
  for (const y of b) if (!a.some((x) => sameSentence(x.quote, y.quote))) out.push({ ...y, status: "unsure" });
  return out;
}

export type Disagreement = { quote: string; page: number | null; keyA: string; keyB: string };

/** Sentences the two keys label differently (for a person to check; "none" = the key did not list it). */
export function keyDisagreements(a: readonly KeyItem[], b: readonly KeyItem[]): Disagreement[] {
  const label = (i: KeyItem | undefined) => (i ? `${i.status}/${i.part}` : "none");
  const out: Disagreement[] = [];
  for (const x of a) {
    const y = b.find((i) => sameSentence(x.quote, i.quote));
    if (label(x) !== label(y)) out.push({ quote: x.quote, page: x.page, keyA: label(x), keyB: label(y) });
  }
  for (const y of b) if (!a.some((i) => sameSentence(i.quote, y.quote))) out.push({ quote: y.quote, page: y.page, keyA: "none", keyB: label(y) });
  return out;
}

// ---- Scoring ------------------------------------------------------------------------------------------------------------

export type Flag = { page: number | null; quote: string };
export type FlagCall = "right" | "other" | "unsure" | "wrong";

/** A system's flag against a key: right (a conflict), other (a conflict with another part), unsure (key not sure), or wrong. */
export function classifyFlag(flag: Flag, items: readonly Scoped[]): FlagCall {
  const hits = items.filter((i) => sameSentence(flag.quote, i.quote));
  if (hits.some((i) => i.status === "conflict")) return "right";
  if (hits.some((i) => i.status === "other")) return "other";
  if (hits.some((i) => i.status === "unsure")) return "unsure";
  return "wrong";
}

export type DocScore = {
  flags: number; right: number; other: number; unsure: number; wrong: number;
  conflicts: number; caught: boolean[]; positive: boolean; correct: boolean;
};

/** One handbook, one system, one key: flag calls, which key conflicts it caught, and whether the handbook was handled right. */
export function scoreDoc(flags: readonly Flag[], items: readonly Scoped[]): DocScore {
  const calls = flags.map((f) => classifyFlag(f, items));
  const conflicts = items.filter((i) => i.status === "conflict");
  const caught = conflicts.map((c) => flags.some((f) => sameSentence(f.quote, c.quote)));
  const count = (c: FlagCall) => calls.filter((x) => x === c).length;
  const positive = conflicts.length > 0;
  const wrong = count("wrong");
  return { flags: flags.length, right: count("right"), other: count("other"), unsure: count("unsure"), wrong,
    conflicts: conflicts.length, caught, positive, correct: positive ? caught.some(Boolean) : wrong === 0 };
}

export type SystemSummary = {
  precision: Rate; recall: Rate; cleanFlagged: Rate; handbooksCorrect: Rate;
  flags: number; right: number; other: number; unsure: number; wrong: number; misses: number;
  positives: number; negatives: number;
};

/** Totals over handbooks: precision = right / (right + wrong); recall over key conflicts; clean = handbooks with no key conflict. */
export function summarize(docs: readonly DocScore[]): SystemSummary {
  const sum = (f: (d: DocScore) => number) => docs.reduce((n, d) => n + f(d), 0);
  const right = sum((d) => d.right), wrong = sum((d) => d.wrong);
  const conflicts = sum((d) => d.conflicts), caught = sum((d) => d.caught.filter(Boolean).length);
  const negatives = docs.filter((d) => !d.positive);
  return {
    precision: wilson(right, right + wrong), recall: wilson(caught, conflicts),
    cleanFlagged: wilson(negatives.filter((d) => d.wrong > 0).length, negatives.length),
    handbooksCorrect: wilson(docs.filter((d) => d.correct).length, docs.length),
    flags: sum((d) => d.flags), right, other: sum((d) => d.other), unsure: sum((d) => d.unsure), wrong, misses: conflicts - caught,
    positives: docs.length - negatives.length, negatives: negatives.length,
  };
}

/** Paired tests, system 1 vs system 2 on the same handbooks: per handbook (right or not) and per key conflict (caught or not). */
export function pairedTests(one: readonly DocScore[], two: readonly DocScore[]) {
  let hb = 0, hc = 0, ib = 0, ic = 0;
  one.forEach((d, i) => {
    const e = two[i];
    if (d.correct && !e.correct) hb += 1;
    if (!d.correct && e.correct) hc += 1;
    d.caught.forEach((x, j) => { if (x && !e.caught[j]) ib += 1; if (!x && e.caught[j]) ic += 1; });
  });
  return { handbooks: mcnemarExact(hb, hc), conflicts: mcnemarExact(ib, ic) };
}

// ---- Weighting back to the pool -------------------------------------------------------------------------------------------

/** One group the handbooks were picked from: how many it holds, and for each picked handbook whether it conflicts and was caught. */
export type Stratum = { name: string; pool: number; docs: ReadonlyArray<{ positive: boolean; caught: boolean }> };
export type PoolRate = { conflictHandbooks: number; caught: number; missed: number; rate: number | null };

/**
 * Handbooks with a conflict that a system caught, over the whole pool: each picked handbook stands for pool / picked
 * handbooks. The sample held every flagged handbook but few unflagged ones, so the unweighted rate would be too high.
 */
export function poolWeightedCatch(strata: readonly Stratum[]): PoolRate {
  let conflictHandbooks = 0, caught = 0;
  for (const s of strata) {
    if (s.docs.length === 0) {
      if (s.pool > 0) throw new Error(`no handbook was picked from ${s.name}, so it cannot be weighted`);
      continue;
    }
    const weight = s.pool / s.docs.length;
    conflictHandbooks += weight * s.docs.filter((d) => d.positive).length;
    caught += weight * s.docs.filter((d) => d.positive && d.caught).length;
  }
  return { conflictHandbooks, caught, missed: conflictHandbooks - caught, rate: conflictHandbooks > 0 ? caught / conflictHandbooks : null };
}

/** Small seeded random generator (mulberry32), so a rerun prints the same range. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 95% percentile bootstrap range for poolWeightedCatch. Handbooks are redrawn inside each group. A group that was taken
 * whole (picked = pool) has no sampling error, so it stays as it is.
 */
export function poolCatchRange(strata: readonly Stratum[], opts: { draws: number; seed: number }): { low: number; high: number } {
  const random = seededRandom(opts.seed);
  const rates: number[] = [];
  for (let i = 0; i < opts.draws; i += 1) {
    const drawn = strata.map((s) => s.docs.length >= s.pool ? s : { ...s, docs: s.docs.map(() => s.docs[Math.floor(random() * s.docs.length)]!) });
    const { rate } = poolWeightedCatch(drawn);
    if (rate !== null) rates.push(rate);
  }
  if (rates.length === 0) throw new Error("no handbook with a conflict, so there is no rate");
  rates.sort((a, b) => a - b);
  const at = (q: number) => rates[Math.min(rates.length - 1, Math.floor(q * rates.length))]!;
  return { low: at(0.025), high: at(0.975) };
}

/** Quotes copied word for word onto the page they cite. */
export function quotesOnPage(flags: readonly Flag[], pages: ReadonlyArray<{ page: number; text: string }>): number {
  return flags.filter((f) => f.page !== null && quoteInText(f.quote, pages.find((p) => p.page === f.page)?.text ?? "")).length;
}

/** Pages a key reads: pages with any of the words, plus pages either system pointed to (the key is not told which). */
export function candidatePages(pages: ReadonlyArray<{ page: number; text: string }>, words: readonly RegExp[], extra: Iterable<number>): number[] {
  const set = new Set<number>(pages.filter((p) => words.some((w) => w.test(p.text))).map((p) => p.page));
  const known = new Set(pages.map((p) => p.page));
  for (const n of extra) if (known.has(n)) set.add(n);
  return [...set].sort((a, b) => a - b);
}
