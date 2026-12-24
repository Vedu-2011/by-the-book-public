// POST /api/check — "Check your own handbook". Body: JSON { url } or multipart form-data with a PDF in "file".
// Answers with a stream of JSON lines (CheckEvent): progress as it goes, then the result.
// Limits: 3 checks per visitor per day and 100 per day in total (Upstash, keys start with "bythebook:").
// Never logs the link or the file.
import { MAX_CHECK_PAGES } from "@/engine/check";
import { dataSource, loadAllResults, loadRule } from "@/lib/ui/data";
import {
  MAX_UPLOAD_BYTES,
  checkPdf,
  checkStatus,
  checkUrl,
  runCheck,
  takeCheckSlot,
  type CheckError,
  type CheckEvent,
  type CheckInput,
  type CheckStreamEvent,
} from "@/lib/ui/check";
import { savedLogicEvents } from "@/engine/check/logic";
import type { Doc, Finding, RuleCard } from "@/lib/schema";
import { getCheckEngine } from "@/lib/ui/check-engine";
import { upstashReportStore } from "@/lib/ui/kv";
import { readBytesLimited } from "@/lib/ui/read-body";
import { visitorKey } from "@/lib/ui/visitor";

export const maxDuration = 90;

const FORM_OVERHEAD_BYTES = 64 * 1024;

function normalizedUrl(raw: string): string | null {
  const checked = checkUrl(raw);
  if (!checked) return null;
  const url = new URL(checked);
  url.hash = "";
  return url.toString();
}

function normalizedSourceUrl(raw: string): string | null {
  const checked = normalizedUrl(raw);
  if (!checked) return null;
  const url = new URL(checked);
  url.search = "";
  return url.toString();
}

function publishedCheck(rawUrl: string): { doc: Doc; findings: Finding[] } | null {
  if (dataSource() !== "live") return null;
  const wantedUrl = normalizedUrl(rawUrl);
  if (!wantedUrl) return null;

  const results = loadAllResults();
  const matches = results.flatMap((result) =>
    result.docs
      .filter((doc) => normalizedUrl(doc.url) === wantedUrl)
      .map((doc) => ({ result, doc })),
  );
  if (matches.length === 0) return null;

  // The same district file can appear in many school results. Use its newest published document version.
  const doc = matches
    .map(({ doc }) => doc)
    .sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt) || a.id.localeCompare(b.id))[0];
  const findings = new Map<string, Finding>();
  for (const { result, doc: match } of matches) {
    if (match.id !== doc.id) continue;
    const sourceUrl = normalizedSourceUrl(match.url);
    for (const finding of result.findings) {
      if (
        finding.docId !== doc.id ||
        finding.status === "hidden" ||
        normalizedSourceUrl(finding.sourceUrl) !== sourceUrl
      ) continue;
      const key = `${finding.ruleId}:${finding.page}:${finding.quote}`;
      const previous = findings.get(key);
      if (
        !previous ||
        (previous.status !== "open" && finding.status === "open") ||
        (previous.status === finding.status && previous.level !== "clear" && finding.level === "clear")
      ) {
        findings.set(key, finding);
      }
    }
  }
  return { doc, findings: [...findings.values()] };
}

function eventStream(run: (emit: (event: CheckStreamEvent) => void) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // A visitor who closes the tab cancels the stream; writing after that throws. Drop those writes quietly
      // instead of reporting them as an engine failure.
      let open = true;
      const emit = (event: CheckStreamEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false;
        }
      };
      await run(emit);
      if (!open) return;
      try {
        controller.close();
      } catch {
        // Already cancelled by the visitor.
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function publishedResponse(doc: Doc, findings: Finding[], logic: boolean): Response {
  const visibleFindings = findings.filter((finding) => finding.status !== "hidden");
  const rules: Record<string, RuleCard> = {};
  for (const id of new Set(visibleFindings.map((finding) => finding.ruleId))) {
    const rule = loadRule(id);
    if (rule) rules[id] = rule;
  }
  return eventStream(async (emit) => {
    emit({ type: "progress", stage: "done" });
    emit({
      type: "result",
      findings: visibleFindings,
      pagesRead: Math.min(doc.pages, MAX_CHECK_PAGES),
      rules,
      scanned: doc.textStatus !== "ok",
      pageLimit: doc.pages > MAX_CHECK_PAGES ? MAX_CHECK_PAGES : null,
    });
    // A published handbook: the logic check's saved files, no AI (only when the page asked for them).
    if (logic) for (const event of savedLogicEvents(doc.id, visibleFindings)) emit(event);
  });
}

function fail(error: CheckError): Response {
  return Response.json({ type: "error", error } satisfies CheckEvent, { status: checkStatus(error) });
}

async function readInput(request: Request): Promise<CheckInput | CheckError> {
  const type = request.headers.get("content-type") ?? "";
  const raw = await readBytesLimited(request, MAX_UPLOAD_BYTES + FORM_OVERHEAD_BYTES);
  if (raw === null) return "too_big";
  if (type.startsWith("multipart/form-data")) {
    let file: FormDataEntryValue | null;
    let form: FormData;
    try {
      form = await new Response(raw, { headers: { "content-type": type } }).formData();
      file = form.get("file");
    } catch {
      return "bad_file";
    }
    if (!(file instanceof Blob)) return "bad_file";
    const bytes = new Uint8Array(await file.arrayBuffer());
    return checkPdf(bytes) ?? { pdfBytes: bytes, logic: form.get("logic") === "true" };
  }
  try {
    const body = JSON.parse(new TextDecoder().decode(raw)) as { url?: unknown; logic?: unknown };
    const url = typeof body.url === "string" ? checkUrl(body.url) : null;
    return url ? { url, logic: body.logic === true } : "bad_url";
  } catch {
    return "bad_url";
  }
}

export async function POST(request: Request): Promise<Response> {
  const input = await readInput(request);
  if (typeof input === "string") return fail(input);

  if (input.url) {
    const cached = publishedCheck(input.url);
    if (cached) return publishedResponse(cached.doc, cached.findings, input.logic === true);
  }

  const engine = getCheckEngine();
  if (!engine) return fail("unavailable");

  const now = new Date();
  const limited = await takeCheckSlot(visitorKey(request, now.toISOString().slice(0, 10)), upstashReportStore, now);
  if (limited) return fail(limited);

  return eventStream(async (emit) => {
      await runCheck(input, engine, loadRule, emit);
  });
}
