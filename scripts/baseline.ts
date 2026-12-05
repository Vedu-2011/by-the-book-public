import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadEnvConfig } from "@next/env";
import { atScale, clearQuoteCounts, fillTemplate, hasWord, parseHandbookAnswer, parsePlainAnswer, plainLevel, quoteInText, recordingName, seededPick, sharesRun, type Level } from "@/engine/bench/baseline";
import { loadCard } from "@/engine/card-files";
import { MODEL_PRICING } from "@/engine/reader";
import { BaselineSchema, PublicIndexSchema, type Baseline } from "@/lib/schema";
import { scoreKey } from "@/scripts/bench";
import { ask, Budget, CAP_USD, ledgerTotal, liveClient, pool, type PlainClient } from "@/scripts/baseline-ai";
import { DATA_DIR, HIDDEN_SETS, loadHiddenSet, readPages, readPublished, type LoadedSet, type Page, type PublishedRead } from "@/scripts/baseline-data";

// By the Book vs. the simple ways (prompts/baseline-claude.md, docs/BASELINE.md).
//   npx tsx scripts/baseline.ts search            $0: how many handbooks a word search would open
//   npx tsx scripts/baseline.ts pick              $0: the 20 handbooks for the whole-handbook test (bench/baseline/handbooks.json)
//   npx tsx scripts/baseline.ts passages [--live] plain AI on the three hidden sets (saved answers reused)
//   npx tsx scripts/baseline.ts handbooks [--live] plain AI on the 20 whole handbooks (saved answers reused)
//   npx tsx scripts/baseline.ts handbooks-law [--live]  round 2: the same 20 with the exact law text (prompts-round2.json)
//   npx tsx scripts/baseline.ts scale             $0: cost per handbook × the live handbook count (prints; never stored)
//   npx tsx scripts/baseline.ts publish           public-data/live/baseline.json (BaselineSchema)

loadEnvConfig(process.cwd());

const OUT = join(process.cwd(), "bench/baseline");
const SEED = "baseline-2026-11-28";
const HANDBOOK_RULE = "recess-punishment";
/** About 650k tokens (Haiku 5.5 holds 1M): the part of a long handbook that is sent; any rest is cut from the end and recorded. */
export const MAX_HANDBOOK_CHARS = 2_000_000;
const CONCURRENCY = 6;

type Prompts = { model: string; maxOutputTokens: { passage: number; handbook: number }; passagePlain: string; passageWithLaw: string; handbook: string };
const readJson = async <T>(path: string) => JSON.parse(await readFile(path, "utf8")) as T;
const writeJson = (path: string, value: unknown) => writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
const prompts = () => readJson<Prompts>(join(OUT, "prompts.json"));
type Round2 = { model: string; maxOutputTokens: { handbook: number }; capUsd: number; handbookWithLaw: string };
const promptsRound2 = () => readJson<Round2>(join(OUT, "prompts-round2.json"));

// ---- 1. Search baseline ------------------------------------------------------------------------------------------------

const SEARCHES = [
  { ruleId: "recess-punishment", state: "CA" as const, word: "recess" },
  { ruleId: "defiance-suspension", state: "CA" as const, word: "defiance" },
  { ruleId: "il-recess", state: "IL" as const, word: "recess" },
];

