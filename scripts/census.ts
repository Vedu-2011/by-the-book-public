// The census check (prompts/census-claude-d.md, docs/CENSUS.md). $0: reads saved data only, never calls an AI.
//   npx tsx scripts/census.ts set     → bench/census/live/to-label.csv + $DATA_DIR/census/KEY-PRIVATE.json
//   npx tsx scripts/census.ts score   → per set (CA+IL, MN, OK), state and rule: how the two blind readers answered; for
//     four ways of deciding (today · logic v1 · BOTH rule · logic v2, when their files exist) how the readers judged its
//     clear calls and what it missed. A set without both label files says what it waits for.
//   npx tsx scripts/census.ts headline → handbooks with a clear finding today, and if only rows both readers call conflict
//     stayed clear (built into a temp folder; nothing published changes)
// The set: every published clear finding (one row per distinct passage), plus other passages the engine read (its
// possible and none rows) from the same state and rule, none of them from any bench/** set. The key that says which row
// is which stays out of git until both readers are done.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadAllCards } from "@/engine/card-files";
import { passageIdFor } from "@/engine/bench";
import { passagePlan } from "@/scripts/run-engine";
import { dataDir as defaultDataDir } from "@/pipeline/lib/paths";
import type { Doc, Finding, RuleCard, SchoolResult } from "@/lib/schema";
import {
  benchPagesFrom, benchTextsFrom, blindIds, bothDecider, cohensKappa, decisionsFromJsonl, drawOthers, keyFromFindings, looseText, mergeNear, labelsFromRows, maskContacts, parseCsv, score, scoreDeciders, seededRandom, shuffled, toCsv, unconfirmedClear,
  type Answer, type Candidate, type Decider, type KeyRow, type RowKind,
} from "@/scripts/census-lib";

const ROOT = process.cwd();
const SEED = 20261129;
const MAX_ROWS = 800;
const LIVE_DIR = join(ROOT, "bench/census/live");
const HEADER = ["id", "state", "rule", "grades", "school_year", "passage_text", "page", "handbook_link"] as const;

type StateSetup = { state: "CA" | "IL"; data: string; live: string };
const states = (data: string): StateSetup[] => [
  { state: "CA", data, live: join(ROOT, "public-data/live") },
  { state: "IL", data: join(data, "states/il"), live: join(ROOT, "public-data/live/states/il") },
];
const keyPath = (data: string) => join(data, "census", "KEY-PRIVATE.json");

function jsonl<T>(path: string): T[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as T);
}

function pagesOf(data: string, docId: string): { docId: string; page: number; text: string }[] {
  for (const dir of [join(data, "text"), join(data, "manual", "text")]) {
    const lines = join(dir, `${docId}.jsonl`);
    if (existsSync(lines)) return jsonl<{ page: number; text: string }>(lines).map((p) => ({ docId, page: p.page, text: p.text }));
    const whole = join(dir, `${docId}.json`);
    if (existsSync(whole)) return (JSON.parse(readFileSync(whole, "utf8")) as { page: number; text: string }[]).map((p) => ({ docId, page: p.page, text: p.text }));
  }
  return [];
}

/** Every 16-hex id, passage text and handbook page in bench/** (but not this census's own folder): "other" rows avoid them all. */
function benchFootprint(): { ids: Set<string>; texts: Set<string>; pages: Set<string> } {
  const ids = new Set<string>();
  const texts = new Set<string>();
  const pages = new Set<string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (path === LIVE_DIR) continue;
      if (statSync(path).isDirectory()) { walk(path); continue; }
      if (!/\.(csv|json|jsonl)$/.test(name)) continue;
      const source = readFileSync(path, "utf8");
      for (const m of source.matchAll(/\b[0-9a-f]{16}\b/g)) ids.add(m[0]);
      for (const text of benchTextsFrom(name, source)) texts.add(looseText(text));
      // Pages only from the label sets (CSV). bench/logic and bench/compiler JSON list every published finding's page
      // (checker results over all findings, not label sets), so their pages would empty the possible pool.
      if (name.endsWith(".csv")) for (const page of benchPagesFrom(name, source)) pages.add(page);
    }
  };
  walk(join(ROOT, "bench"));
  return { ids, texts, pages };
}

function subsets<T>(items: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let mask = 1; mask < 1 << items.length; mask += 1) out.push(items.filter((_, i) => mask & (1 << i)));
  return out;
}

