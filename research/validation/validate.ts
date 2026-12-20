// Recomputes the validation table from files in this repository. No AI, no network, $0.
//   npx tsx research/validation/validate.ts          → writes public-data/research/validation.json (+ prints a summary)
// Sources: the three published accuracy files (public-data/live/bench*.json, scored by scripts/bench.ts), the two blind
// census readers' labels (bench/census/*/labels-*.csv), the AI answer keys of each bench (bench/**/labels-*.csv), the
// trap cases (public-data/live/trap.json), and the verdict tables of the hand-checks (docs/HANDCHECK-*.md).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { kappa, round, wilson } from "./stats";

const ROOT = process.cwd();
const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8");
const json = <T>(rel: string) => JSON.parse(read(rel)) as T;

/** Reads our own CSV files (quoted cells, doubled quotes, newlines inside quotes). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

type Counts = { conflict: number; not: number; unclear: number };
type Matrix = { clear: Counts; possible: Counts; none: Counts };
interface BenchScore { labeled: number; decided: number; unclear: number; conflicts: number; matrix: Matrix }
interface BenchFile { rule: string; date: string; scores: Record<string, Record<string, BenchScore>>; keys: { id: string; kind: string; blind?: boolean | null; labeler?: string }[] }

const pct = (n: number | null) => (n === null ? null : round(n));
const ci = (successes: number, total: number) => {
  const w = wilson(successes, total);
  return w ? { low: round(w.low), high: round(w.high) } : null;
};

export interface EngineRow {
  rule: string; key: string; keyKind: string; blind: boolean | null; set: string;
  labeled: number; decided: number; cannotTell: number; cannotTellRate: number | null;
  clearDecided: number; clearCorrect: number; clearPrecision: number | null; clearPrecisionCi: { low: number | null; high: number | null } | null;
  conflictsInKey: number; clearRecall: number | null; clearOrPossibleRecall: number | null;
}

/** One row per (accuracy file, answer key): how the engine's "clear" calls fared on the passages that key labelled. */
export function engineRows(file: BenchFile, set: "frozen" | "all"): EngineRow[] {
  const out: EngineRow[] = [];
  for (const [keyId, sets] of Object.entries(file.scores)) {
    const s = sets[set];
    if (!s || s.labeled === 0) continue;
    const key = file.keys.find((k) => k.id === keyId);
    const clearDecided = s.matrix.clear.conflict + s.matrix.clear.not;
    const possibleHit = s.matrix.possible.conflict;
    out.push({
      rule: file.rule, key: keyId, keyKind: key?.kind ?? "ai", blind: key?.blind ?? null, set,
      labeled: s.labeled, decided: s.decided, cannotTell: s.unclear, cannotTellRate: pct(s.unclear / s.labeled),
      clearDecided, clearCorrect: s.matrix.clear.conflict,
      clearPrecision: pct(clearDecided ? s.matrix.clear.conflict / clearDecided : null),
      clearPrecisionCi: ci(s.matrix.clear.conflict, clearDecided),
      conflictsInKey: s.conflicts,
      clearRecall: pct(s.conflicts ? s.matrix.clear.conflict / s.conflicts : null),
      clearOrPossibleRecall: pct(s.conflicts ? (s.matrix.clear.conflict + possibleHit) / s.conflicts : null),
    });
  }
  return out;
}

const ANSWERS: Record<string, "conflict" | "no conflict" | "cannot tell"> = { "conflict": "conflict", "no conflict": "no conflict", "cannot tell": "cannot tell" };

export interface ReaderRow { set: string; rows: number; agree: number; agreeRate: number | null; kappa: number | null; readerOneCannotTell: number; readerTwoCannotTell: number; readerOneCannotTellRate: number | null; readerTwoCannotTellRate: number | null; bothConflict: number }

/** The two blind census readers over one set of passages. */
export function readerRow(set: string, oneCsv: string, twoCsv: string): ReaderRow {
  const answers = (text: string) => new Map(parseCsv(text).map((r) => {
    const a = ANSWERS[r.answer.trim().toLowerCase()];
    if (!a) throw new Error(`census ${set}: unknown answer "${r.answer}" in row ${r.id}`);
    return [r.id, a] as const;
  }));
  const one = answers(oneCsv);
  const two = answers(twoCsv);
  const pairs = [...one.keys()].filter((id) => two.has(id)).map((id) => [one.get(id)!, two.get(id)!] as const);
  const n = pairs.length;
  const agree = pairs.filter(([a, b]) => a === b).length;
  const cant = (i: 0 | 1) => pairs.filter((p) => p[i] === "cannot tell").length;
  return {
    set, rows: n, agree, agreeRate: n ? round(agree / n) : null, kappa: round(kappa(pairs)),
    readerOneCannotTell: cant(0), readerTwoCannotTell: cant(1),
    readerOneCannotTellRate: n ? round(cant(0) / n) : null, readerTwoCannotTellRate: n ? round(cant(1) / n) : null,
    bothConflict: pairs.filter(([a, b]) => a === "conflict" && b === "conflict").length,
  };
}

export interface BenchKeyRow { rule: string; keyOne: string; keyTwo: string; passages: number; agree: number; agreeRate: number | null; kappa: number | null }