export function searchCounts(read: PublishedRead, pagesByDoc: Map<string, Page[]>, ruleId: string, word: string) {
  const clear = read.findings.filter((f) => f.ruleId === ruleId && f.level === "clear");
  const clearDocs = new Set(clear.map((f) => f.docId));
  const clearPages = new Set(clear.map((f) => `${f.docId}:${f.page}`));
  let handbooksWithWord = 0, handbooksClear = 0, pagesWithWord = 0, pagesClear = 0;
  for (const [docId, pages] of pagesByDoc) {
    const hits = pages.filter((p) => hasWord(p.text, word));
    if (hits.length === 0) continue;
    handbooksWithWord += 1;
    if (clearDocs.has(docId)) handbooksClear += 1;
    pagesWithWord += hits.length;
    pagesClear += hits.filter((p) => clearPages.has(`${docId}:${p.page}`)).length;
  }
  const clearWithoutWord = [...clearDocs].filter((id) => pagesByDoc.has(id) && !pagesByDoc.get(id)!.some((p) => hasWord(p.text, word))).length;
  return { handbooksRead: pagesByDoc.size, handbooksWithWord, handbooksClear, pagesWithWord, pagesClear, clearHandbooks: clearDocs.size, clearWithoutWord };
}

async function loadState(state: "CA" | "IL") {
  const read = await readPublished(state);
  const pagesByDoc = new Map<string, Page[]>();
  let noText = 0;
  for (const id of read.docs.keys()) {
    const pages = await readPages(read.textDir, id);
    if (pages) pagesByDoc.set(id, pages); else noText += 1;
  }
  return { read, pagesByDoc, noText };
}

async function search() {
  const states = { CA: await loadState("CA"), IL: await loadState("IL") };
  const rows = SEARCHES.map((s) => ({ ...s, ...searchCounts(states[s.state].read, states[s.state].pagesByDoc, s.ruleId, s.word), handbooksWithoutText: states[s.state].noText }));
  await writeJson(join(OUT, "search.json"), { generatedAt: new Date().toISOString(), rows });
  for (const r of rows) console.log(`${r.state} ${r.ruleId} "${r.word}": ${r.handbooksWithWord} of ${r.handbooksRead} handbooks have the word; ${r.handbooksClear} of those have a clear finding (${r.clearWithoutWord} clear handbooks lack the word) · pages ${r.pagesWithWord} with the word, ${r.pagesClear} of them with a clear finding`);
}

// ---- 3a. Pick the 20 handbooks ($0) ------------------------------------------------------------------------------------

type Known = { page: number; quote: string };
type PickedDoc = { docId: string; title: string; url: string; schools?: number; known?: Known[] };
type Picked = { seed: string; ruleId: string; poolSize: number; known: PickedDoc[]; clean: PickedDoc[] };

async function pick() {
  const { read, pagesByDoc } = await loadState("CA");
  const recess = read.findings.filter((f) => f.ruleId === HANDBOOK_RULE);
  const clear = recess.filter((f) => f.level === "clear");
  const schools = new Map<string, Set<string>>();
  const known = new Map<string, Map<string, Known>>();
  for (const f of clear) {
    schools.set(f.docId, (schools.get(f.docId) ?? new Set()).add(f.cds));
    known.set(f.docId, (known.get(f.docId) ?? new Map()).set(`${f.page}:${f.quote}`, { page: f.page, quote: f.quote }));
  }
  const top = [...schools.keys()].filter((id) => pagesByDoc.has(id))
    .sort((a, b) => schools.get(b)!.size - schools.get(a)!.size || (a < b ? -1 : 1)).slice(0, 10);
  const anyRecessFinding = new Set(recess.map((f) => f.docId));
  const cleanPool = [...pagesByDoc.keys()].filter((id) => !anyRecessFinding.has(id) && pagesByDoc.get(id)!.some((p) => hasWord(p.text, "recess"))).sort();
  const doc = (id: string) => read.docs.get(id)!;
  const picked: Picked = {
    seed: SEED, ruleId: HANDBOOK_RULE, poolSize: cleanPool.length,
    known: top.map((id) => ({ docId: id, title: doc(id).title, url: doc(id).url, schools: schools.get(id)!.size, known: [...known.get(id)!.values()].sort((a, b) => a.page - b.page) })),
    clean: seededPick(cleanPool, (id) => id, SEED, 10).map((id) => ({ docId: id, title: doc(id).title, url: doc(id).url })),
  };
  await writeJson(join(OUT, "handbooks.json"), picked);
  for (const d of picked.known) {
    console.log(`\n# ${d.docId} · ${d.title} · ${d.schools} schools · ${d.url}`);
    for (const k of d.known!) {
      const page = pagesByDoc.get(d.docId)!.find((p) => p.page === k.page);
      console.log(`  p.${k.page}: "${k.quote}"\n    on page: ${page && quoteInText(k.quote, page.text) ? "YES word-for-word" : "NO"}`);
    }
  }
  console.log(`\nclean pool ${cleanPool.length}; picked ${picked.clean.map((d) => d.docId).join(", ")}`);
}

