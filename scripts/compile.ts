import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { compileLaw, promptHash, type Compilation } from "@/engine/compiler/compile";
import { lawBody } from "@/engine/compiler/checks";
import type { PromptVariant } from "@/engine/compiler/prompt";
import { DATA_DIR } from "@/scripts/baseline-data";

// The law compiler runner (docs/COMPILER.md).
//   npx tsx scripts/compile.ts compile [--live] [--laws a,b]   compile every law twice (A and B; Sonnet B for ca-49056)
//   npx tsx scripts/compile.ts check                            code checks, Z3 comparisons, test cases → bench/compiler/REPORT.md
//   npx tsx scripts/compile.ts replay                           the law-change replay (49056 older vs current), no AI
// Without --live every answer comes from bench/compiler/answers (committed), so anyone can rerun it at $0.

loadEnvConfig(process.cwd());

export const BENCH = join(process.cwd(), "bench/compiler");
const ANSWERS = join(BENCH, "answers");
const LEDGER_DIR = join(DATA_DIR, "compiler");
export const CAP_USD = 0.6;
const MAX_TOKENS = 8000;

export const PRICES: Record<string, { in: number; out: number }> = {
  "claude-haiku-5-5": { in: 0.1, out: 0.5 },
  "claude-sonnet-5-5": { in: 2, out: 10 },
};

export type LawSpec = { id: string; file: string; url: string; read: string; hand?: string; note?: string };

