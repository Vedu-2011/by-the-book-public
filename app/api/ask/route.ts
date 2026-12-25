// POST /api/ask — "Ask your handbook". Body: JSON { state, school, question, lang }.
// Answers with JSON: exact handbook quotes (each proven word for word by code), the law beside each, and a verdict
// that comes only from published findings and rule cards. Caps: $3 total, $0.50 a day, one question per visitor
// every 10 s and 20 new ones a day (Upstash, keys "bythebook:ask:"). When a cap is hit the answer is { status: "resting" }.
// Never logs the question.
import Anthropic from "@anthropic-ai/sdk";
import { askHandbook, QUESTION_MAX, type AskResult } from "@/lib/ask/ask";
import type { AskClient } from "@/lib/ask/model";
import type { AskResponse } from "@/lib/ask/response";
import { askLaw, isAskState, loadAskSchool } from "@/lib/ask/school";
import { serverAskStore } from "@/lib/ask/store";
import { readBodyLimited } from "@/lib/ui/read-body";
import { isFromAnotherSite } from "@/lib/ui/same-site";
import { visitorKey } from "@/lib/ui/visitor";

export const maxDuration = 45;

const MAX_BODY_BYTES = 4_096;

const json = (body: AskResponse, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const bad = (status: number) => json({ status: "bad-question", answers: [], dropped: 0, cached: false }, status);

/** Today in Pacific time, "2026-12-05" (the daily cap resets at Pacific midnight). */
function pacificDay(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export async function POST(request: Request): Promise<Response> {
  if (isFromAnotherSite(request)) return bad(403);
  const raw = await readBodyLimited(request, MAX_BODY_BYTES);
  let body: unknown = null;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch {
    body = null;
  }
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const state = typeof b.state === "string" ? b.state.toLowerCase() : "";
  const schoolId = typeof b.school === "string" ? b.school : "";
  const question = typeof b.question === "string" ? b.question.slice(0, QUESTION_MAX + 1) : "";
  const lang = b.lang === "es" ? "es" : "en";
  if (!isAskState(state) || !schoolId) return bad(400);
  const school = loadAskSchool(state, schoolId);
  if (!school) return bad(404);

  const day = pacificDay();
  const key = process.env.ANTHROPIC_API_KEY;
  // maxRetries 0: each paid call is reserved against the caps once, so the SDK must not quietly try again.
  const client = key ? (new Anthropic({ apiKey: key, maxRetries: 0 }) as unknown as AskClient) : null;
  let result: AskResult;
  try {
    result = await askHandbook(school.ctx, question, { store: serverAskStore(), client, visitor: visitorKey(request, day), day });
  } catch {
    // The shared counter could not be reached: rest rather than spend without a cap.
    result = { status: "resting", answers: [], dropped: 0, cached: false };
  }
  const docs = new Map(school.ctx.docs.map((d) => [d.id, d]));
  const answers = result.answers.map((a) => {
    const doc = docs.get(a.docId);
    return {
      quote: a.quote,
      page: a.page,
      doc: doc ? { title: doc.title, url: doc.url, schoolYear: doc.schoolYear } : null,
      verdict: a.verdict,
      law: a.verdict.kind === "not-checked" ? null : askLaw(a.verdict.ruleId, lang),
    };
  });
  return json({ status: result.status, answers, dropped: result.dropped, cached: result.cached });
}