// ---- 2. Plain AI on the hidden passage sets ----------------------------------------------------------------------------

type Variant = "plain-ai" | "plain-ai-with-law";

/** Plain names for the answer keys (docs/DATASET.md says who made each). The id stays in keyName. */
export const KEY_LABELS: Record<string, Record<string, string>> = {
  "ca-recess-hidden-100": {
    planner: "Claude planning chat's key (not fully blind: 42 labels were changed after seeing results)",
    codex: "Codex's blind key",
  },
  il: { claude: "Claude's blind key", codex: "Codex's blind key" },
  defiance2: { claude: "Claude's key", codex: "Codex's key" },
};

export function keyLabel(set: string, keyName: string): string {
  const label = KEY_LABELS[set]?.[keyName];
  if (!label) throw new Error(`No plain name for answer key ${set}/${keyName}; add it to KEY_LABELS.`);
  return label;
}

const scoreRow = (set: string, ruleId: string, n: number, system: Baseline["passages"][number]["system"], keyName: string, s: ReturnType<typeof scoreKey>, quotesNotInText: number | null): Baseline["passages"][number] => ({
  set, ruleId, n, system, keyName, keyLabel: keyLabel(set, keyName),
  clearCalls: s.clear.predicted, clearRight: s.clear.truePositive,
  clearOrPossibleCalls: s.clearOrPossible.predicted, clearOrPossibleRight: s.clearOrPossible.truePositive,
  decided: s.decided, keyConflicts: s.conflicts, quotesNotInText,
});

/** By the Book's clear calls on a set, each with the quote its reader gave (the saved recording the decision came from). */
export async function byTheBookQuotes(set: Pick<LoadedSet, "scored" | "byTheBook" | "dataDir" | "ruleId">) {
  const calls = await Promise.all(set.scored.map(async (row) => {
    const level = set.byTheBook.get(row.passageId)!;
    if (level !== "clear") return { passageId: row.passageId, level, quote: null, text: row.text };
    const path = join(set.dataDir, "recordings", recordingName(row.docId, row.page, set.ruleId, row.passageId));
    const saved = await readJson<{ reading?: { quote?: string } }>(path).catch((error: unknown) => {
      throw new Error(`By the Book marked ${row.passageId} clear but its saved reader answer is missing (${path}): ${error instanceof Error ? error.message : error}`);
    });
    return { passageId: row.passageId, level, quote: saved.reading?.quote ?? null, text: row.text };
  }));
  const notInTextIds = calls.filter((c) => c.level === "clear" && c.quote && !quoteInText(c.quote, c.text)).map((c) => c.passageId);
  return { ...clearQuoteCounts(calls), notInTextIds };
}

