// The census check (prompts/census-claude-d.md): pure helpers for building the blind set and scoring two readers.
// No file or network access here, so every piece is tested on made-up rows (tests/bench/census/census.test.ts).

export type RowKind = "clear" | "possible" | "none";
export type Answer = "conflict" | "no conflict" | "cannot tell";
export const ANSWERS: readonly Answer[] = ["conflict", "no conflict", "cannot tell"];

/** One passage in the set, before it gets its blind id. */
export type Candidate = {
  kind: RowKind;
  state: "CA" | "IL";
  rule: string;
  docId: string;
  page: number;
  passageId: string;
  text: string;
  grades: string;
  schoolYear: string;
  url: string;
  findingIds: string[];
  inBench: boolean;
  /** Every passage this row stands for, when near-identical passages were merged into it. */
  mergedPassageIds?: string[];
};

/** A seeded random number generator (mulberry32): the same seed always gives the same set. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates on a copy. */
export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// US numbers: (555) 555-5555 · 555-555-5555 · 555.555.5555 · 555 555 5555, with an optional leading 1.
const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\b\d{3}[\s.-])\d{3}[\s.-]\d{4}\b/g;

/** Masks e-mail addresses and phone numbers in passage text. */
export function maskContacts(text: string): string {
  return text.replace(EMAIL, "[email]").replace(PHONE, "[phone]");
}

/** Lowercase letters and digits only, entities decoded: for "does this passage hold the quote". */
export function looseText(text: string): string {
  return text
    .replace(/&rsquo;|&lsquo;|&#39;|&apos;|[’‘]/g, "'")
    .replace(/&ldquo;|&rdquo;|&quot;|[“”]/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const NEAR = 0.6;
const tokens = (text: string) => new Set(looseText(text).split(" ").filter(Boolean));

/** Two passages share most of their words (token overlap at least 60%): a reader would see the same text twice. */
export function nearSame(a: string, b: string): boolean {
  const x = tokens(a);
  const y = tokens(b);
  let both = 0;
  for (const t of x) if (y.has(t)) both += 1;
  const either = x.size + y.size - both;
  return either > 0 && both / either >= NEAR;
}

/** Clear rows with nearly the same words become one row (their findings and passage ids together). */
export function mergeNear(rows: readonly Candidate[]): Candidate[] {
  const out: Candidate[] = [];
  for (const r of rows) {
    const i = out.findIndex((o) => o.state === r.state && o.rule === r.rule && nearSame(o.text, r.text));
    if (i === -1) { out.push({ ...r, mergedPassageIds: [r.passageId] }); continue; }
    const o = out[i];
    out[i] = { ...o, findingIds: [...o.findingIds, ...r.findingIds], inBench: o.inBench || r.inBench, mergedPassageIds: [...(o.mergedPassageIds ?? [o.passageId]), r.passageId] };
  }
  return out;
}

/**
 * The other rows for one state and rule: `want` passages, half from the engine's possible rows (as far as they go)
 * and the rest from its none rows; if one pool runs short the other fills in. A candidate is skipped when it sits on
 * the same page as a row already in the set, or nearly repeats one, so no reader sees one passage twice.
 */
export function drawOthers(possible: readonly Candidate[], none: readonly Candidate[], want: number, random: () => number, already: readonly Candidate[] = []): Candidate[] {
  const chosen: Candidate[] = [];
  const clashes = (c: Candidate) => [...already, ...chosen].some((o) => (o.docId === c.docId && o.page === c.page) || nearSame(o.text, c.text));
  const take = (pool: readonly Candidate[], limit: number) => {
    let taken = 0;
    for (const c of pool) {
      if (taken >= limit) break;
      if (chosen.includes(c) || clashes(c)) continue;
      chosen.push(c);
      taken += 1;
    }
  };
  const p = shuffled(possible, random);
  const n = shuffled(none, random);
  take(p, Math.ceil(want / 2));
  take(n, want - chosen.length);
  take(p, want - chosen.length);
  return chosen;
}

/** Blind ids: random, unique, and unrelated to order or kind. */
export function blindIds(count: number, random: () => number): string[] {
  const ids = new Set<string>();
  while (ids.size < count) ids.add(`c${Math.floor(random() * 36 ** 5).toString(36).padStart(5, "0")}`);
  return [...ids];
}

function csvCell(value: string | number): string {
  const s = String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: readonly string[], rows: readonly (readonly (string | number)[])[]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n") + "\n";
}

/** RFC 4180 CSV (quoted cells, doubled quotes, newlines inside quotes) into objects keyed by the header. */
export function parseCsv(source: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), r[i] ?? ""])));
}