function gradesLine(cdsList: readonly string[], schools: ReadonlyMap<string, { gradeLow: string; gradeHigh: string }>): string {
  const spans = [...new Set(cdsList.map((c) => schools.get(c)).filter(Boolean).map((s) => `${s!.gradeLow}–${s!.gradeHigh}`))].sort();
  if (spans.length === 0) return "not known";
  return spans.length <= 4 ? spans.join("; ") : `${spans.slice(0, 4).join("; ")}; +${spans.length - 4} more`;
}

type Prediction = { passageId: string; docId: string; page: number; ruleId: string; prediction: string };

/** One state's candidate rows: clear (all), possible and none (pools for drawing). */
function candidatesFor(setup: StateSetup, cards: RuleCard[], bench: { ids: Set<string>; texts: Set<string>; pages: Set<string> }) {
  const predictions = jsonl<Prediction>(join(setup.data, "bench-predictions.jsonl"));
  const docs = new Map<string, Doc>();
  for (const d of [...jsonl<Doc>(join(setup.data, "documents.jsonl")), ...jsonl<Doc>(join(setup.data, "manual/documents.jsonl"))]) docs.set(d.id, d);
  const schoolList = JSON.parse(readFileSync(join(setup.live, "schools.json"), "utf8")) as { cds: string; gradeLow: string; gradeHigh: string }[];
  const schools = new Map(schoolList.map((s) => [s.cds, s] as const));
  const results = readdirSync(join(setup.live, "results")).map((f) => JSON.parse(readFileSync(join(setup.live, "results", f), "utf8")) as SchoolResult);
  const schoolsOfDoc = new Map<string, string[]>();
  for (const r of results) for (const d of r.docs) schoolsOfDoc.set(d.id, [...(schoolsOfDoc.get(d.id) ?? []), r.cds]);
  const published = results.flatMap((r) => r.findings).filter((f) => (f.level === "clear" || f.level === "possible") && f.status !== "fixed");

  // passageId → exact passage text, by replaying the engine's own passage split on every page it read.
  const ruleIds = new Set(predictions.map((p) => p.ruleId));
  const stateCards = cards.filter((c) => ruleIds.has(c.id));
  const textOf = new Map<string, string>();
  const pagesWanted = new Map<string, Set<number>>();
  for (const p of predictions) pagesWanted.set(p.docId, (pagesWanted.get(p.docId) ?? new Set()).add(p.page));
  for (const [docId, wanted] of pagesWanted) {
    for (const page of pagesOf(setup.data, docId)) {
      if (!wanted.has(page.page)) continue;
      for (const subset of subsets(stateCards)) {
        for (const { passage, cards: readers } of passagePlan(page, subset)) {
          for (const card of readers) textOf.set(passageIdFor(passage, card.id), passage.text);
        }
      }
    }
  }

  // Each published finding → the passage that holds its quote.
  const byPage = new Map<string, Prediction[]>();
  for (const p of predictions) byPage.set(`${p.docId}:${p.page}:${p.ruleId}`, [...(byPage.get(`${p.docId}:${p.page}:${p.ruleId}`) ?? []), p]);
  const findingsOf = new Map<string, Finding[]>();
  const unmatched: string[] = [];
  for (const f of published) {
    const quote = looseText(f.quote);
    const hit = (byPage.get(`${f.docId}:${f.page}:${f.ruleId}`) ?? []).find((p) => textOf.has(p.passageId) && looseText(textOf.get(p.passageId)!).includes(quote));
    if (!hit) { unmatched.push(f.id); continue; }
    findingsOf.set(hit.passageId, [...(findingsOf.get(hit.passageId) ?? []), f]);
  }

  const make = (p: Prediction, kind: RowKind, findings: Finding[]): Candidate | null => {
    const doc = docs.get(p.docId);
    const cds = findings.length ? findings.map((f) => f.cds) : (schoolsOfDoc.get(p.docId) ?? []);
    if (!doc || cds.length === 0) return null; // not on the site: no link or grades to show
    return {
      kind, state: setup.state, rule: p.ruleId, docId: p.docId, page: p.page, passageId: p.passageId,
      text: textOf.get(p.passageId)!, grades: gradesLine(cds, schools), schoolYear: doc.schoolYear ?? "not stated",
      url: findings[0]?.sourceUrl ?? doc.url, findingIds: findings.map((f) => f.id),
      // Same id, same words, or any passage of a handbook page a bench set already used.
      inBench: bench.ids.has(p.passageId) || bench.texts.has(looseText(textOf.get(p.passageId)!)) || bench.pages.has(`${p.docId}:${p.page}`),
    };
  };
  const seen = new Set<string>();
  const rows: Candidate[] = [];
  for (const p of predictions) {
    if (seen.has(p.passageId) || !textOf.has(p.passageId)) continue;
    seen.add(p.passageId);
    const findings = findingsOf.get(p.passageId) ?? [];
    const kind: RowKind = findings.some((f) => f.level === "clear") ? "clear" : findings.length ? "possible" : "none";
    const row = make(p, kind, findings.filter((f) => kind !== "clear" || f.level === "clear"));
    if (row) rows.push(row);
  }
  return { rows, unmatched, publishedClear: published.filter((f) => f.level === "clear").length };
}