async function passages(client: PlainClient | null) {
  const p = await prompts();
  const budget = new Budget(await ledgerTotal());
  const rows: Baseline["passages"] = [];
  const details: Record<string, unknown> = {};
  let stopped: string | null = null;
  for (const spec of HIDDEN_SETS) {
    const set = await loadHiddenSet(spec);
    const lawText = await readFile(join(OUT, "laws", `${spec.ruleId}.txt`), "utf8");
    const ids = set.scored.map((s) => s.passageId);
    const btbQuotes = await byTheBookQuotes(set);
    details[`${spec.set}/by-the-book`] = { clearCalls: btbQuotes.clear, quotesNotInText: btbQuotes.notInText, clearWithoutQuote: btbQuotes.withoutQuote, notInTextIds: btbQuotes.notInTextIds };
    for (const key of set.keys) rows.push(scoreRow(spec.set, spec.ruleId, ids.length, "by-the-book", key.name, scoreKey(ids, key.key, set.byTheBook), btbQuotes.notInText));
    for (const variant of ["plain-ai", "plain-ai-with-law"] as Variant[]) {
      const template = variant === "plain-ai" ? p.passagePlain : p.passageWithLaw;
      const run = await pool(set.scored, CONCURRENCY, async (row) => {
        const prompt = fillTemplate(template, { passage: row.text, law: set.lawCite, lawText: lawText.trim() });
        const answer = await ask(client, budget, `${spec.set}-${variant}`, row.passageId, prompt, p.maxOutputTokens.passage);
        return { passageId: row.passageId, text: row.text, answer };
      });
      stopped ??= run.stopped;
      const parsed = run.done.map((r) => ({ ...r, ...parsePlainAnswer(r.answer.text) }));
      const levels = new Map<string, Level>(parsed.map((r) => [r.passageId, plainLevel(r.verdict)]));
      const yes = parsed.filter((r) => r.verdict === "yes");
      const quotesNotInText = yes.filter((r) => r.quote && !quoteInText(r.quote, r.text)).length;
      const complete = levels.size === ids.length;
      for (const key of set.keys) {
        if (!complete) break;
        rows.push(scoreRow(spec.set, spec.ruleId, ids.length, variant, key.name, scoreKey(ids, key.key, levels), quotesNotInText));
      }
      details[`${spec.set}/${variant}`] = {
        answered: levels.size, of: ids.length, complete,
        verdicts: Object.fromEntries(["yes", "no", "cant_tell", "unparsed"].map((v) => [v, parsed.filter((r) => r.verdict === v).length])),
        yesWithoutQuote: yes.filter((r) => !r.quote).length, yesQuoteNotInText: quotesNotInText,
        cutOff: parsed.filter((r) => r.answer.stopReason === "max_tokens").length,
        usd: parsed.reduce((n, r) => n + r.answer.costUsd, 0),
        answers: parsed.map((r) => ({ passageId: r.passageId, verdict: r.verdict, quote: r.quote, quoteInText: r.quote ? quoteInText(r.quote, r.text) : null })),
      };
    }
  }
  await writeJson(join(OUT, "passages-result.json"), { generatedAt: new Date().toISOString(), spentUsd: budget.total, stopped, rows, details });
  for (const r of rows) console.log(`${r.set.padEnd(21)} ${r.system.padEnd(18)} key ${r.keyName.padEnd(8)} n ${r.n} · decided ${r.decided} · conflicts ${r.keyConflicts} · clear ${r.clearRight}/${r.clearCalls} · clear+possible ${r.clearOrPossibleRight}/${r.clearOrPossibleCalls} · quotes not in text ${r.quotesNotInText ?? "-"}`);
  console.log(`spent so far (baseline ledger): $${budget.total.toFixed(4)}${stopped ? ` · STOPPED: ${stopped}` : ""}`);
}

// ---- 3b. Plain AI on 20 whole handbooks --------------------------------------------------------------------------------

export function handbookText(pages: Page[], maxChars = MAX_HANDBOOK_CHARS) {
  const parts: string[] = [];
  let chars = 0;
  for (const page of pages) {
    const part = `=== Page ${page.page} ===\n${page.text}`;
    if (chars + part.length + 2 > maxChars) break;
    parts.push(part);
    chars += part.length + 2;
  }
  const totalChars = pages.reduce((n, p) => n + `=== Page ${p.page} ===\n${p.text}`.length + 2, 0);
  return { text: parts.join("\n\n"), pagesSent: parts.length, pagesTotal: pages.length, charsSent: chars, charsTotal: totalChars };
}

