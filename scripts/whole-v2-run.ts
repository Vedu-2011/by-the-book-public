import { createHash } from "node:crypto";
import { appendFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fillTemplate, parseHandbookAnswer } from "@/engine/bench/baseline";
import { candidatePages, parseKeyAnswer, type Flag, type KeyItem } from "@/engine/bench/whole-v2";
import { pool, type PlainClient } from "@/scripts/baseline-ai";
import { DATA_DIR, readPages, type Page } from "@/scripts/baseline-data";
import { handbookText } from "@/scripts/baseline";
import { STATES, type Picked, type PickedDoc, type StateCode } from "@/scripts/whole-v2-pick";

// Paid steps of job 081b: plain AI on the 100 whole handbooks, then the two blind answer keys. Every answer is saved once
// ($DATA_DIR/baseline/whole-v2/answers) and reused; its own ledger and a hard $30 cap for the whole job.

export const OUT = join(process.cwd(), "data/bench/whole-handbook-v2");
export const RUN_DIR = join(DATA_DIR, "baseline/whole-v2");
const LEDGER = join(RUN_DIR, "ai-ledger.jsonl");
/** Key prompts stay well under 100k tokens (no long-context price tier anywhere): pages past this are left out and recorded. */
const MAX_KEY_CHARS = 240_000;

/** $ per million tokens (claude-api skill model table, read Dec 23 2026). Haiku: 5× above 100k input tokens (scripts/baseline-ai.ts). */
export const PRICES: Record<string, { input: number; output: number; longAbove?: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5, longAbove: 100_000 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
};
export function priceOf(model: string, input: number, output: number): number {
  const p = PRICES[model];
  if (!p) throw new Error(`No price for ${model}.`);
  const long = p.longAbove && input > p.longAbove ? 5 : 1;
  return ((input * p.input + output * p.output) * long) / 1_000_000;
}

export type Prompts = {
  capUsd: number;
  laws: Record<StateCode, { ruleId: string; law: string; lawName: string; lawText: string; lawGrades: string; words: string[] }>;
  plain: { model: string; maxOutputTokens: number; template: string };
  keyA: { model: string; maxOutputTokens: number; template: string };
  keyB: { model: string; maxOutputTokens: number; template: string };
};
export const readJson = async <T>(path: string) => JSON.parse(await readFile(path, "utf8")) as T;
export const writeJson = (path: string, value: unknown) => writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
export const loadPrompts = () => readJson<Prompts>(join(OUT, "prompts.json"));
export const loadPicked = () => readJson<Picked>(join(OUT, "picked.json"));

export type Saved = { kind: string; id: string; promptHash: string; model: string; text: string; inputTokens: number; outputTokens: number; costUsd: number; seconds: number; stopReason: string | null; at: string };
const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 12);
const answerPath = (kind: string, id: string, h: string) => join(RUN_DIR, "answers", kind, `${id}-${h}.json`);

export async function ledgerTotal(): Promise<number> {
  try { return (await readFile(LEDGER, "utf8")).split("\n").filter(Boolean).reduce((n, l) => n + (JSON.parse(l) as { costUsd: number }).costUsd, 0); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0; throw error; }
}

class Cap extends Error {}
export class Budget {
  private reserved = 0;
  constructor(private spent: number, readonly cap: number) {}
  reserve(usd: number) { if (this.spent + this.reserved + usd > this.cap) return false; this.reserved += usd; return true; }
  settle(r: number, a: number) { this.reserved -= r; this.spent += a; }
  get total() { return this.spent; }
}

export async function readSaved(kind: string, id: string, prompt: string): Promise<Saved | null> {
  try { return JSON.parse(await readFile(answerPath(kind, id, hash(prompt)), "utf8")) as Saved; }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}

