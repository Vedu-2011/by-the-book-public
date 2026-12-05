import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { parseKeyCsv, parseLabels, scoreKey, type KeyLabel, type Level } from "@/scripts/bench";
import { buildChecks, scanText } from "@/scripts/check-doc-numbers";
import { runTrapCases } from "@/scripts/reproduce-traps";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Fixture = { format: number; sets: Record<string, { ruleId: string; decisions: Record<string, Level>; missingDecisionCount: number }> };
type Report = { passages: number; split: { dev: number; frozen: number }; skipped: Array<{ passageId: string }>; scores: Record<string, Record<string, unknown>> };
type Check = { area: string; checked: number; status: "PASS" | "FAIL"; detail: string };

const root = process.cwd();
const read = async <T,>(path: string): Promise<T> => JSON.parse(await readFile(join(root, path), "utf8")) as T;
const checks: Check[] = [];
const stable = (value: Json): Json => {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !["generatedAt", "date", "decisionsSavedAt"].includes(key))
    .sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, stable(item)]));
  return value;
};
const equal = (a: unknown, b: unknown) => JSON.stringify(stable(a as Json)) === JSON.stringify(stable(b as Json));
function differences(a: unknown, b: unknown, path = "", out: string[] = []): string[] {
  if (out.length >= 5 || equal(a, b)) return out;
  if (a && b && typeof a === "object" && typeof b === "object") {
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    for (const key of keys) differences(left[key], right[key], path ? `${path}.${key}` : key, out);
  } else out.push(`${path}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
  return out;
}
const report = (area: string, checked: number, ok: boolean, detail: string) => checks.push({ area, checked, status: ok ? "PASS" : "FAIL", detail });

function keyFiles(dir: string, names: string[]) {
  return Promise.all(names.map(async (name) => [name.replace(/^labels-/, "").replace(/\.csv$/, "").replace(/^dev-/, ""),
    await readFile(join(root, dir, name), "utf8")] as const));
}

async function readKeys(dir: string, kind: "main" | "rule") {
  const files = (await readdir(join(root, dir))).filter((name) => /^labels-[\w-]+\.csv$/.test(name)).sort();
  const pairs = await keyFiles(dir, files);
  const keys = new Map<string, Map<string, KeyLabel>>();
  for (const [id, csv] of pairs) {
    const rows = parseKeyCsv(csv);
    const combined = keys.get(id) ?? new Map<string, KeyLabel>();
    for (const [passage, label] of rows) combined.set(passage, label);
    keys.set(id, combined);
  }
  if (kind === "main") {
    const person = parseKeyCsv(await readFile(join(root, dir, "to-label.csv"), "utf8"));
    keys.set("human", person);
  }
  return keys;
}

async function replayBench(dir: string, output: string, fixtureName: string, setName: string, useMainKeys: boolean) {
  const published = await read<Report>(output);
  const fixture = await read<Fixture>("bench/reproduce/engine-answers.json");
  const set = fixture.sets[fixtureName];
  if (!set) throw new Error(`No saved decisions for ${fixtureName}`);
  const ids = new Set(Object.keys(set.decisions));
  const skipped = new Set(published.skipped.map((row) => row.passageId));
  const split = await read<{ dev: string[]; frozen: string[] }>(`${dir}/split.json`);
  const rows = parseLabels(await readFile(join(root, dir, "to-label.csv"), "utf8"));
  const keys = await readKeys(dir, useMainKeys ? "main" : "rule");
  const levels = new Map(Object.entries(set.decisions));
  const valid = (list: string[]) => list.filter((id) => ids.has(id) && !skipped.has(id));
  const groups: Record<string, string[]> = useMainKeys
    ? { all: valid(rows.map((row) => row.passageId)), dev: valid(split.dev), frozen: valid(split.frozen) }
    : { dev: valid(split.dev), frozen: valid(split.frozen) };
  const rebuilt: Record<string, Record<string, unknown>> = {};
  for (const [name, key] of keys) {
    const scores: Record<string, unknown> = {};
    for (const [group, groupIds] of Object.entries(groups)) scores[group] = scoreKey(groupIds, key, levels);
    rebuilt[name] = scores;
  }
  const ok = equal(rebuilt, published.scores);
  report(setName, Object.values(groups).reduce((n, group) => n + group.length, 0), ok,
    `${Object.keys(rebuilt).length} answer keys; ${set.missingDecisionCount} missing saved engine decisions excluded${ok ? "" : `; ${differences(rebuilt, published.scores).join("; ")}`}`);
}

async function replayBaseline() {
  const published = await read<{ search: unknown[]; passages: Array<Record<string, unknown>>; handbooks: { n: number; rows: Array<Record<string, unknown>> } }>("public-data/live/baseline.json");
  const passage = await read<{ rows: Array<Record<string, unknown>>; details: Record<string, { answers?: Array<{ passageId: string; verdict: string }>; quotesNotInText?: number; yesQuoteNotInText?: number }> }>("bench/baseline/passages-result.json");
  const summary = await read<{ rows: Array<Record<string, unknown>> }>("bench/baseline/search.json");
  const byBook = await read<{ row: Record<string, unknown> }>("bench/baseline/by-the-book-handbooks.json");
  const plain = await read<{ docs: Array<{ group: string; flags: Array<{ matchesKnown: boolean; onPage: boolean }>; usd: number; seconds: number }> }>("bench/baseline/handbooks-result.json");
  const withLaw = await read<{ docs: typeof plain.docs }>("bench/baseline/handbooks-law-result.json");
  const baselineKeys: Record<string, { dir: string; benchOutput: string }> = {
    "ca-recess-hidden-100": { dir: "bench", benchOutput: "public-data/live/bench.json" },
    il: { dir: "bench/il", benchOutput: "public-data/live/states/il/bench.json" },
    defiance2: { dir: "bench/defiance2", benchOutput: "public-data/live/bench-defiance-suspension.json" },
  };
  const fixture = await read<Fixture>("bench/reproduce/engine-answers.json");
  const rows: Array<Record<string, unknown>> = [];
  for (const [setName, config] of Object.entries(baselineKeys)) {
    const publicReport = await read<Report>(config.benchOutput);
    const split = await read<{ frozen: string[] }>(`${config.dir}/split.json`);
    const labelRows = parseLabels(await readFile(join(root, config.dir, "to-label.csv"), "utf8"));
    const keys = await readKeys(config.dir, setName === "ca-recess-hidden-100" ? "main" : "rule");
    const saved = fixture.sets[setName];
    const excluded = new Set(publicReport.skipped.map((row) => row.passageId));
    const ids = split.frozen.filter((id) => id in saved.decisions && !excluded.has(id));
    const keysOnly = setName === "ca-recess-hidden-100" ? [...keys].filter(([key]) => ["planner", "codex"].includes(key)) : [...keys];
    const levels = new Map(Object.entries(saved.decisions));
    const sourceRows = passage.rows.filter((row) => row.set === setName);
    const detailFor = (system: string) => passage.details[`${setName}/${system}`];
    for (const system of ["by-the-book", "plain-ai", "plain-ai-with-law"]) {
      const detail = detailFor(system);
      const answerMap = new Map((detail?.answers ?? []).map((answer) => [answer.passageId, answer.verdict]));
      const answerLevels = system === "by-the-book" ? levels : new Map([...answerMap].map(([id, verdict]) => [id,
        verdict === "yes" ? "clear" : verdict === "no" ? "none" : "possible"] as const));
      for (const [keyName, key] of keysOnly) {
        const relevant = system === "by-the-book" ? ids : ids.filter((id) => answerLevels.has(id));
        const score = scoreKey(relevant, key, answerLevels);
        const old = sourceRows.find((row) => row.system === system && row.keyName === keyName);
        if (!old) continue;
        rows.push({ ...old, n: relevant.length, clearCalls: score.clear.predicted, clearRight: score.clear.truePositive,
          clearOrPossibleCalls: score.clearOrPossible.predicted, clearOrPossibleRight: score.clearOrPossible.truePositive,
          decided: score.decided, keyConflicts: score.conflicts,
          quotesNotInText: system === "by-the-book" ? detail?.quotesNotInText ?? null : detail?.yesQuoteNotInText ?? null });
      }
    }
    void labelRows;
  }
  report("saved-answer comparisons", rows.length, equal(rows, passage.rows), "both passage rounds and three saved answer sets");
  const row = (docs: typeof plain.docs, system: string) => {
    const known = docs.filter((doc) => doc.group === "known");
    const clean = docs.filter((doc) => doc.group === "clean");
    return { system, foundKnown: known.filter((doc) => doc.flags.some((flag) => flag.matchesKnown)).length, ofKnown: known.length,
      quoteOnPage: docs.reduce((n, doc) => n + doc.flags.filter((flag) => flag.onPage).length, 0),
      quotesGiven: docs.reduce((n, doc) => n + doc.flags.length, 0), flagsOnClean: clean.filter((doc) => doc.flags.length > 0).length, ofClean: clean.length,
      usd: docs.reduce((n, doc) => n + doc.usd, 0) / docs.length, seconds: docs.reduce((n, doc) => n + doc.seconds, 0) / docs.length };
  };
  const handbooks = [byBook.row, row(plain.docs, "plain-ai"), row(withLaw.docs, "plain-ai-with-law")];
  report("whole-handbook rounds", handbooks.length, equal(handbooks, published.handbooks.rows), "20 saved handbook answers per round");
  report("word-search baseline", summary.rows.length, equal(summary.rows.map((r) => ({ ruleId: r.ruleId, state: r.state, word: r.word,
    handbooksWithWord: r.handbooksWithWord, handbooksClear: r.handbooksClear, pagesWithWord: r.pagesWithWord, pagesClear: r.pagesClear })), published.search),
  "published totals match the saved search replay");
}

async function replayDeadlaw() {
  const { readLiveHandbooks } = await import("@/scripts/deadlaw");
  const published = await read<{ totals: Array<Record<string, unknown>>; rows: Array<Record<string, unknown>> }>("public-data/live/deadlaw.json");
  const specs = [
    { state: "CA", dir: "public-data/live/results" },
    { state: "IL", dir: "public-data/live/states/il/results" },
  ];
  const handbooks = new Map<string, Awaited<ReturnType<typeof readLiveHandbooks>>>();
  for (const spec of specs) handbooks.set(spec.state, await readLiveHandbooks(join(root, spec.dir)));
  const rebuilt = published.totals.map((total) => {
    const state = String(total.citationId).startsWith("ca-") ? "CA" : "IL";
    const rows = published.rows.filter((row) => row.citationId === total.citationId);
    const books = handbooks.get(state)!;
    const foundIds = new Set(rows.map((row) => row.handbookId));
    const printing = rows.filter((row) => row.printsRule);
    const schools = (list: Array<Record<string, unknown>>) => new Set(list.flatMap((row) => {
      const id = typeof row.handbookId === "string" ? row.handbookId : "";
      return [...(books.get(id)?.schools ?? [])];
    })).size;
    const after = rows.filter((row) => row.yearAfterChange === true);
    return { ...total, handbooksScanned: books.size, handbooks: foundIds.size, schools: schools(rows), handbooksPrintingRule: new Set(printing.map((row) => row.handbookId)).size,
      schoolsPrintingRule: schools(printing), handbooksYearAfterChange: new Set(after.map((row) => row.handbookId)).size, schoolsYearAfterChange: schools(after) };
  });
  report("repealed/renumbered finder", published.rows.length, equal(rebuilt, published.totals), `${published.rows.length} published hits; scanned counts rebuilt from result indexes`);
}

async function checkDocNumbers() {
  const docChecks = buildChecks(root);
  const files = ["README.md", ...(await readdir(join(root, "docs"))).filter((name) => /^DEVPOST.*\.md$/.test(name)).map((name) => `docs/${name}`)];
  const results = await Promise.all(files.map(async (file) => scanText(await readFile(join(root, file), "utf8"), file, docChecks)));
  const mismatches = results.flat();
  report("README/Devpost number checker", files.length, mismatches.length === 0,
    mismatches.length ? `${mismatches.length} stale number(s): ${mismatches.slice(0, 3).map((x) => `${x.file}:${x.line} ${x.metric}`).join(", ")}` : "all checked figures match the published data");
}

async function replayTraps() {
  const actual = await runTrapCases();
  const saved = await read<Json>("public-data/live/trap.json");
  report("adversarial trap cases", actual.total, equal(actual, saved), `${actual.passed}/${actual.total} pass; ${actual.failed} fail; saved engine outcomes`);
}

async function main() {
  try {
    const result = execFileSync("npx", ["tsx", "scripts/check-live-freshness.ts"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
    report("derived-file freshness", 1, true, result);
  } catch (error) {
    const failure = error as { stderr?: Buffer; stdout?: Buffer };
    report("derived-file freshness", 1, false, `${failure.stderr?.toString().trim() ?? failure.stdout?.toString().trim() ?? "checker failed"}`);
  }
  await replayBench("bench", "public-data/live/bench.json", "ca-recess-hidden-100", "California recess accuracy", true);
  await replayBench("bench/defiance2", "public-data/live/bench-defiance-suspension.json", "defiance2", "California defiance accuracy", false);
  await replayBench("bench/il", "public-data/live/states/il/bench.json", "il", "Illinois recess accuracy", false);
  await replayBaseline();
  await replayDeadlaw();
  await checkDocNumbers();
  await replayTraps();
  console.log("\n| Check | Inputs checked | Status | Rebuilt |");
  console.log("|---|---:|---|---|");
  for (const check of checks) console.log(`| ${check.area} | ${check.checked} | ${check.status} | ${check.detail} |`);
  if (checks.some((check) => check.status === "FAIL")) process.exitCode = 1;
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