/** Same words in two files (two editions, or a district and its school) = one passage to read. */
function mergeSameText(rows: readonly Candidate[]): Candidate[] {
  const out = new Map<string, Candidate>();
  for (const r of rows) {
    const k = `${r.state}\0${r.rule}\0${looseText(r.text)}`;
    const had = out.get(k);
    out.set(k, had ? { ...had, findingIds: [...had.findingIds, ...r.findingIds], inBench: had.inBench || r.inBench } : r);
  }
  return [...out.values()];
}

async function buildSet(data: string): Promise<void> {
  const cards = await loadAllCards(join(ROOT, "engine/cards"));
  const bench = benchFootprint();
  const random = seededRandom(SEED);
  const all = states(data).map((s) => ({ s, ...candidatesFor(s, cards, bench) }));
  const clear = mergeNear(mergeSameText(all.flatMap((a) => a.rows.filter((r) => r.kind === "clear"))));
  const clearTexts = new Set(clear.map((r) => `${r.state}\0${r.rule}\0${looseText(r.text)}`));
  const others = mergeSameText(all.flatMap((a) => a.rows.filter((r) => r.kind !== "clear" && !r.inBench)))
    .filter((r) => !clearTexts.has(`${r.state}\0${r.rule}\0${looseText(r.text)}`));
  const perClear = clear.length * 4 > MAX_ROWS ? 2 : 3;
  const strata = [...new Set(clear.map((r) => `${r.state}\0${r.rule}`))].sort();
  const drawn = strata.flatMap((st) => {
    const pool = others.filter((r) => `${r.state}\0${r.rule}` === st);
    const want = perClear * clear.filter((r) => `${r.state}\0${r.rule}` === st).length;
    const sameStratum = clear.filter((r) => `${r.state}\0${r.rule}` === st);
    return drawOthers(pool.filter((r) => r.kind === "possible"), pool.filter((r) => r.kind === "none"), want, random, sameStratum);
  });
  const set = shuffled([...clear, ...drawn], random);
  const ids = blindIds(set.length, random);
  const rows = set.map((r, i) => ({ id: ids[i], ...r }));
  mkdirSync(LIVE_DIR, { recursive: true });
  writeFileSync(join(LIVE_DIR, "to-label.csv"), toCsv(HEADER, rows.map((r) => [r.id, r.state, r.rule, r.grades, r.schoolYear, maskContacts(r.text), r.page, r.url])));
  mkdirSync(join(data, "census"), { recursive: true });
  writeFileSync(keyPath(data), `${JSON.stringify({ seed: SEED, perClear, madeAt: new Date().toISOString(), rows: rows.map(({ text: _t, ...rest }) => { void _t; return rest; }) }, null, 2)}\n`);
  const count = (kind: RowKind) => rows.filter((r) => r.kind === kind).length;
  const summary = {
    rows: rows.length, perClear, clearRows: count("clear"), possibleRows: count("possible"), noneRows: count("none"),
    clearFindingsCovered: clear.reduce((s, r) => s + r.findingIds.length, 0),
    publishedClear: Object.fromEntries(all.map((a) => [a.s.state, a.publishedClear])),
    unmatchedFindings: Object.fromEntries(all.map((a) => [a.s.state, a.unmatched])),
    clearRowsAlsoInBench: clear.filter((r) => r.inBench).length,
    byStateRule: Object.fromEntries(strata.map((st) => [st.replace("\0", " "), {
      clear: rows.filter((r) => `${r.state}\0${r.rule}` === st && r.kind === "clear").length,
      others: rows.filter((r) => `${r.state}\0${r.rule}` === st && r.kind !== "clear").length,
    }])),
  };
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
}

