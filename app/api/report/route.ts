// POST /api/report — "Report a mistake" on a school page. Text only; see lib/ui/report.ts for the rules.
import { upstashReportStore } from "@/lib/ui/kv";
import { readBodyLimited } from "@/lib/ui/read-body";
import { isFromAnotherSite } from "@/lib/ui/same-site";
import { visitorKey } from "@/lib/ui/visitor";
import { reportStatus, submitReport, type ReportOutcome } from "@/lib/ui/report";

const MAX_BODY_BYTES = 4000;

export async function POST(request: Request): Promise<Response> {
  if (isFromAnotherSite(request)) return Response.json({ ok: false, error: "bad_request" } satisfies ReportOutcome, { status: 403 });
  const raw = await readBodyLimited(request, MAX_BODY_BYTES);
  if (raw === null) return reply({ ok: false, error: "too_long" });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({ ok: false, error: "bad_request" });
  }
  const now = new Date();
  const outcome = await submitReport(body, visitorKey(request, now.toISOString().slice(0, 10)), upstashReportStore, now);
  return reply(outcome);
}

function reply(outcome: ReportOutcome): Response {
  return Response.json(outcome, { status: reportStatus(outcome) });
}