type HandbookVariant = { kind: "handbook" | "handbook-with-law"; resultFile: string };
const HANDBOOK_VARIANTS = {
  plain: { kind: "handbook", resultFile: "handbooks-result.json" },
  withLaw: { kind: "handbook-with-law", resultFile: "handbooks-law-result.json" },
} as const satisfies Record<string, HandbookVariant>;

async function handbooks(client: PlainClient | null, variant: HandbookVariant) {
  const withLaw = variant.kind === "handbook-with-law";
  const [p, p2] = await Promise.all([prompts(), promptsRound2()]);
  const template = withLaw ? p2.handbookWithLaw : p.handbook;
  const maxTokens = withLaw ? p2.maxOutputTokens.handbook : p.maxOutputTokens.handbook;
  const picked = await readJson<Picked>(join(OUT, "handbooks.json"));
  const spent = await ledgerTotal();
  // Round 2 has its own cap on top of what the ledger held when it started (saved in the result file on the first run).
  const previous = withLaw ? await readJson<{ ledgerAtStartUsd?: number }>(join(OUT, variant.resultFile)).catch(() => null) : null;
  const ledgerAtStartUsd = previous?.ledgerAtStartUsd ?? spent;
  const budget = new Budget(spent, withLaw ? Math.min(CAP_USD, ledgerAtStartUsd + p2.capUsd) : CAP_USD);
  const { read } = await loadState("CA");
  const lawText = withLaw ? (await readFile(join(OUT, "laws", `${HANDBOOK_RULE}.txt`), "utf8")).trim() : "";
  const law = withLaw ? (await loadCard(HANDBOOK_RULE)).law.cite : "";
  const docs = [...picked.known.map((d) => ({ ...d, group: "known" as const })), ...picked.clean.map((d) => ({ ...d, group: "clean" as const }))];
  const run = await pool(docs, 4, async (d) => {
    const pages = (await readPages(read.textDir, d.docId))!;
    const cut = handbookText(pages);
    const prompt = fillTemplate(template, withLaw ? { handbook: cut.text, law, lawText } : { handbook: cut.text });
    const answer = await ask(client, budget, variant.kind, d.docId, prompt, maxTokens);
    const flags = parseHandbookAnswer(answer.text).map((f) => {
      const page = f.page === null ? undefined : pages.find((pg) => pg.page === f.page);
      const onPage = Boolean(page && quoteInText(f.quote, page.text));
      return { ...f, onPage, inHandbook: pages.some((pg) => quoteInText(f.quote, pg.text)), matchesKnown: (d.known ?? []).some((k) => sharesRun(f.quote, k.quote)) };
    });
    return { ...d, cut: { pagesSent: cut.pagesSent, pagesTotal: cut.pagesTotal, charsSent: cut.charsSent, charsTotal: cut.charsTotal },
      usd: answer.costUsd, seconds: answer.seconds, inputTokens: answer.inputTokens, stopReason: answer.stopReason, raw: answer.text, flags,
      knownSent: (d.known ?? []).map((k) => ({ ...k, sent: k.page <= (pages[cut.pagesSent - 1]?.page ?? 0) })) };
  });
  const out = run.done.sort((a, b) => docs.findIndex((d) => d.docId === a.docId) - docs.findIndex((d) => d.docId === b.docId));
  await writeJson(join(OUT, variant.resultFile), { generatedAt: new Date().toISOString(), seed: picked.seed, ...(withLaw ? { ledgerAtStartUsd, capUsd: p2.capUsd } : {}), spentUsd: budget.total, stopped: run.stopped, docs: out });
  for (const d of out) console.log(`${d.group} ${d.docId} pages ${d.cut.pagesSent}/${d.cut.pagesTotal} · flags ${d.flags.length} (on page ${d.flags.filter((f) => f.onPage).length}, known ${d.flags.filter((f) => f.matchesKnown).length}) · $${d.usd.toFixed(4)} · ${d.seconds.toFixed(1)} s`);
  console.log(`spent so far (baseline ledger): $${budget.total.toFixed(4)}${withLaw ? ` · this round: $${(budget.total - ledgerAtStartUsd).toFixed(4)} of $${p2.capUsd.toFixed(2)}` : ""}${run.stopped ? ` · STOPPED: ${run.stopped}` : ""}`);
}