/** The saved answer, or exactly one live call. Reserves the worst case first so the cap is never passed. */
async function askModel(client: PlainClient | null, budget: Budget, kind: string, id: string, model: string, prompt: string, maxTokens: number): Promise<Saved> {
  const saved = await readSaved(kind, id, prompt);
  if (saved) return saved;
  if (!client) throw new Error(`No saved answer for ${kind}/${id} (run with --live).`);
  const estimate = priceOf(model, Math.ceil(prompt.length / 3), maxTokens);
  if (!budget.reserve(estimate)) throw new Cap(`Stopped before ${kind}/${id}: $${budget.total.toFixed(4)} spent; the next call could pass $${budget.cap.toFixed(2)}.`);
  const started = Date.now();
  let response: Awaited<ReturnType<PlainClient["messages"]["create"]>>;
  try { response = await client.messages.create({ model, max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] }); }
  catch (error) { budget.settle(estimate, estimate); await appendFile(LEDGER, `${JSON.stringify({ at: new Date().toISOString(), kind, id, model, failed: true, costUsd: 0 })}\n`); throw error; }
  const usd = priceOf(model, response.usage.input_tokens, response.usage.output_tokens);
  budget.settle(estimate, usd);
  const answer: Saved = { kind, id, promptHash: hash(prompt), model, text: response.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n"),
    inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens, costUsd: usd, seconds: (Date.now() - started) / 1000,
    stopReason: response.stop_reason ?? null, at: new Date().toISOString() };
  await mkdir(join(RUN_DIR, "answers", kind), { recursive: true });
  await appendFile(LEDGER, `${JSON.stringify({ at: answer.at, kind, id, model, inputTokens: answer.inputTokens, outputTokens: answer.outputTokens, costUsd: usd })}\n`);
  await writeFile(answerPath(kind, id, answer.promptHash), `${JSON.stringify(answer, null, 2)}\n`);
  return answer;
}

/** Retry an overloaded / rate-limited call a few times (a failed call bills nothing, but the reservation stays counted). */
async function withRetry<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try { return await run(); }
    catch (error) {
      const status = (error as { status?: number }).status;
      if (error instanceof Cap || attempt >= 3 || !(status === 429 || status === 529 || (status ?? 0) >= 500)) throw error;
      await new Promise((r) => setTimeout(r, 15_000 * (attempt + 1)));
    }
  }
}

// ---- Inputs ---------------------------------------------------------------------------------------------------------------

export type Finding = { page: number; quote: string; level: string };

/** By the Book's published findings for each picked handbook's law (clear and possible), deduped by page + quote. */
export async function byTheBookFindings(picked: Picked): Promise<Map<string, Finding[]>> {
  const want = new Map(picked.docs.map((d) => [d.docId, d] as const));
  const out = new Map<string, Finding[]>(picked.docs.map((d) => [d.docId, []]));
  for (const code of Object.keys(STATES) as StateCode[]) {
    const dir = join(process.cwd(), STATES[code].results);
    for (const name of (await readdir(dir)).filter((n) => n.endsWith(".json"))) {
      const r = JSON.parse(await readFile(join(dir, name), "utf8")) as { findings?: Array<{ docId: string; ruleId: string; level: string; quote: string; page: number }> };
      for (const f of r.findings ?? []) {
        const d = want.get(f.docId);
        if (!d || d.state !== code || f.ruleId !== d.ruleId) continue;
        const list = out.get(f.docId)!;
        if (!list.some((x) => x.page === f.page && x.quote === f.quote)) list.push({ page: f.page, quote: f.quote, level: f.level });
      }
    }
  }
  return out;
}

export const pagesFor = (d: PickedDoc) => readPages(STATES[d.state].text, d.docId).then((p) => p ?? []);
const lawTextOf = (p: Prompts, s: StateCode) => readFile(join(process.cwd(), p.laws[s].lawText), "utf8").then((t) => t.trim());

// ---- Plain AI ---------------------------------------------------------------------------------------------------------------

export function plainPrompt(p: Prompts, d: PickedDoc, pages: Page[], lawText: string) {
  const cut = handbookText(pages);
  const law = p.laws[d.state];
  return { cut, prompt: fillTemplate(p.plain.template, { handbook: cut.text, law: law.law, lawText, lawName: law.lawName }) };
}

