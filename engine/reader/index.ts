import { createHash } from "node:crypto";
import { appendFile, mkdir, open, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { z } from "zod";
import { ReadingSchema, type Reading, type RuleCard } from "@/lib/schema";

export const MODEL_PRICING = {
  model: "claude-haiku-5-5",
  inputUsdPerMillion: 0.1,
  outputUsdPerMillion: 0.5,
} as const;

// 700 cut off 94 of 172 Card 2 answers on Nov 26 (long defiance passages); a cut-off answer is a lost read.
const MAX_OUTPUT_TOKENS = 1500;
const MAX_ATTEMPTS = 2;
const PERSONAL_CONTACT = /[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?\d[\d ().-]{7,}\d)/;
const READING_OUTPUT_SCHEMA = JSON.parse(JSON.stringify(z.toJSONSchema(ReadingSchema))) as Record<string, unknown>;

export type MessageClient = {
  messages: {
    countTokens(input: { model: string; messages: Array<{ role: "user"; content: string }> }): Promise<{ input_tokens: number }>;
    create(input: {
      model: string;
      max_tokens: number;
      output_config: { format: { type: "json_schema"; schema: Record<string, unknown> } };
      messages: Array<{ role: "user"; content: string }>;
    }, options?: { timeout?: number }): Promise<{ content: Array<{ type: string; text?: string }>; usage: { input_tokens: number; output_tokens: number }; stop_reason?: string | null }>;
  };
};

type LedgerRow = {
  at: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
  stopReason?: string | null;
  costUsd: number;
  runningTotalUsd: number;
};

export type ReaderOptions = {
  mode?: "replay" | "live";
  recordingsDir?: string;
  dataDir?: string;
  budgetUsd?: number;
  model?: string;
  client?: MessageClient;
  onNetworkCall?: () => void;
  onUsage?: (usage: { inputTokens: number; outputTokens: number; costUsd: number }) => void;
  onReserve?: (estimatedCostUsd: number) => void;
  requestTimeoutMs?: number;
};

export function unclearReading(why: string): Reading {
  return { verdict: "unclear", quote: "", isPunishment: false, gradesNamed: null, safetyExceptionOnly: false, why };
}

export function readingPrompt(card: RuleCard, passage: string, retry = false) {
  return [
    card.question,
    "Return only a JSON object with exactly these fields: verdict (conflict|no_conflict|unclear), quote (exact 6–60 word passage quote, or empty string), isPunishment (boolean), gradesNamed (string or null), safetyExceptionOnly (boolean), why (short string).",
    "Output valid JSON only. Do not add markdown fences, an introduction, or text after the JSON object.",
    "Only report what this passage says. Do not infer a handbook year, school scope, or law beyond the question.",
    "Never include a student or staff name, email address, or phone number. If a passage contains one, return verdict unclear with an empty quote.",
    retry ? "Your prior response was invalid. Follow the exact JSON shape." : "",
    `PASSAGE:\n${passage}`,
  ].filter(Boolean).join("\n\n");
}

/** Fingerprint of the question the model is asked (card question + fixed instructions, not the passage). */
export function promptVersion(card: RuleCard): string {
  return createHash("sha256").update(readingPrompt(card, "")).digest("hex").slice(0, 12);
}

/** Fingerprint of the passage text, so a saved answer is never reused for different words under the same key. */
export function passageVersion(passage: string): string {
  return createHash("sha256").update(passage).digest("hex").slice(0, 12);
}

/**
 * A saved answer made with this exact question for this exact passage, or null. Answers saved on Nov 25 before the
 * passage fingerprint existed carry only `prompt`; their keys already contain a hash of the passage text.
 */
async function savedAnswer(recordingsDir: string, key: string, version: string, passage: string): Promise<Reading | null> {
  try {
    const saved = JSON.parse(await readFile(recordingPath(recordingsDir, key), "utf8"));
    if (saved.prompt !== version) return null;
    if (saved.passage !== undefined && saved.passage !== passageVersion(passage)) return null;
    return ReadingSchema.parse(saved.reading);
  } catch {
    return null;
  }
}

function recordingPath(dir: string, key: string) {
  return join(/*turbopackIgnore: true*/ dir, `${encodeURIComponent(key)}.json`);
}

function readCost(inputTokens: number, outputTokens: number) {
  return inputTokens * MODEL_PRICING.inputUsdPerMillion / 1_000_000
    + outputTokens * MODEL_PRICING.outputUsdPerMillion / 1_000_000;
}

async function acquireLedgerLock(lockPath: string): Promise<() => Promise<void>> {
  await mkdir(dirname(lockPath), { recursive: true });
  let handle;
  try {
    handle = await open(lockPath, "wx", 0o600);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new Error("Another live AI request holds the ledger lock; no generation call was made.");
    }
    throw error;
  }
  try {
    await handle.writeFile(`${JSON.stringify({ pid: process.pid, at: new Date().toISOString() })}\n`);
  } catch (error) {
    await handle.close();
    await unlink(lockPath).catch(() => undefined);
    throw error;
  }
  return async () => {
    await handle.close();
    await unlink(lockPath);
  };
}