// ---- 4. Publish ----------------------------------------------------------------------------------------------------------

type HandbookResult = { seed: string; docs: Array<{ docId: string; group: "known" | "clean"; stopReason: string | null; usd: number; seconds: number; flags: Array<{ onPage: boolean; matchesKnown: boolean }> }> };

/** By the Book on the same 20, from its published findings and saved per-passage answers (nothing re-run). */
async function byTheBookHandbooks(picked: Picked) {
  const { read, pagesByDoc } = await loadState("CA");
  const ids = new Set([...picked.known, ...picked.clean].map((d) => d.docId));
  const shown = new Map<string, { docId: string; page: number; quote: string }>();
  for (const f of read.findings) if (f.ruleId === HANDBOOK_RULE && ids.has(f.docId)) shown.set(`${f.docId}:${f.page}:${f.quote}`, f);
  const quoteOnPage = [...shown.values()].filter((f) => quoteInText(f.quote, pagesByDoc.get(f.docId)?.find((p) => p.page === f.page)?.text ?? "")).length;
  // Cost and time: the engine's saved reads of these handbooks for this rule × the average cost and pace of its paid calls.
  const recordings = await readdir(join(DATA_DIR, "recordings"));
  const readsOf = (docIds: Set<string>) => recordings.filter((name) => { const [doc, , rule] = decodeURIComponent(name).split(":"); return docIds.has(doc) && rule === HANDBOOK_RULE; }).length;
  const calls = readsOf(ids);
  const callsKnown = readsOf(new Set(picked.known.map((d) => d.docId)));
  const ledger = (await readFile(join(DATA_DIR, "ai-ledger.jsonl"), "utf8")).split("\n").filter(Boolean).map((l) => JSON.parse(l) as { at: string; costUsd: number });
  const usdPerCall = ledger.reduce((n, r) => n + r.costUsd, 0) / ledger.length;
  const gaps = ledger.slice(1).map((r, i) => (Date.parse(r.at) - Date.parse(ledger[i].at)) / 1000).filter((g) => g > 0 && g < 30).sort((a, b) => a - b);
  const secondsPerCall = gaps[Math.floor(gaps.length / 2)] ?? 0;
  const n = ids.size;
  return {
    row: { system: "by-the-book" as const, foundKnown: picked.known.length, ofKnown: picked.known.length, quoteOnPage, quotesGiven: shown.size,
      flagsOnClean: picked.clean.filter((d) => [...shown.values()].some((f) => f.docId === d.docId)).length, ofClean: picked.clean.length,
      usd: (calls * usdPerCall) / n, seconds: (calls * secondsPerCall) / n },
    // Averaged over all 20 (the same denominator as plain AI). Seconds = median spacing of the engine's ledger rows, an
    // estimate of pace, not a measured duration (the engine does not save per-call times).
    method: { recordedCalls: calls, recordedCallsKnown: callsKnown, recordedCallsClean: calls - callsKnown, usdPerCall, secondsPerCallMedianLedgerGap: secondsPerCall },
  };
}

type HandbookFile = HandbookResult & { stopped: string | null };