export async function runPlain(client: PlainClient | null) {
  const [p, picked] = await Promise.all([loadPrompts(), loadPicked()]);
  const budget = new Budget(await ledgerTotal(), p.capUsd);
  const laws = { CA: await lawTextOf(p, "CA"), IL: await lawTextOf(p, "IL") };
  const run = await pool(picked.docs, 4, async (d) => {
    const pages = await pagesFor(d);
    const { cut, prompt } = plainPrompt(p, d, pages, laws[d.state]);
    const a = await withRetry(() => askModel(client, budget, "plain", d.docId, p.plain.model, prompt, p.plain.maxOutputTokens));
    return { docId: d.docId, cut: { pagesSent: cut.pagesSent, pagesTotal: cut.pagesTotal }, usd: a.costUsd, seconds: a.seconds, stopReason: a.stopReason, flags: parseHandbookAnswer(a.text).length };
  });
  console.log(`plain AI: ${run.done.length}/${picked.docs.length} answered · cut off at the size limit ${run.done.filter((r) => r.cut.pagesSent < r.cut.pagesTotal).length} · hit the output limit ${run.done.filter((r) => r.stopReason === "max_tokens").length} · ledger $${budget.total.toFixed(4)}${run.stopped ? ` · STOPPED: ${run.stopped}` : ""}`);
  if (run.stopped) process.exitCode = 1;
}

/** Plain AI's flags per handbook from the saved answers (never a live call). */
export async function plainAnswers(p: Prompts, picked: Picked) {
  const laws = { CA: await lawTextOf(p, "CA"), IL: await lawTextOf(p, "IL") };
  const out = new Map<string, { answer: Saved; flags: Flag[]; pagesSent: number; pagesTotal: number }>();
  for (const d of picked.docs) {
    const pages = await pagesFor(d);
    const { cut, prompt } = plainPrompt(p, d, pages, laws[d.state]);
    const answer = await readSaved("plain", d.docId, prompt);
    if (!answer) throw new Error(`plain AI has no saved answer for ${d.docId}; run: npx tsx scripts/whole-v2.ts plain --live`);
    out.set(d.docId, { answer, flags: parseHandbookAnswer(answer.text), pagesSent: cut.pagesSent, pagesTotal: cut.pagesTotal });
  }
  return out;
}

// ---- Answer keys --------------------------------------------------------------------------------------------------------------

export async function keyPrompt(p: Prompts, which: "keyA" | "keyB", d: PickedDoc, pages: Page[], lawText: string, extraPages: number[]) {
  const law = p.laws[d.state];
  const words = law.words.map((w) => new RegExp(`\\b${w}\\b`, "i"));
  const chosen = candidatePages(pages, words, extraPages);
  const parts: string[] = [];
  let chars = 0, left = 0;
  for (const n of chosen) {
    const part = `=== Page ${n} ===\n${pages.find((pg) => pg.page === n)!.text}`;
    if (chars + part.length > MAX_KEY_CHARS) { left += 1; continue; }
    parts.push(part); chars += part.length + 2;
  }
  const prompt = fillTemplate(p[which].template, { law: law.law, lawText, grades: d.grades.join(", ") || "not listed", lawGrades: law.lawGrades,
    schoolYear: d.schoolYear ?? "not given", pages: parts.join("\n\n") || "(no page of this handbook mentions recess or play time)" });
  return { prompt, pagesShown: chosen.length - left, pagesLeftOut: left };
}

/** Pages a key reads beyond the word search: every page plain AI or By the Book cited (mixed together, never labeled). */
export async function extraPagesFor(p: Prompts, picked: Picked) {
  const [plain, btb] = await Promise.all([plainAnswers(p, picked), byTheBookFindings(picked)]);
  return new Map(picked.docs.map((d) => [d.docId, [...new Set([...plain.get(d.docId)!.flags.map((f) => f.page), ...btb.get(d.docId)!.map((f) => f.page)])]
    .filter((n): n is number => typeof n === "number").sort((a, b) => a - b)]));
}

