// "Report a mistake": rules for what we accept and store. Pure apart from the injected store, so it is easy to test.
// Stored: the school code, the finding id (if any), the text and the time. Never a name, email, phone or IP address.
import { z } from "zod";
import { logFailure } from "@/lib/api/log";

export const REPORT_MAX_CHARS = 500;
export const REPORTS_PER_VISITOR_PER_DAY = 5;
export const REPORTS_PER_DAY_TOTAL = 1000;
/** Reports are kept this long after the last report of their month, then the database removes them. */
export const REPORT_KEEP_SECONDS = 180 * 24 * 60 * 60;
/** Where every report went before Dec 24, 2026 (one list with no end date). */
export const OLD_REPORTS_KEY = "bythebook:reports";
/** One list a month: "bythebook:reports:2026-12". */
export const reportsKey = (now: Date) => `${OLD_REPORTS_KEY}:${now.toISOString().slice(0, 7)}`;
const LIMIT_TTL_SECONDS = 2 * 24 * 60 * 60;

// The same idea as the engine's personal-data check: no email addresses or phone numbers.
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE = /(?:\+?1[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}\b/;

export function hasPersonalData(text: string): boolean {
  return EMAIL.test(text) || PHONE.test(text);
}

export const ReportInputSchema = z
  .object({
    cds: z.string().regex(/^\d{14}$/),
    findingId: z.string().max(100).regex(/^[\w:.-]+$/).nullable().optional(),
    text: z.string(),
  })
  .strict();

export type ReportError = "bad_request" | "empty" | "too_long" | "personal" | "limit" | "unavailable";
export type ReportOutcome = { ok: true } | { ok: false; error: ReportError };

export interface StoredReport {
  cds: string;
  findingId: string | null;
  text: string;
  at: string;
}

export interface ReportStore {
  /** Adds 1 to a counter that expires after ttlSeconds, and returns the new value. */
  increment(key: string, ttlSeconds: number): Promise<number>;
  /** Adds an entry to a list that is removed REPORT_KEEP_SECONDS after its last entry. */
  append(key: string, value: string): Promise<void>;
}

export function reportStatus(outcome: ReportOutcome): number {
  if (outcome.ok) return 201;
  if (outcome.error === "limit") return 429;
  if (outcome.error === "unavailable") return 503;
  return 400;
}

/**
 * @param visitor a one-way, per-day hash identifying the visitor for the daily limit (see app/api/report/route.ts).
 */
export async function submitReport(
  input: unknown,
  visitor: string,
  store: ReportStore,
  now: Date = new Date(),
): Promise<ReportOutcome> {
  const parsed = ReportInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "bad_request" };

  const text = parsed.data.text.replace(/\s+/g, " ").trim();
  if (!text) return { ok: false, error: "empty" };
  if (text.length > REPORT_MAX_CHARS) return { ok: false, error: "too_long" };
  if (hasPersonalData(text)) return { ok: false, error: "personal" };

  const day = now.toISOString().slice(0, 10);
  try {
    const mine = await store.increment(`bythebook:report-limit:${day}:${visitor}`, LIMIT_TTL_SECONDS);
    if (mine > REPORTS_PER_VISITOR_PER_DAY) return { ok: false, error: "limit" };
    const all = await store.increment(`bythebook:report-limit:${day}:all`, LIMIT_TTL_SECONDS);
    if (all > REPORTS_PER_DAY_TOTAL) return { ok: false, error: "limit" };

    const record: StoredReport = { cds: parsed.data.cds, findingId: parsed.data.findingId ?? null, text, at: now.toISOString() };
    await store.append(reportsKey(now), JSON.stringify(record));
    return { ok: true };
  } catch (error) {
    // The name only: the database's own error text repeats the command, and with it the report.
    logFailure("report store", error);
    return { ok: false, error: "unavailable" };
  }
}