function readLabels(path: string, keyIds: ReadonlySet<string>): Map<string, Answer> {
  return labelsFromRows(parseCsv(readFileSync(path, "utf8")), keyIds, path);
}

type CensusSet = { name: string; dir: string; key: KeyRow[]; texts: Map<string, string> };

/** The California + Illinois set (key in DATA_DIR) and the Minnesota and Oklahoma sets (key from their saved findings). */
function censusSets(data: string): CensusSet[] {
  const sets: CensusSet[] = [];
  const textsOf = (dir: string, column: string) => new Map(parseCsv(readFileSync(join(dir, "to-label.csv"), "utf8")).map((r) => [r.id, r[column] ?? ""]));
  if (existsSync(keyPath(data))) {
    sets.push({ name: "California and Illinois", dir: LIVE_DIR, key: (JSON.parse(readFileSync(keyPath(data), "utf8")) as { rows: KeyRow[] }).rows, texts: textsOf(LIVE_DIR, "passage_text") });
  }
  for (const [s, state, rule, title] of [["mn", "MN", "mn-recess", "Minnesota"], ["ok", "OK", "ok-recess", "Oklahoma"]] as const) {
    const dir = join(ROOT, "bench/census", s);
    if (!existsSync(join(dir, "to-label.csv"))) continue;
    const rows = parseCsv(readFileSync(join(dir, "to-label.csv"), "utf8")).map((r) => ({ id: r.id, link: r["handbook link"] ?? "", page: r.page ?? "" }));
    // Draft-state findings live only in DATA_DIR (states/<s>/findings.jsonl); nothing is published for them yet.
    const findingsPath = join(data, "states", s, "findings.jsonl");
    if (!existsSync(findingsPath)) throw new Error(`Missing ${findingsPath}: the ${title} set needs its saved findings to know today's decision.`);
    const findings = jsonl<{ id: string; sourceUrl: string; page: number; level: string; ruleId: string }>(findingsPath);
    const readLinks = new Set(jsonl<{ url: string; textStatus?: string }>(join(data, "states", s, "documents.jsonl")).filter((d) => d.textStatus !== "failed").map((d) => d.url));
    sets.push({ name: title, dir, key: keyFromFindings(rows, findings, state, rule, readLinks), texts: textsOf(dir, "passage text") });
  }
  return sets;
}

/** Today's decision, then (when the lead's files are there) logic check version 1, the BOTH rule, logic version 2. */
function decidersFor(set: CensusSet, ids: ReadonlySet<string>): Decider[] {
  const today: Decider = { name: "today's decision", calls: new Map(set.key.map((k) => [k.id, k.kind])) };
  const out: Decider[] = [today];
  const v1 = join(set.dir, "logic-v1.jsonl");
  const v2 = join(set.dir, "logic-v2.jsonl");
  if (existsSync(v1)) {
    const logic: Decider = { name: "logic check v1", calls: decisionsFromJsonl(readFileSync(v1, "utf8"), ids, v1) };
    out.push(logic, bothDecider("BOTH rule (today + v1)", today, logic));
  }
  if (existsSync(v2)) out.push({ name: "logic check v2", calls: decisionsFromJsonl(readFileSync(v2, "utf8"), ids, v2) });
  return out;
}

const pct = (x: number | null) => (x === null ? "—" : x.toFixed(2));
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