const TEXT_KEYS = new Set(["text", "passage_text", "passageText", "passage"]);

/** Passage texts held by one bench file (CSV columns or JSON fields named text, passage_text, passageText, passage). */
export function benchTextsFrom(fileName: string, source: string): string[] {
  if (fileName.endsWith(".csv")) {
    return parseCsv(source).flatMap((row) => Object.entries(row).filter(([k, v]) => TEXT_KEYS.has(k) && v.trim()).map(([, v]) => v));
  }
  const out: string[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        if (TEXT_KEYS.has(k) && typeof v === "string" && v.trim()) out.push(v);
        else visit(v);
      }
    }
  };
  const docs = fileName.endsWith(".jsonl") ? source.split("\n").filter((l) => l.trim()) : [source];
  for (const doc of docs) {
    try { visit(JSON.parse(doc)); } catch { /* not JSON: no texts */ }
  }
  return out;
}

/** "docId:page" for every bench row that names both (CSV columns or JSON fields docId and page). */
export function benchPagesFrom(fileName: string, source: string): string[] {
  const pick = (o: Record<string, unknown>) => (o.docId && o.page !== undefined && o.page !== "" ? [`${String(o.docId)}:${Number(o.page)}`] : []);
  if (fileName.endsWith(".csv")) return parseCsv(source).flatMap(pick);
  const out: string[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") {
      out.push(...pick(value as Record<string, unknown>));
      Object.values(value).forEach(visit);
    }
  };
  const docs = fileName.endsWith(".jsonl") ? source.split("\n").filter((l) => l.trim()) : [source];
  for (const doc of docs) {
    try { visit(JSON.parse(doc)); } catch { /* not JSON: no pages */ }
  }
  return out;
}

/** "conflict", "Conflict", "no-conflict", "cannot tell from these words" → one of the three answers, or null. */
export function normalizeAnswer(raw: string): Answer | null {
  const a = raw.trim().toLowerCase().replace(/[-_]/g, " ");
  if (a === "conflict") return "conflict";
  if (a === "no conflict" || a === "not") return "no conflict";
  if (a.startsWith("cannot tell") || a === "unclear") return "cannot tell";
  return null;
}

/** One reader's answers; refuses a file with a bad answer, a repeated id or an id that is not in the set. */
export function labelsFromRows(rows: readonly Record<string, string>[], keyIds: ReadonlySet<string>, name: string): Map<string, Answer> {
  const out = new Map<string, Answer>();
  for (const row of rows) {
    const id = (row.id ?? "").trim();
    const answer = normalizeAnswer(row.answer ?? row.label ?? "");
    if (!id || !answer) throw new Error(`${name}: a row has no id or a bad answer: ${JSON.stringify(row).slice(0, 120)}`);
    if (!keyIds.has(id)) throw new Error(`${name}: id ${id} is not in the census set`);
    if (out.has(id)) throw new Error(`${name}: id ${id} is answered twice`);
    out.set(id, answer);
  }
  return out;
}

/** Cohen's kappa for two readers over the same rows (three answers). null when there are no rows. */
export function cohensKappa(pairs: readonly (readonly [Answer, Answer])[]): number | null {
  if (pairs.length === 0) return null;
  const n = pairs.length;
  const agree = pairs.filter(([a, b]) => a === b).length / n;
  const expected = ANSWERS.reduce((sum, ans) => {
    const pa = pairs.filter(([a]) => a === ans).length / n;
    const pb = pairs.filter(([, b]) => b === ans).length / n;
    return sum + pa * pb;
  }, 0);
  if (expected === 1) return 1;
  return (agree - expected) / (1 - expected);
}

export type KeyRow = { id: string; kind: RowKind; state: string; rule: string; findingIds: string[] };
export type ScoreRow = {
  state: string;
  rule: string;
  kind: RowKind;
  rows: number;
  findings: number;
  bothConflict: number;
  oneConflict: number;
  neitherConflict: number;
  anyCannotTell: number;
  agreement: number | null;
  kappa: number | null;
};