/** Refuse a partial whole-handbook run: every picked handbook answered once, none cut off, not stopped by a cap. */
export function checkHandbookRun(file: HandbookFile, picked: Pick<Picked, "known" | "clean">, name: string) {
  const want = [...picked.known.map((d) => `known:${d.docId}`), ...picked.clean.map((d) => `clean:${d.docId}`)].sort().join(",");
  const got = file.docs.map((d) => `${d.group}:${d.docId}`).sort().join(",");
  if (file.docs.some((d) => d.stopReason === "max_tokens")) throw new Error(`${name}: a whole-handbook answer was cut off at the output limit; not publishing.`);
  if (file.stopped || want !== got) throw new Error(`${name}: incomplete (stopped by the cap or missing answers); not publishing baseline.json.`);
}

export function handbookRow(system: "plain-ai" | "plain-ai-with-law", docs: HandbookResult["docs"]): Baseline["handbooks"]["rows"][number] {
  const known = docs.filter((d) => d.group === "known");
  const clean = docs.filter((d) => d.group === "clean");
  return { system, foundKnown: known.filter((d) => d.flags.some((f) => f.matchesKnown)).length, ofKnown: known.length,
    quoteOnPage: docs.reduce((n, d) => n + d.flags.filter((f) => f.onPage).length, 0), quotesGiven: docs.reduce((n, d) => n + d.flags.length, 0),
    flagsOnClean: clean.filter((d) => d.flags.length > 0).length, ofClean: clean.length,
    usd: docs.reduce((n, d) => n + d.usd, 0) / docs.length, seconds: docs.reduce((n, d) => n + d.seconds, 0) / docs.length };
}

const ledgerSum = async (path: string) => (await readFile(path, "utf8")).split("\n").filter(Boolean)
  .reduce((n, line) => n + (JSON.parse(line) as { costUsd: number }).costUsd, 0);

/** The live handbook count and data date, read from the published index files (California + Illinois). */
export async function liveCount() {
  const [ca, il] = await Promise.all(["public-data/live/index.json", "public-data/live/states/il/index.json"].map(async (p) => PublicIndexSchema.parse(await readJson(join(process.cwd(), p)))));
  return { handbooks: ca.counts.handbooksRead + il.counts.handbooksRead, ca: ca.counts.handbooksRead, il: il.counts.handbooksRead, dataDate: ca.dataDate > il.dataDate ? ca.dataDate : il.dataDate };
}

/** By the Book's real cost per handbook: every paid call in its California + Illinois ledgers ÷ handbooks it read. */
async function byTheBookScale() {
  const [caUsd, ilUsd, count] = await Promise.all([ledgerSum(join(DATA_DIR, "ai-ledger.jsonl")), ledgerSum(join(DATA_DIR, "states/il/ai-ledger.jsonl")), liveCount()]);
  return { usd: caUsd + ilUsd, caUsd, ilUsd, handbooks: count.handbooks, usdPerHandbook: (caUsd + ilUsd) / count.handbooks };
}

function scaleRows(btb: Awaited<ReturnType<typeof byTheBookScale>>, plain: Baseline["handbooks"]["rows"][number], withLaw: Baseline["handbooks"]["rows"][number]): Baseline["scale"] {
  return [
    { system: "by-the-book", usdPerHandbook: btb.usdPerHandbook, laws: "all",
      basis: `Real spend: every paid AI call in its California and Illinois ledgers ($${btb.usd.toFixed(4)}, test runs and re-asks included, every law it read) ÷ the handbooks it read (counts.handbooksRead in public-data/live index.json + states/il/index.json when this file was made).` },
    { system: "plain-ai", usdPerHandbook: plain.usd, laws: "one", basis: "Measured: average $ per whole handbook on the 20-handbook test, recess law only, law named but not given." },
    { system: "plain-ai-with-law", usdPerHandbook: withLaw.usd, laws: "one", basis: "Measured: average $ per whole handbook on the 20-handbook test, recess law only, with the exact law text." },
  ];
}