/** Two AI answer keys of one bench over the hidden (frozen) passages both labelled. */
export function benchKeyRow(rule: string, keyOne: string, keyTwo: string, one: string, two: string, frozen: ReadonlySet<string>): BenchKeyRow {
  const labels = (text: string) => new Map(parseCsv(text).map((r) => [r.passageId, r.label.trim()] as const));
  const a = labels(one);
  const b = labels(two);
  const pairs = [...a.keys()].filter((id) => frozen.has(id) && b.has(id)).map((id) => [a.get(id)!, b.get(id)!] as const);
  const agree = pairs.filter(([x, y]) => x === y).length;
  return { rule, keyOne, keyTwo, passages: pairs.length, agree, agreeRate: pairs.length ? round(agree / pairs.length) : null, kappa: round(kappa(pairs)) };
}

export interface HandCheckRow { doc: string; what: string; rows: number; real: number; notReal: number; unclear: number; realOfDecided: number | null; realOfDecidedCi: { low: number | null; high: number | null } | null }

/** Counts the verdict column of the first table in a hand-check that has numbered verdict rows. A verdict cell starts with real / not real / unclear (bold or plain). */
export function handCheckRow(doc: string, what: string, markdown: string): HandCheckRow {
  const sections = markdown.split(/^## /m); // the text before the first heading, then one chunk per "## " section
  for (const section of sections) {
    let real = 0, notReal = 0, unclear = 0, rows = 0;
    for (const line of section.split("\n")) {
      if (!/^\|\s*\d+\s*\|/.test(line)) continue;
      const cells = line.split("|").slice(2).map((c) => c.replace(/\*\*/g, "").trim().toLowerCase());
      const verdict = cells.find((c) => /^(not real|real|unclear)\b/.test(c));
      if (!verdict) continue;
      rows++;
      if (verdict.startsWith("not real")) notReal++;
      else if (verdict.startsWith("real")) real++;
      else unclear++;
    }
    if (rows === 0) continue;
    const decided = real + notReal;
    return { doc, what, rows, real, notReal, unclear, realOfDecided: decided ? round(real / decided) : null, realOfDecidedCi: ci(real, decided) };
  }
  throw new Error(`${doc}: no table with numbered verdict rows`);
}

export function buildValidation() {
  const bench = [
    json<BenchFile>("public-data/live/bench.json"),
    json<BenchFile>("public-data/live/bench-defiance-suspension.json"),
    json<BenchFile>("public-data/live/states/il/bench.json"),
  ];
  const engine = bench.flatMap((f) => [...engineRows(f, "frozen"), ...engineRows(f, "all").filter((r) => r.keyKind === "person")]);
  const census = [
    readerRow("California + Illinois (550 passages)", read("bench/census/live/labels-claude.csv"), read("bench/census/live/labels-codex.csv")),
    readerRow("Minnesota", read("bench/census/mn/labels-claude.csv"), read("bench/census/mn/labels-codex.csv")),
    readerRow("Oklahoma", read("bench/census/ok/labels-claude.csv"), read("bench/census/ok/labels-codex.csv")),
  ];
  const frozen = (rel: string) => new Set(json<{ frozen: string[] }>(rel).frozen);
  const benchKeys = [
    benchKeyRow("recess-punishment (CA)", "planner", "codex", read("bench/labels-planner.csv"), read("bench/labels-codex.csv"), frozen("bench/split.json")),
    benchKeyRow("defiance-suspension (CA)", "claude", "codex", read("bench/defiance/labels-claude.csv"), read("bench/defiance/labels-codex.csv"), frozen("bench/defiance/split.json")),
    benchKeyRow("il-recess (IL)", "claude", "codex", read("bench/il/labels-claude.csv"), read("bench/il/labels-codex.csv"), frozen("bench/il/split.json")),
  ];
  const handChecks = [
    handCheckRow("docs/HANDCHECK-il.md", "Illinois play time: 10 strongest clear quotes + 1 extra", read("docs/HANDCHECK-il.md")),
    handCheckRow("docs/HANDCHECK-defiance.md", "California willful defiance: 12 hidden-set + 7 practice-set quotes", read("docs/HANDCHECK-defiance.md")),
    handCheckRow("docs/HANDCHECK-fees.md", "California pupil fees (draft card, not published)", read("docs/HANDCHECK-fees.md")),
    handCheckRow("docs/HANDCHECK-mn.md", "Minnesota recess: one row per handbook (draft, not benchmarked)", read("docs/HANDCHECK-mn.md")),
    handCheckRow("docs/HANDCHECK-deadlaw.md", "Repealed-law finder: every hit", read("docs/HANDCHECK-deadlaw.md")),
  ];
  const trap = json<{ total: number; passed: number; results: { id: string; passed: boolean; why: string }[] }>("public-data/live/trap.json");
  return {
    generatedFrom: bench.map((b) => `${b.rule}@${b.date}`),
    engineVsKeys: engine,
    censusReaders: census,
    benchKeyAgreement: benchKeys,
    handChecks,
    traps: { total: trap.total, passed: trap.passed, failed: trap.results.filter((r) => !r.passed).map((r) => ({ id: r.id, why: r.why })) },
  };
}

if (process.argv[1]?.endsWith("validate.ts")) {
  const out = buildValidation();
  writeFileSync(path.join(ROOT, "public-data", "research", "validation.json"), `${JSON.stringify(out, null, 1)}\n`);
  console.log(JSON.stringify({ engine: out.engineVsKeys.map((r) => `${r.rule}/${r.key}/${r.set}: ${r.clearCorrect}/${r.clearDecided}`), census: out.censusReaders.map((r) => `${r.set}: ${r.agree}/${r.rows} k=${r.kappa}`), hand: out.handChecks.map((h) => `${h.doc}: ${h.real}/${h.notReal}/${h.unclear}`) }, null, 1));
}