/** Per state, rule and engine kind: how the two blind readers answered. Rows missing from either file are skipped. */
export function score(key: readonly KeyRow[], readerA: ReadonlyMap<string, Answer>, readerB: ReadonlyMap<string, Answer>): { table: ScoreRow[]; missing: string[] } {
  const missing = key.filter((k) => !readerA.has(k.id) || !readerB.has(k.id)).map((k) => k.id);
  const groups = new Map<string, KeyRow[]>();
  for (const k of key) {
    if (!readerA.has(k.id) || !readerB.has(k.id)) continue;
    const g = `${k.state}\0${k.rule}\0${k.kind}`;
    groups.set(g, [...(groups.get(g) ?? []), k]);
  }
  const order: RowKind[] = ["clear", "possible", "none"];
  const table = [...groups.entries()].map(([g, rows]): ScoreRow => {
    const [state, rule, kind] = g.split("\0") as [string, string, RowKind];
    const pairs = rows.map((k) => [readerA.get(k.id)!, readerB.get(k.id)!] as const);
    const conflicts = pairs.map(([a, b]) => Number(a === "conflict") + Number(b === "conflict"));
    return {
      state, rule, kind,
      rows: rows.length,
      findings: rows.reduce((s, k) => s + k.findingIds.length, 0),
      bothConflict: conflicts.filter((c) => c === 2).length,
      oneConflict: conflicts.filter((c) => c === 1).length,
      neitherConflict: conflicts.filter((c) => c === 0).length,
      anyCannotTell: pairs.filter(([a, b]) => a === "cannot tell" || b === "cannot tell").length,
      agreement: pairs.length ? pairs.filter(([a, b]) => a === b).length / pairs.length : null,
      kappa: cohensKappa(pairs),
    };
  });
  table.sort((x, y) => x.state.localeCompare(y.state) || x.rule.localeCompare(y.rule) || order.indexOf(x.kind) - order.indexOf(y.kind));
  return { table, missing };
}

// ---- Four ways of deciding (prompts/census-2-claude-d.md step 2) ----

/** One way of deciding: the call (clear / possible / none) it made on each census row it ran on. */
export type Decider = { name: string; calls: ReadonlyMap<string, RowKind> };

/** "clear", "Possible", "NONE" → a kind; anything else → null. */
export function normalizeKind(raw: unknown): RowKind | null {
  const k = String(raw ?? "").trim().toLowerCase();
  return k === "clear" || k === "possible" || k === "none" ? k : null;
}

/**
 * A logic check's saved answers (bench/census/live/logic-v1.jsonl, logic-v2.jsonl: one JSON object per line with `id` and
 * `answer`). A row the check did not run on ("not run", "error", or missing) is left out. Refuses a repeated id, an id that
 * is not in the set, or an answer that is none of clear / possible / none / not run / error.
 */
export function decisionsFromJsonl(source: string, keyIds: ReadonlySet<string>, name: string): Map<string, RowKind> {
  const out = new Map<string, RowKind>();
  const seen = new Set<string>();
  source.split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    let row: { id?: unknown; answer?: unknown };
    try { row = JSON.parse(line) as typeof row; } catch { throw new Error(`${name}: line ${i + 1} is not JSON`); }
    const id = String(row.id ?? "").trim();
    if (!id) throw new Error(`${name}: line ${i + 1} has no id`);
    if (!keyIds.has(id)) throw new Error(`${name}: id ${id} is not in the census set`);
    if (seen.has(id)) throw new Error(`${name}: id ${id} is answered twice`);
    seen.add(id);
    const kind = normalizeKind(row.answer);
    if (kind) { out.set(id, kind); return; }
    const raw = String(row.answer ?? "").trim().toLowerCase();
    if (raw !== "not run" && raw !== "error") throw new Error(`${name}: id ${id} has a bad answer ${JSON.stringify(row.answer)}`);
  });
  return out;
}

/** The BOTH rule (public-data/live/logic/consensus.json): clear = both clear; possible = one clear or both possible; else none. */
export function bothRule(today: RowKind, logic: RowKind): RowKind {
  if (today === "clear" && logic === "clear") return "clear";
  if (today === "clear" || logic === "clear" || (today === "possible" && logic === "possible")) return "possible";
  return "none";
}

/** The BOTH rule on every row where both today's decision and the logic check have a call. */
export function bothDecider(name: string, today: Decider, logic: Decider): Decider {
  const calls = new Map<string, RowKind>();
  for (const [id, t] of today.calls) {
    const l = logic.calls.get(id);
    if (l) calls.set(id, bothRule(t, l));
  }
  return { name, calls };
}