async function currentSpend(ledgerPath: string) {
  let source: string;
  try {
    source = await readFile(ledgerPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0;
    throw error;
  }
  let total = 0;
  for (const [index, line] of source.split("\n").filter(Boolean).entries()) {
    try {
      const row = JSON.parse(line) as Partial<LedgerRow>;
      if (typeof row.costUsd !== "number" || !Number.isFinite(row.costUsd) || row.costUsd < 0) throw new Error("invalid cost");
      total += row.costUsd;
    } catch {
      throw new Error(`Invalid AI ledger row ${index + 1}`);
    }
  }
  return total;
}

function parseAnswer(text: string): Reading | null {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return ReadingSchema.parse(JSON.parse(cleaned));
  } catch {
    return null;
  }
}

export type AskSpec<T> = { prompt: (retry: boolean) => string; schema: Record<string, unknown>; parse: (text: string) => T | null };

/** One paid model call (with one retry on an invalid answer), inside the ledger lock and the budget guard. */
export async function askModel<T>(spec: AskSpec<T>, options: ReaderOptions): Promise<T | null> {
  const client = options.client;
  const budgetUsd = options.budgetUsd ?? Number(process.env.AI_BUDGET_USD);
  const dataDir = options.dataDir ?? process.env.DATA_DIR;
  if (!client) throw new Error("Live reader requires an Anthropic SDK client.");
  if (!Number.isFinite(budgetUsd) || budgetUsd <= 0) throw new Error("AI_BUDGET_USD must be a positive number in live mode.");
  if (!dataDir) throw new Error("DATA_DIR is required in live mode.");
  const model = options.model ?? process.env.READER_MODEL ?? MODEL_PRICING.model;
  if (model !== MODEL_PRICING.model) {
    throw new Error(`Unsupported reader model ${model}; budget pricing is configured only for ${MODEL_PRICING.model}.`);
  }
  const ledgerPath = join(/*turbopackIgnore: true*/ dataDir, "ai-ledger.jsonl");
  const lockPath = join(/*turbopackIgnore: true*/ dataDir, "ai-ledger.lock");

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const messages = [{ role: "user" as const, content: spec.prompt(attempt > 0) }];
    const tokenEstimate = await client.messages.countTokens({ model, messages });
    const releaseLock = await acquireLedgerLock(lockPath);
    let response: Awaited<ReturnType<MessageClient["messages"]["create"]>>;
    try {
      const before = await currentSpend(ledgerPath);
      const reserved = readCost(tokenEstimate.input_tokens, MAX_OUTPUT_TOKENS);
      if (before + reserved > budgetUsd) throw new Error(`AI budget guard stopped before call: $${(before + reserved).toFixed(6)} would exceed $${budgetUsd.toFixed(2)}.`);
      options.onReserve?.(reserved);

      options.onNetworkCall?.();
      response = await client.messages.create({
        model,
        max_tokens: MAX_OUTPUT_TOKENS,
        output_config: { format: jsonSchemaOutputFormat(spec.schema as Parameters<typeof jsonSchemaOutputFormat>[0]) },
        messages,
      }, options.requestTimeoutMs ? { timeout: options.requestTimeoutMs } : undefined);
      const actualCost = readCost(response.usage.input_tokens, response.usage.output_tokens);
      const runningTotal = before + actualCost;
      const row: LedgerRow = {
        at: new Date().toISOString(), model,
        inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens,
        inputUsdPerMillion: MODEL_PRICING.inputUsdPerMillion,
        outputUsdPerMillion: MODEL_PRICING.outputUsdPerMillion,
        stopReason: response.stop_reason,
        costUsd: actualCost, runningTotalUsd: runningTotal,
      };
      await appendFile(ledgerPath, `${JSON.stringify(row)}\n`, { encoding: "utf8", flag: "a" });
      options.onUsage?.({ inputTokens: row.inputTokens, outputTokens: row.outputTokens, costUsd: actualCost });
      if (runningTotal > budgetUsd) throw new Error("AI provider usage exceeded the reserved budget; the call was recorded and further calls are stopped.");
    } finally {
      await releaseLock();
    }
    const answerText = response.content.filter((item) => item.type === "text").map((item) => item.text ?? "").join("\n");
    const parsed = spec.parse(answerText);
    if (parsed !== null) return parsed;
  }
  return null;
}

