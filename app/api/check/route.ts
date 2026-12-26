// POST /api/check — "Check your own handbook". Body: JSON { url } or multipart form-data with a PDF in "file".
// Answers with a stream of JSON lines (CheckEvent): progress as it goes, then the result.
// Limits: 3 checks per visitor per day and 100 per day in total (Upstash, keys start with "bythebook:").
// Never logs the link or the file.
import { MAX_CHECK_PAGES } from "@/engine/check";
import { loadRule } from "@/lib/ui/data";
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
import { documentClaim } from "@/lib/ui/document-kind";
import { upstashReportStore } from "@/lib/ui/kv";
import { publishedCheck } from "@/lib/ui/published-check";
import { readBytesLimited } from "@/lib/ui/read-body";
import { isFromAnotherSite } from "@/lib/ui/same-site";
import { visitorKey } from "@/lib/ui/visitor";

export const maxDuration = 90;

const FORM_OVERHEAD_BYTES = 64 * 1024;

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
      // A file with a finding on show keeps its wording until a person has looked, like its school pages.
      notHandbook: visibleFindings.length === 0 && documentClaim(doc.id) !== "handbook",
    });
    // A published handbook: the logic check's saved files, no AI (only when the page asked for them).
    if (logic) for (const event of savedLogicEvents(doc.id, visibleFindings)) emit(event);
  });
}

function fail(error: CheckError, status = checkStatus(error)): Response {
  return Response.json({ type: "error", error } satisfies CheckEvent, { status });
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
  if (isFromAnotherSite(request)) return fail("failed", 403);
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