export type DeciderRow = {
  decider: string;
  state: string;
  rule: string;
  /** Rows this way of deciding ran on (and both readers answered). */
  rowsRun: number;
  clearCalls: number;
  /** Published findings behind its clear rows (today's key: the findings each row covers). */
  clearFindings: number;
  bothConflict: number;
  oneConflict: number;
  neitherConflict: number;
  anyCannotTell: number;
  /** Rows it did not call clear where both readers say conflict. */
  missedBoth: number;
  /** Rows it did not call clear where exactly one reader says conflict. */
  missedOne: number;
};

/** Per way of deciding, state and rule: how both blind readers answered its clear calls, and what it missed. */
export function scoreDeciders(key: readonly KeyRow[], deciders: readonly Decider[], readerA: ReadonlyMap<string, Answer>, readerB: ReadonlyMap<string, Answer>): DeciderRow[] {
  const strata = [...new Set(key.map((k) => `${k.state}\0${k.rule}`))].sort();
  return deciders.flatMap((d) => strata.map((st): DeciderRow => {
    const [state, rule] = st.split("\0") as [string, string];
    const run = key.filter((k) => `${k.state}\0${k.rule}` === st && d.calls.has(k.id) && readerA.has(k.id) && readerB.has(k.id));
    const conflicts = (k: KeyRow) => Number(readerA.get(k.id) === "conflict") + Number(readerB.get(k.id) === "conflict");
    const clear = run.filter((k) => d.calls.get(k.id) === "clear");
    const notClear = run.filter((k) => d.calls.get(k.id) !== "clear");
    return {
      decider: d.name, state, rule,
      rowsRun: run.length,
      clearCalls: clear.length,
      clearFindings: clear.reduce((s, k) => s + k.findingIds.length, 0),
      bothConflict: clear.filter((k) => conflicts(k) === 2).length,
      oneConflict: clear.filter((k) => conflicts(k) === 1).length,
      neitherConflict: clear.filter((k) => conflicts(k) === 0).length,
      anyCannotTell: clear.filter((k) => readerA.get(k.id) === "cannot tell" || readerB.get(k.id) === "cannot tell").length,
      missedBoth: notClear.filter((k) => conflicts(k) === 2).length,
      missedOne: notClear.filter((k) => conflicts(k) === 1).length,
    };
  }));
}

/** Today's clear rows that did NOT get "conflict" from both readers (for docs/CENSUS.md). */
export function unconfirmedClear(key: readonly KeyRow[], readerA: ReadonlyMap<string, Answer>, readerB: ReadonlyMap<string, Answer>): KeyRow[] {
  return key.filter((k) => k.kind === "clear" && readerA.has(k.id) && readerB.has(k.id) && !(readerA.get(k.id) === "conflict" && readerB.get(k.id) === "conflict"));
}

/**
 * Today's decision for a state set made outside this script (bench/census/mn, ok: Codex's sets have no key file). A row is
 * matched to the saved findings by handbook link and page; clear if any finding there is clear, possible if any is
 * possible, else none. Every row's handbook must be in `readLinks` (the documents the engine read).
 */
export function keyFromFindings(
  rows: readonly { id: string; link: string; page: string }[],
  findings: readonly { id: string; sourceUrl: string; page: number; level: string; ruleId: string }[],
  state: string, rule: string,
  readLinks: ReadonlySet<string>,
): KeyRow[] {
  // "none" must mean "the engine read this handbook and found nothing here", never "no saved result": refuse a row whose
  // handbook is not among the documents the engine read.
  const unread = rows.filter((r) => !readLinks.has(r.link));
  if (unread.length) throw new Error(`${state}: ${unread.length} census row(s) link a handbook with no saved engine read (first: ${unread[0].id} ${unread[0].link})`);
  return rows.map((r) => {
    const here = findings.filter((f) => f.ruleId === rule && f.sourceUrl === r.link && String(f.page) === r.page.trim());
    const clear = here.filter((f) => f.level === "clear");
    const possible = here.filter((f) => f.level === "possible");
    const kind: RowKind = clear.length ? "clear" : possible.length ? "possible" : "none";
    return { id: r.id, kind, state, rule, findingIds: (clear.length ? clear : []).map((f) => f.id) };
  });
}