async function saveRecording(recordingsDir: string, key: string, body: Record<string, unknown>) {
  await mkdir(recordingsDir, { recursive: true });
  await writeFile(recordingPath(recordingsDir, key), `${JSON.stringify(body, null, 2)}\n`, "utf8");
}

const safeReading = (reading: Reading) =>
  PERSONAL_CONTACT.test(`${reading.quote} ${reading.why}`) ? unclearReading("The model answer included contact details and was not saved.") : reading;

/** Uses saved answers by default. Live mode requires an injected Anthropic SDK client and an explicit budget. */
export async function readPassage(card: RuleCard, key: string, passage: string, options: ReaderOptions = {}): Promise<Reading> {
  const mode = options.mode ?? (process.env.AI_MODE === "live" ? "live" : "replay");
  const recordingsDir = options.recordingsDir ?? join(/*turbopackIgnore: true*/ process.cwd(), "tests/engine/recordings");
  if (mode === "replay") return replayReading(recordingsDir, key);

  if (PERSONAL_CONTACT.test(passage)) return unclearReading("The shortlisted passage includes contact details, so it was not sent to the model.");

  // Resume: an answer saved with this exact question is reused, so a stopped run never pays twice.
  const version = promptVersion(card);
  const reused = await savedAnswer(recordingsDir, key, version, passage);
  if (reused) return reused;

  const parsed = await askModel({ prompt: (retry) => readingPrompt(card, passage, retry), schema: READING_OUTPUT_SCHEMA, parse: parseAnswer }, options);
  if (parsed) {
    const safe = safeReading(parsed);
    await saveRecording(recordingsDir, key, { reading: safe, prompt: version, passage: passageVersion(passage) });
    return safe;
  }
  const unclear = unclearReading("The model returned an invalid answer twice.");
  await saveRecording(recordingsDir, key, { reading: unclear });
  return unclear;
}

async function replayReading(recordingsDir: string, key: string): Promise<Reading> {
  try {
    const saved = JSON.parse(await readFile(recordingPath(recordingsDir, key), "utf8"));
    return ReadingSchema.parse(saved.reading ?? saved);
  } catch {
    return unclearReading("No valid replay recording exists for this passage.");
  }
}

// ---- One read for several cards ------------------------------------------------------------------------------------

const READING_OBJECT_SCHEMA = Object.fromEntries(Object.entries(READING_OUTPUT_SCHEMA).filter(([name]) => name !== "$schema"));