function scoreSet(set: CensusSet): string[] {
  const files = ["labels-claude.csv", "labels-codex.csv"].map((f) => join(set.dir, f));
  const absent = files.filter((f) => !existsSync(f));
  if (absent.length) return [`## ${set.name}`, "", `Waits for ${absent.map((f) => f.replace(`${ROOT}/`, "")).join(" and ")}.`, ""];
  const ids = new Set(set.key.map((k) => k.id));
  const rawA = new Map(parseCsv(readFileSync(files[0], "utf8")).map((r) => [r.id, r]));
  const rawB = new Map(parseCsv(readFileSync(files[1], "utf8")).map((r) => [r.id, r]));
  const a = readLabels(files[0], ids);
  const b = readLabels(files[1], ids);
  const { table, missing } = score(set.key, a, b);
  const deciders = scoreDeciders(set.key, decidersFor(set, ids), a, b);
  const both = [...ids].filter((id) => a.has(id) && b.has(id));
  const agree = both.filter((id) => a.get(id) === b.get(id)).length;
  const unconfirmed = unconfirmedClear(set.key, a, b);
  const clearFindings = set.key.filter((k) => k.kind === "clear").reduce((s, k) => s + k.findingIds.length, 0);
  const confirmedFindings = set.key.filter((k) => k.kind === "clear" && a.get(k.id) === "conflict" && b.get(k.id) === "conflict").reduce((s, k) => s + k.findingIds.length, 0);
  const say = (r: Record<string, string> | undefined) => cell(`${r?.answer ?? ""}: ${r?.words ?? ""}`);
  return [
    `## ${set.name}`, "",
    `Readers agree on ${agree} of ${both.length} rows (${both.length ? ((100 * agree) / both.length).toFixed(1) : "—"}%), Cohen's kappa ${pct(cohensKappa(both.map((id) => [a.get(id)!, b.get(id)!] as const)))}.`,
    `Clear findings (today's decision; draft states are not published): ${clearFindings}; both readers say conflict on ${confirmedFindings}.`, "",
    "### By engine kind", "",
    "| State | Rule | Engine | Rows | Findings | Both readers: conflict | One reader | Neither | Any \"cannot tell\" | Agree | Kappa |",
    "|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ...table.map((t) => `| ${t.state} | ${t.rule} | ${t.kind} | ${t.rows} | ${t.findings} | ${t.bothConflict} | ${t.oneConflict} | ${t.neitherConflict} | ${t.anyCannotTell} | ${pct(t.agreement)} | ${pct(t.kappa)} |`),
    "", "### Four ways of deciding", "",
    "| Way of deciding | State | Rule | Rows run | Clear calls | Published findings in them | Both readers: conflict | One reader | Neither | Any \"cannot tell\" | Missed (both readers: conflict) | Missed (one reader) |",
    "|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ...deciders.map((d) => `| ${d.decider} | ${d.state} | ${d.rule} | ${d.rowsRun} | ${d.clearCalls} | ${d.clearFindings} | ${d.bothConflict} | ${d.oneConflict} | ${d.neitherConflict} | ${d.anyCannotTell} | ${d.missedBoth} | ${d.missedOne} |`),
    "", `### Clear rows without "conflict" from both readers (${unconfirmed.length} rows, ${unconfirmed.reduce((s, k) => s + k.findingIds.length, 0)} findings)`, "",
    "| Row | State | Rule | Findings | Passage | Reader one (Claude) | Reader two (Codex) |",
    "|---|---|---|---|---|---|---|",
    ...unconfirmed.map((k) => `| ${k.id} | ${k.state} | ${k.rule} | ${k.findingIds.join(", ")} | ${cell(set.texts.get(k.id) ?? "")} | ${say(rawA.get(k.id))} | ${say(rawB.get(k.id))} |`),
    ...(missing.length ? ["", `Rows without both labels: ${missing.length}`] : []), "",
  ];
}

function runScore(data: string): void {
  const sets = censusSets(data);
  if (!sets.length) throw new Error("No census set found.");
  process.stdout.write(`${sets.flatMap(scoreSet).join("\n")}\n`);
}

/**
 * The headline under "the engine and both readers say conflict" (docs/CENSUS.md). Since Nov 29 that rule is part of the
 * public build (engine/census-join), so this builds each state into a temp folder with the census step and reports what
 * the published files show and what the build would show now. $0; nothing published changes.
 */
async function runHeadline(data: string): Promise<void> {
  const { buildPublicData } = await import("@/scripts/build-public-data");
  const scratch = join(tmpdir(), `census-headline-${process.pid}`);
  const out: Record<string, unknown> = {};
  try {
    for (const s of states(data)) {
      const published = (JSON.parse(readFileSync(join(s.live, "index.json"), "utf8")) as { counts: { handbooksWithConflict: number } }).counts.handbooksWithConflict;
      const { index, census } = await buildPublicData({ dataDir: s.data, outputDir: join(scratch, s.state) });
      if (!census) throw new Error(`${s.state}: the build found no census key in ${data}/census.`);
      out[s.state] = { handbooksWithConflictPublished: published, handbooksWithConflictBuiltNow: index.counts.handbooksWithConflict, ...census };
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
}

async function main(): Promise<void> {
  const data = process.env.DATA_DIR ?? defaultDataDir();
  const step = process.argv[2];
  if (step === "set") await buildSet(data);
  else if (step === "score") runScore(data);
  else if (step === "headline") await runHeadline(data);
  else throw new Error("Usage: tsx scripts/census.ts set|score|headline");
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