async function publish() {
  const [searchFile, passageFile, picked, handbookFile, lawFile] = await Promise.all([
    readJson<{ rows: Array<Baseline["search"][number]> }>(join(OUT, "search.json")),
    readJson<{ rows: Baseline["passages"]; stopped: string | null }>(join(OUT, "passages-result.json")),
    readJson<Picked>(join(OUT, "handbooks.json")),
    readJson<HandbookFile>(join(OUT, HANDBOOK_VARIANTS.plain.resultFile)),
    readJson<HandbookFile>(join(OUT, HANDBOOK_VARIANTS.withLaw.resultFile)),
  ]);
  // A run stopped by the cap is never published as if it were complete.
  checkHandbookRun(handbookFile, picked, "plain AI, whole handbooks");
  checkHandbookRun(lawFile, picked, "plain AI + law text, whole handbooks");
  const sets = new Set(HIDDEN_SETS.map((s) => s.set));
  if (passageFile.stopped || [...sets].some((set) => {
    // Plain rows are only written for a fully answered set: one per answer key, the same keys as By the Book's rows.
    const keysOf = (system: string) => passageFile.rows.filter((r) => r.set === set && r.system === system).map((r) => r.keyName).sort().join(",");
    return !keysOf("by-the-book") || keysOf("plain-ai") !== keysOf("by-the-book") || keysOf("plain-ai-with-law") !== keysOf("by-the-book");
  })) {
    throw new Error("A paid passage step is incomplete (stopped by the cap or missing answers); not publishing baseline.json.");
  }
  const btb = await byTheBookHandbooks(picked);
  const plainRow = handbookRow("plain-ai", handbookFile.docs);
  const lawRow = handbookRow("plain-ai-with-law", lawFile.docs);
  const btbScale = await byTheBookScale();
  const baseline = BaselineSchema.parse({
    generatedAt: new Date().toISOString(),
    model: MODEL_PRICING.model,
    search: searchFile.rows.map(({ ruleId, state, word, handbooksWithWord, handbooksClear, pagesWithWord, pagesClear }) => ({ ruleId, state, word, handbooksWithWord, handbooksClear, pagesWithWord, pagesClear })),
    passages: passageFile.rows,
    handbooks: { n: handbookFile.docs.length, seed: handbookFile.seed, rows: [btb.row, plainRow, lawRow] },
    scale: scaleRows(btbScale, plainRow, lawRow),
  });
  await writeJson(join(process.cwd(), "public-data/live/baseline.json"), baseline);
  await writeJson(join(OUT, "by-the-book-handbooks.json"), { ...btb, scale: btbScale });
  console.log(JSON.stringify({ handbooks: baseline.handbooks.rows, scale: baseline.scale }, null, 1));
  await printScale();
}

/** The same job at scale, with the live count read now (never stored, never typed). */
async function printScale() {
  const baseline = BaselineSchema.parse(await readJson(join(process.cwd(), "public-data/live/baseline.json")));
  const count = await liveCount();
  console.log(`Live handbook count (public-data/live index files, data date ${count.dataDate}, read ${new Date().toISOString()}): ${count.handbooks} (CA ${count.ca} + IL ${count.il})`);
  for (const r of baseline.scale) console.log(`${r.system.padEnd(18)} $${r.usdPerHandbook.toFixed(5)} per handbook (${r.laws === "all" ? "all laws" : "one law"}) × ${count.handbooks} = $${atScale(r.usdPerHandbook, count.handbooks).toFixed(2)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const command = process.argv[2];
  const client = process.argv.includes("--live") ? liveClient() : null;
  const steps: Record<string, () => Promise<void>> = { search, pick, passages: () => passages(client), handbooks: () => handbooks(client, HANDBOOK_VARIANTS.plain), "handbooks-law": () => handbooks(client, HANDBOOK_VARIANTS.withLaw), scale: printScale, publish };
  const step = steps[command ?? ""];
  if (!step) { console.error("Use: search | pick | passages [--live] | handbooks [--live] | handbooks-law [--live] | scale | publish"); process.exitCode = 1; }
  else step().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}

export { SEED };
