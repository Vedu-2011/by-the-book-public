import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { MODEL_PRICING } from "@/engine/reader";
import { DATA_DIR } from "@/scripts/baseline-data";

// One plain model call per question, saved to disk, so a paid question is asked once and every rerun reuses the answer.
// Its own ledger ($DATA_DIR/baseline/ai-ledger.jsonl) and a hard cap for the whole job (prompts/baseline-claude.md: $3.00).

export const BASELINE_DIR = join(DATA_DIR, "baseline");
export const CAP_USD = 3.0;

export type PlainClient = {
  messages: {
    create(input: { model: string; max_tokens: number; messages: Array<{ role: "user"; content: string }> }):
      Promise<{ content: Array<{ type: string; text?: string }>; usage: { input_tokens: number; output_tokens: number }; stop_reason?: string | null }>;
    countTokens(input: { model: string; messages: Array<{ role: "user"; content: string }> }): Promise<{ input_tokens: number }>;
  };
};

export type SavedAnswer = {
  kind: string; id: string; promptHash: string; model: string; text: string;
  inputTokens: number; outputTokens: number; costUsd: number; seconds: number; stopReason: string | null; at: string;
};

/** Haiku 5.5 price (platform.claude.com/docs/en/models/haiku-5-5/overview, read 2026-11-28): 5× above 100k input tokens. */
export const LONG_PROMPT_TOKENS = 100_000;
export const cost = (input: number, output: number) => {
  const long = input > LONG_PROMPT_TOKENS ? 5 : 1;
  return (input * MODEL_PRICING.inputUsdPerMillion * long + output * MODEL_PRICING.outputUsdPerMillion * long) / 1_000_000;
};

export const promptHash = (prompt: string) => createHash("sha256").update(prompt).digest("hex").slice(0, 12);
const answerPath = (kind: string, id: string, hash: string) => join(BASELINE_DIR, "answers", kind, `${id}-${hash}.json`);

export async function readSaved(kind: string, id: string, prompt: string): Promise<SavedAnswer | null> {
  try { return JSON.parse(await readFile(answerPath(kind, id, promptHash(prompt)), "utf8")) as SavedAnswer; }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}

export async function ledgerTotal(): Promise<number> {
  try {
    const text = await readFile(join(BASELINE_DIR, "ai-ledger.jsonl"), "utf8");
    return text.split("\n").filter(Boolean).reduce((sum, line) => sum + (JSON.parse(line) as { costUsd: number }).costUsd, 0);
  } catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0; throw error; }
}

/** Spend guard shared by every call in this process: ledger total so far + money reserved by calls in flight. */
export class Budget {
  private reserved = 0;
  constructor(private spent: number, readonly cap: number = CAP_USD) {}
  reserve(usd: number): boolean {
    if (this.spent + this.reserved + usd > this.cap) return false;
    this.reserved += usd;
    return true;
  }
  settle(reservedUsd: number, actualUsd: number) { this.reserved -= reservedUsd; this.spent += actualUsd; }
  get total() { return this.spent; }
}

export class CapReached extends Error {}

/** The saved answer, or one live call (never a second one for the same prompt). Throws CapReached instead of overspending. */
export async function ask(client: PlainClient | null, budget: Budget, kind: string, id: string, prompt: string, maxTokens: number, inputTokens?: number): Promise<SavedAnswer> {
  const saved = await readSaved(kind, id, prompt);
  if (saved) return saved;
  if (!client) throw new Error(`No saved answer for ${kind}/${id} and no live client (run with --live).`);
  const estimate = cost(inputTokens ?? Math.ceil(prompt.length / 3), maxTokens);
  if (!budget.reserve(estimate)) throw new CapReached(`Stopped before ${kind}/${id}: $${budget.total.toFixed(4)} spent, the next call could pass $${budget.cap.toFixed(2)}.`);
  const started = Date.now();
  let response: Awaited<ReturnType<PlainClient["messages"]["create"]>>;
  try {
    response = await client.messages.create({ model: MODEL_PRICING.model, max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] });
  } catch (error) {
    // The provider may have billed a call that failed on our side: keep the whole reservation counted for this run.
    budget.settle(estimate, estimate);
    throw error;
  }
  const seconds = (Date.now() - started) / 1000;
  const usd = cost(response.usage.input_tokens, response.usage.output_tokens);
  budget.settle(estimate, usd);
  const answer: SavedAnswer = {
    kind, id, promptHash: promptHash(prompt), model: MODEL_PRICING.model,
    text: response.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n"),
    inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens, costUsd: usd, seconds,
    stopReason: response.stop_reason ?? null, at: new Date().toISOString(),
  };
  await mkdir(join(BASELINE_DIR, "answers", kind), { recursive: true });
  await appendFile(join(BASELINE_DIR, "ai-ledger.jsonl"), `${JSON.stringify({ at: answer.at, kind, id, model: answer.model, inputTokens: answer.inputTokens, outputTokens: answer.outputTokens, costUsd: usd })}\n`);
  await writeFile(answerPath(kind, id, answer.promptHash), `${JSON.stringify(answer, null, 2)}\n`);
  return answer;
}

/** Run tasks a few at a time; the first CapReached stops new work (answers already saved stay saved). */
export async function pool<T, R>(items: readonly T[], size: number, run: (item: T) => Promise<R>): Promise<{ done: R[]; stopped: string | null }> {
  const done: R[] = [];
  let next = 0;
  let stopped: string | null = null;
  const worker = async () => {
    while (stopped === null && next < items.length) {
      const item = items[next++];
      try { done.push(await run(item)); }
      catch (error) { if (error instanceof CapReached) stopped = error.message; else throw error; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return { done, stopped };
}

export function liveClient(): PlainClient {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is required for --live.");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const imported = require("@anthropic-ai/sdk") as { default?: new (o: { apiKey: string }) => PlainClient };
  const Anthropic = (imported.default ?? imported) as unknown as new (o: { apiKey: string }) => PlainClient;
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}
