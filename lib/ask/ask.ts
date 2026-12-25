// "Ask your handbook": question → candidate sentences (code) → AI picks among them → code proves each quote →
// verdict from published findings and rule cards (code). Every money step goes through the store's caps.
import { createHash } from "node:crypto";
import type { Finding, RuleCard } from "@/lib/schema";
import { loadHandbookPages, type AskState } from "./corpus";
import { ANSWER_JSON_SCHEMA, ASK_MAX_OUTPUT_TOKENS, ASK_MODEL, askPrompt, costUsd, parseAnswer, type AskClient } from "./model";
import { retrieve, type AskPage } from "./retrieve";
import type { AskStore } from "./store";
import { normalizeQuestion } from "./text";
import { findOnPage, validatePicks } from "./validate";
import { verdictFor, type Verdict } from "./verdict";

export const QUESTION_MIN = 4;
export const QUESTION_MAX = 300;
const CALL_TIMEOUT_MS = 25_000;
/** Reserve this much more than the counted input (the schema the output follows is sent too). */
const RESERVE_INPUT_MARGIN = 1.25;
const RESERVE_INPUT_EXTRA = 500;

export interface AskDoc {
  id: string;
  title: string;
  url: string;
  schoolYear: string | null;
}

export interface SchoolContext {
  state: AskState;
  schoolId: string;
  docs: readonly AskDoc[];
  /** Published findings of switched-on laws. */
  findings: readonly Finding[];
  /** Switched-on rule cards that cover this school. */
  cards: readonly RuleCard[];
}

export interface AskAnswer {
  docId: string;
  page: number;
  quote: string;
  verdict: Verdict;
}

export type AskStatus =
  | "answered" // at least one proven quote
  | "not-found" // nothing in the saved text answers it
  | "no-text" // this school has no saved handbook text
  | "bad-question"
  | "slow-down" // pace limit
  | "resting" // a cap is reached, or no shared counter / no AI key
  | "error";

export interface AskResult {
  status: AskStatus;
  answers: AskAnswer[];
  /** Quotes the AI gave that code could not find on the page (they are never shown). */
  dropped: number;
  cached: boolean;
}

export interface AskDeps {
  store: AskStore | null;
  client: AskClient | null;
  visitor: string;
  /** "2026-12-05" (Pacific). */
  day: string;
  corpusRoot?: string;
  now?: () => Date;
}

const empty = (status: AskStatus): AskResult => ({ status, answers: [], dropped: 0, cached: false });

export function cacheKey(ctx: Pick<SchoolContext, "state" | "schoolId">, question: string): string {
  return createHash("sha256").update(`v2|${ctx.state}|${ctx.schoolId}|${normalizeQuestion(question)}`).digest("hex").slice(0, 40);
}

function loadPages(ctx: SchoolContext, root?: string): AskPage[] {
  return ctx.docs.flatMap((d) => loadHandbookPages(ctx.state, d.id, root) ?? []);
}

export async function askHandbook(ctx: SchoolContext, question: string, deps: AskDeps): Promise<AskResult> {
  const q = question.trim();
  if (q.length < QUESTION_MIN || q.length > QUESTION_MAX) return empty("bad-question");
  if (!deps.store) return empty("resting");
  const store = deps.store;

  if (!(await store.pace(deps.visitor))) return empty("slow-down");

  const key = cacheKey(ctx, q);
  const hit = await store.getCache(key);
  if (hit) {
    // Only the proven quotes are reused; the verdict is worked out again from today's findings and cards.
    // Each saved quote is checked against today's saved text again (a re-saved handbook may have changed).
    const saved = JSON.parse(hit) as AskResult;
    const pagesNow = saved.answers.length ? loadPages(ctx, deps.corpusRoot) : [];
    const answers = saved.answers
      .filter((a) => {
        const page = pagesNow.find((p) => p.docId === a.docId && p.page === a.page);
        return page !== undefined && findOnPage(page.text, a.quote) !== null;
      })
      .map((a) => ({ ...a, verdict: verdictFor(a, ctx.findings, ctx.cards) }));
    const status = saved.status === "answered" && answers.length === 0 ? "not-found" : saved.status;
    return { ...saved, status, answers, cached: true };
  }

  const pages = loadPages(ctx, deps.corpusRoot);
  if (pages.length === 0) return empty("no-text");

  const candidates = retrieve(pages, q, ctx.cards);
  const remember = async (result: AskResult) => {
    await store.setCache(key, JSON.stringify(result));
    return result;
  };
  if (candidates.length === 0) return remember(empty("not-found"));

  if (!deps.client) return empty("resting");
  if (!(await store.allowToday(deps.visitor, deps.day))) return empty("resting");
  const messages = [{ role: "user" as const, content: askPrompt(q, candidates) }];
  let reserved = 0;
  try {
    const estimate = await deps.client.messages.countTokens({ model: ASK_MODEL.id, messages });
    // Margin: structured output adds a few input tokens the count does not see, and settle never checks the caps.
    reserved = costUsd(Math.ceil(estimate.input_tokens * RESERVE_INPUT_MARGIN) + RESERVE_INPUT_EXTRA, ASK_MAX_OUTPUT_TOKENS);
    if (!(await store.reserve(reserved, deps.day))) return empty("resting");
  } catch {
    return empty("error");
  }

  let text = "";
  try {
    const response = await deps.client.messages.create(
      {
        model: ASK_MODEL.id,
        max_tokens: ASK_MAX_OUTPUT_TOKENS,
        output_config: { effort: "low", format: { type: "json_schema", schema: ANSWER_JSON_SCHEMA as unknown as Record<string, unknown> } },
        messages,
      },
      { timeout: CALL_TIMEOUT_MS },
    );
    const actual = costUsd(response.usage.input_tokens, response.usage.output_tokens);
    await store.settle(actual - reserved, deps.day);
    await store.ledger({
      at: (deps.now?.() ?? new Date()).toISOString(),
      model: ASK_MODEL.id,
      school: `${ctx.state}:${ctx.schoolId}`,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      costUsd: Number(actual.toFixed(6)),
    });
    text = response.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n");
  } catch {
    // The reservation stays counted: the call may have been billed even though it failed here.
    return empty("error");
  }

  const picks = parseAnswer(text);
  if (picks === null) return empty("error");
  const { proven, dropped } = validatePicks(picks, candidates, pages);
  const answers = proven.map((p) => ({ ...p, verdict: verdictFor(p, ctx.findings, ctx.cards) }));
  return remember({ status: answers.length ? "answered" : "not-found", answers, dropped: dropped.length, cached: false });
}