export function multiReadingPrompt(cards: RuleCard[], passage: string, retry = false) {
  return [
    "Answer each question below about the SAME handbook passage. Answer every question on its own, as if it were the only question.",
    ...cards.map((card) => `QUESTION ${card.id}:\n${card.question}`),
    `Return only a JSON object {"answers": {...}} with one entry for each question id (${cards.map((card) => card.id).join(", ")}). Each entry has exactly these fields: verdict (conflict|no_conflict|unclear), quote (exact 6–60 word passage quote, or empty string), isPunishment (boolean), gradesNamed (string or null), safetyExceptionOnly (boolean), why (short string).`,
    "Output valid JSON only. Do not add markdown fences, an introduction, or text after the JSON object.",
    "Only report what this passage says. Do not infer a handbook year, school scope, or law beyond the questions.",
    "Never include a student or staff name, email address, or phone number. If a passage contains one, return verdict unclear with an empty quote for every question.",
    retry ? "Your prior response was invalid. Follow the exact JSON shape." : "",
    `PASSAGE:\n${passage}`,
  ].filter(Boolean).join("\n\n");
}

function multiSchema(cards: RuleCard[]): Record<string, unknown> {
  const ids = cards.map((card) => card.id);
  return {
    type: "object",
    properties: {
      answers: { type: "object", properties: Object.fromEntries(ids.map((id) => [id, READING_OBJECT_SCHEMA])), required: ids, additionalProperties: false },
    },
    required: ["answers"],
    additionalProperties: false,
  };
}

function parseMultiAnswer(text: string, cards: RuleCard[]): Map<string, Reading> | null {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    const answers = (JSON.parse(cleaned) as { answers?: Record<string, unknown> }).answers ?? {};
    return new Map(cards.map((card) => [card.id, ReadingSchema.parse(answers[card.id])] as const));
  } catch {
    return null;
  }
}

/**
 * One passage, several cards. Saved answers are kept per card (keyed by that card's question + this passage), so a
 * card already answered is never asked again. Cards still unanswered go into ONE model call; a single remaining card
 * uses the plain one-card prompt (the same question as before, so saved answers stay valid).
 */
export async function readPassageForCards(cards: RuleCard[], keys: ReadonlyMap<string, string>, passage: string, options: ReaderOptions = {}): Promise<Map<string, Reading>> {
  const keyOf = (card: RuleCard) => {
    const key = keys.get(card.id);
    if (!key) throw new Error(`No recording key for card ${card.id}.`);
    return key;
  };
  const mode = options.mode ?? (process.env.AI_MODE === "live" ? "live" : "replay");
  const recordingsDir = options.recordingsDir ?? join(/*turbopackIgnore: true*/ process.cwd(), "tests/engine/recordings");
  const out = new Map<string, Reading>();
  if (mode === "replay") {
    for (const card of cards) out.set(card.id, await replayReading(recordingsDir, keyOf(card)));
    return out;
  }
  if (PERSONAL_CONTACT.test(passage)) {
    for (const card of cards) out.set(card.id, unclearReading("The shortlisted passage includes contact details, so it was not sent to the model."));
    return out;
  }
  const remaining: RuleCard[] = [];
  for (const card of cards) {
    const reused = await savedAnswer(recordingsDir, keyOf(card), promptVersion(card), passage);
    if (reused) out.set(card.id, reused);
    else remaining.push(card);
  }
  if (remaining.length === 1) {
    out.set(remaining[0].id, await readPassage(remaining[0], keyOf(remaining[0]), passage, { ...options, mode: "live", recordingsDir }));
    return out;
  }
  if (remaining.length === 0) return out;
  const parsed = await askModel({
    prompt: (retry) => multiReadingPrompt(remaining, passage, retry),
    schema: multiSchema(remaining),
    parse: (text) => parseMultiAnswer(text, remaining),
  }, options);
  for (const card of remaining) {
    const reading = parsed?.get(card.id);
    const safe = reading ? safeReading(reading) : unclearReading("The model returned an invalid answer twice.");
    await saveRecording(recordingsDir, keyOf(card), reading
      ? { reading: safe, prompt: promptVersion(card), passage: passageVersion(passage), askedWith: remaining.map((c) => c.id) }
      : { reading: safe });
    out.set(card.id, safe);
  }
  return out;
}