export async function runKeys(client: PlainClient | null) {
  const [p, picked] = await Promise.all([loadPrompts(), loadPicked()]);
  const budget = new Budget(await ledgerTotal(), p.capUsd);
  const laws = { CA: await lawTextOf(p, "CA"), IL: await lawTextOf(p, "IL") };
  const extra = await extraPagesFor(p, picked);
  const jobs = picked.docs.flatMap((d) => (["keyA", "keyB"] as const).map((which) => ({ d, which })));
  const run = await pool(jobs, 4, async ({ d, which }) => {
    const pages = await pagesFor(d);
    const { prompt, pagesLeftOut } = await keyPrompt(p, which, d, pages, laws[d.state], extra.get(d.docId)!);
    const a = await withRetry(() => askModel(client, budget, which, d.docId, p[which].model, prompt, p[which].maxOutputTokens));
    return { which, stopReason: a.stopReason, pagesLeftOut, items: parseKeyAnswer(a.text).length };
  });
  for (const which of ["keyA", "keyB"] as const) {
    const rows = run.done.filter((r) => r.which === which);
    console.log(`${which}: ${rows.length}/${picked.docs.length} answered · items ${rows.reduce((n, r) => n + r.items, 0)} · output limit ${rows.filter((r) => r.stopReason === "max_tokens").length} · pages left out ${rows.reduce((n, r) => n + r.pagesLeftOut, 0)}`);
  }
  console.log(`ledger $${budget.total.toFixed(4)} of $${p.capUsd.toFixed(2)}${run.stopped ? ` · STOPPED: ${run.stopped}` : ""}`);
  if (run.stopped) process.exitCode = 1;
}

/** Both keys' items per handbook from the saved answers. */
export async function keyAnswers(p: Prompts, picked: Picked) {
  const laws = { CA: await lawTextOf(p, "CA"), IL: await lawTextOf(p, "IL") };
  const extra = await extraPagesFor(p, picked);
  const out = new Map<string, { keyA: KeyItem[]; keyB: KeyItem[]; stop: Array<string | null>; pagesShown: number; usd: number }>();
  for (const d of picked.docs) {
    const pages = await pagesFor(d);
    const got: Partial<Record<"keyA" | "keyB", Saved>> = {};
    let pagesShown = 0;
    for (const which of ["keyA", "keyB"] as const) {
      const k = await keyPrompt(p, which, d, pages, laws[d.state], extra.get(d.docId)!);
      pagesShown = k.pagesShown;
      const a = await readSaved(which, d.docId, k.prompt);
      if (!a) throw new Error(`${which} has no saved answer for ${d.docId}; run: npx tsx scripts/whole-v2.ts keys --live`);
      got[which] = a;
    }
    out.set(d.docId, { keyA: parseKeyAnswer(got.keyA!.text), keyB: parseKeyAnswer(got.keyB!.text), stop: [got.keyA!.stopReason, got.keyB!.stopReason], pagesShown, usd: got.keyA!.costUsd + got.keyB!.costUsd });
  }
  return out;
}

/** $0: prompt sizes and a cost estimate before any paid call (keys: word-search pages only; real runs add cited pages). */
export async function estimate() {
  const [p, picked] = await Promise.all([loadPrompts(), loadPicked()]);
  const laws = { CA: await lawTextOf(p, "CA"), IL: await lawTextOf(p, "IL") };
  let plainUsd = 0, aUsd = 0, bUsd = 0, cut = 0, maxTok = 0;
  for (const d of picked.docs) {
    const pages = await pagesFor(d);
    const pl = plainPrompt(p, d, pages, laws[d.state]);
    const tok = Math.ceil(pl.prompt.length / 3.5);
    maxTok = Math.max(maxTok, tok);
    if (pl.cut.pagesSent < pl.cut.pagesTotal) cut += 1;
    plainUsd += priceOf(p.plain.model, tok, 1500);
    const ka = await keyPrompt(p, "keyA", d, pages, laws[d.state], []);
    aUsd += priceOf(p.keyA.model, Math.ceil(ka.prompt.length / 3.5), 1500);
    bUsd += priceOf(p.keyB.model, Math.ceil(ka.prompt.length / 3.5), 5000);
  }
  console.log(`estimate: plain $${plainUsd.toFixed(2)} (largest ~${maxTok} tokens, ${cut} cut) · keyA $${aUsd.toFixed(2)} · keyB $${bUsd.toFixed(2)} · ledger so far $${(await ledgerTotal()).toFixed(4)}`);
}