/** Laws to compile (B4): the four with hand-written rules, the saved texts with no rule yet, and the two 49056 test texts. */
export const LAWS: LawSpec[] = [
  { id: "ca-49056", file: "engine/logic/laws/edc-49056.md", url: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=49056", read: "2026-11-28", hand: "ca-recess" },
  { id: "ca-48900", file: "docs/law-audit/official/ca-edc-48900.md", url: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48900", read: "2026-11-29", hand: "ca-defiance" },
  { id: "il-27-715", file: "docs/law-audit/official/il-105-5-27-715.md", url: "https://www.ilga.gov/Documents/legislation/ilcs/documents/010500050K27-715.htm", read: "2026-11-29", hand: "il-recess" },
  { id: "mn-121a-611", file: "engine/compiler/fixtures/mn-121a-611.md", url: "https://www.revisor.mn.gov/statutes/2026/cite/121A.611", read: "2026-11-27", hand: "mn-recess" },
  { id: "ca-48901-1", file: "docs/law-audit/official/ca-edc-48901-1.md", url: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48901.1", read: "2026-11-29" },
  { id: "ca-48900-5", file: "docs/law-audit/official/ca-edc-48900-5.md", url: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48900.5", read: "2026-11-29" },
  { id: "ca-48910", file: "docs/law-audit/official/ca-edc-48910.md", url: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=48910", read: "2026-11-29" },
  { id: "ca-51222", file: "docs/law-audit/official/ca-edc-51222.md", url: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=51222", read: "2026-11-29" },
  { id: "ct-10-221o", file: "engine/laws/ct-10-221o.md", url: "https://www.cga.ct.gov/2025/pub/chap_170.htm", read: "2026-11-27" },
  { id: "ok-11-103-9", file: "engine/logic/laws/ok-70-11-103-9.md", url: "https://www.oklegislature.gov/cf_pdf/2025-26%20ENR/SB/SB1481%20ENR.PDF", read: "2026-11-29", hand: "ok-recess" },
  { id: "ca-49056-older", file: "engine/compiler/fixtures/edc-49056-older.md", url: "https://legiscan.com/CA/text/SB291/id/2845930/California-2023-SB291-Chaptered.html", read: "2026-11-25", note: "older text, kept for the replay" },
  { id: "ca-49056-changed", file: "engine/compiler/fixtures/edc-49056-changed.md", url: "", read: "2026-11-29", note: "MADE-UP test text (25 minutes; parent-consent exception)" },
];

/** Which compilations run: A and B on Haiku for every law, plus B on Sonnet for the current 49056 (a second model). */
export const RUNS: Array<{ variant: PromptVariant; model: string; only?: string[] }> = [
  { variant: "A", model: "claude-haiku-5-5" },
  { variant: "B", model: "claude-haiku-5-5" },
  { variant: "B", model: "claude-sonnet-5-5", only: ["ca-49056"] },
];

export const runName = (lawId: string, variant: PromptVariant, model: string) => `${lawId}.${variant}${model === "claude-haiku-5-5" ? "" : `.${model.replace(/^claude-/, "")}`}`;
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

type Saved = { name: string; round: number; model: string; promptHash: string; lawHash: string; prompt: string; text: string; inputTokens: number; outputTokens: number; costUsd: number; at: string };

export type AskStore = { answers: string; ledgerDir: string; capUsd: number };
const ROUND_ONE: AskStore = { answers: ANSWERS, ledgerDir: LEDGER_DIR, capUsd: CAP_USD };

export async function spentSoFar(ledgerDir = LEDGER_DIR): Promise<number> {
  try {
    return (await readFile(join(ledgerDir, "ai-ledger.jsonl"), "utf8")).split("\n").filter(Boolean).reduce((n, l) => n + (JSON.parse(l) as { costUsd: number }).costUsd, 0);
  } catch {
    return 0;
  }
}

export type Client = { messages: { create(i: { model: string; max_tokens: number; messages: Array<{ role: "user"; content: string }> }): Promise<{ content: Array<{ type: string; text?: string }>; usage: { input_tokens: number; output_tokens: number }; stop_reason?: string | null }> } };

export function liveClient(): Client {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is required for --live.");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const imported = require("@anthropic-ai/sdk") as { default?: new (o: { apiKey: string }) => Client };
  const Anthropic = (imported.default ?? imported) as unknown as new (o: { apiKey: string }) => Client;
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

/** A saved answer when one exists for this exact prompt and law text; else (live only) one paid call inside the cap. */
export function asker(name: string, model: string, variant: PromptVariant, lawText: string, client: Client | null, spent: { usd: number }, store: AskStore = ROUND_ONE) {
  const { answers: ANSWERS, ledgerDir: LEDGER_DIR, capUsd: CAP_USD } = store;
  return async (prompt: string, round: number): Promise<string> => {
    const file = join(ANSWERS, `${name}.r${round}.json`);
    const saved = await readFile(file, "utf8").then((t) => JSON.parse(t) as Saved).catch(() => null);
    if (saved && saved.prompt === sha(prompt)) return saved.text;
    if (!client) throw new Error(`No saved answer for ${name} round ${round} (run with --live to compile it).`);
    const price = PRICES[model];
    const reserve = (prompt.length / 3) * price.in / 1e6 + MAX_TOKENS * price.out / 1e6;
    const before = await spentSoFar(LEDGER_DIR);
    if (before + reserve > CAP_USD) throw new Error(`Cap: $${before.toFixed(4)} spent + $${reserve.toFixed(4)} reserved would pass $${CAP_USD}.`);
    const res = await client.messages.create({ model, max_tokens: MAX_TOKENS, messages: [{ role: "user", content: prompt }] });
    const costUsd = (res.usage.input_tokens * price.in + res.usage.output_tokens * price.out) / 1e6;
    spent.usd += costUsd;
    await mkdir(LEDGER_DIR, { recursive: true });
    await appendFile(join(LEDGER_DIR, "ai-ledger.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), name, round, model, inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens, stopReason: res.stop_reason, costUsd, runningTotalUsd: before + costUsd })}\n`);
    const text = res.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n");
    const out: Saved = { name, round, model, promptHash: promptHash(variant), lawHash: sha(lawText), prompt: sha(prompt), text, inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens, costUsd, at: new Date().toISOString() };
    await mkdir(ANSWERS, { recursive: true });
    await writeFile(file, `${JSON.stringify(out, null, 2)}\n`);
    return text;
  };
}

export async function readLaw(law: LawSpec) {
  const text = await readFile(join(process.cwd(), law.file), "utf8");
  return { text, body: lawBody(text), hash: sha(text) };
}

/** Compile every law with every run (replay by default). Returns the compilations; writes bench/compiler/rules/*.json. */
export async function compileAll(live: boolean, only?: string[]): Promise<Compilation[]> {
  const client = live ? liveClient() : null;
  const spent = { usd: 0 };
  const out: Compilation[] = [];
  await mkdir(join(BENCH, "rules"), { recursive: true });
  for (const law of LAWS.filter((l) => !only || only.includes(l.id))) {
    const { text } = await readLaw(law);
    for (const run of RUNS.filter((r) => !r.only || r.only.includes(law.id))) {
      const name = runName(law.id, run.variant, run.model);
      const c = await compileLaw(law.id, text, law.file, run.variant, run.model, asker(name, run.model, run.variant, text, client, spent));
      out.push(c);
      await writeFile(join(BENCH, "rules", `${name}.json`), `${JSON.stringify({
        draft: true, note: "Compiled by AI from the law text, then checked by code. A draft until a person has read every line against the law.",
        compiledFrom: { lawFile: law.file, url: law.url, read: law.read, lawHash: sha(text), model: run.model, instructions: run.variant, promptHash: promptHash(run.variant), rounds: c.rounds },
        newWords: c.law?.newWords ?? [], checks: c.final, rule: c.rule,
      }, null, 2)}\n`);
      console.log(`${name}: ${c.final.parsed ? "parsed" : "NOT PARSED"} · rounds ${c.rounds} · word misses ${c.final.wordMisses.length} · coverage gaps ${c.final.coverageGaps.length} · new words ${c.law?.newWords.length ?? "—"}${live ? ` · $${spent.usd.toFixed(4)} this run` : ""}`);
    }
  }
  if (live) console.log(`this run $${spent.usd.toFixed(4)} · all compiler calls $${(await spentSoFar()).toFixed(4)} of $${CAP_USD}`);
  return out;
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const only = args.includes("--laws") ? args[args.indexOf("--laws") + 1].split(",") : undefined;
  if (command === "compile") { await compileAll(args.includes("--live"), only); return; }
  if (command === "check") { const { checkAll } = await import("@/scripts/compile-report"); await checkAll(); return; }
  if (command === "replay") { const { lawChangeReplay } = await import("@/scripts/compile-replay"); await lawChangeReplay(); return; }
  console.log("usage: compile.ts compile [--live] [--laws a,b] | check | replay");
}

if (process.argv[1]?.endsWith("scripts/compile.ts")) main().catch(async (e) => {
  console.error(e);
  const { closeZ3 } = await import("@/engine/logic/z3check");
  await closeZ3();
  process.exitCode = 1;
});
