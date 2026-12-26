// "Check your own handbook" (/check): input rules, daily limits, and the call to the engine.
// The engine is injected: Codex's checkDocument (engine/check) once it is on `next`, or a fake for building the page.
import { logFailure } from "@/lib/api/log";
import type { Finding, RuleCard } from "@/lib/schema";
import type { ReportStore } from "@/lib/ui/report";
import type { LogicEvent, LogicSummaryEvent } from "@/engine/check/logic";

export type { LogicEvent, LogicSummaryEvent };

export const CHECKS_PER_VISITOR_PER_DAY = 3;
export const CHECKS_PER_DAY_TOTAL = 100;
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel functions take at most 4.5 MB per request
export const MAX_URL_LENGTH = 2000;
export const LIMIT_TTL_SECONDS = 2 * 24 * 60 * 60;

export type CheckStage = "fetching" | "reading" | "shortlisting" | "checking" | "done";
export interface CheckProgress {
  stage: CheckStage;
  done?: number;
  total?: number;
}

export interface CheckInput {
  url?: string;
  pdfBytes?: Uint8Array;
  /** The page asked for the logic check's events ("logic": true). Without it the stream is exactly as before. */
  logic?: boolean;
}

export interface CheckEngineResult {
  findings: Finding[];
  pagesRead: number;
  costUsd: number;
  notes: string[];
  /** The logic check on each clear or possible passage (docs/LOGIC.md "Live check events"). */
  logic?: { events: LogicEvent[]; summary: LogicSummaryEvent };
}

export type CheckEngine = (
  input: CheckInput,
  opts: {
    onProgress?: (p: CheckProgress) => void;
    /** Today's findings before the logic check runs (so "result" can go out first). */
    onFindings?: (r: CheckEngineResult) => void;
    /** Each logic event as soon as it is done. */
    onLogic?: (event: LogicEvent) => void;
    /** Run the logic check (only when the page asked for its events). */
    logic?: boolean;
  },
) => Promise<CheckEngineResult>;

export type CheckError =
  | "bad_url"
  | "bad_file"
  | "word_file"
  | "too_big"
  | "limit"
  | "failed"
  | "unavailable"
  /** The site wants a login, refuses automatic visits, or the link is broken. */
  | "private"
  /** The link opened, but there was no handbook text (a login page, an image, another file type). */
  | "not_handbook"
  /** The site or the check ran out of time. */
  | "slow";

export type CheckEvent =
  | { type: "progress"; stage: CheckStage; done?: number; total?: number }
  | {
      type: "result";
      findings: Finding[];
      pagesRead: number;
      rules: Record<string, RuleCard>;
      /** The file had no readable text (a scan), so "nothing found" would mislead. Older stubs leave it out. */
      scanned?: boolean;
      /** Only the first N pages were read. */
      pageLimit?: number | null;
      /** A saved file that isn't a school handbook (lib/ui/document-kind.ts), so the answer must not call it one. */
      notHandbook?: boolean;
    }
  | { type: "error"; error: CheckError };

/**
 * Everything the stream can send. Only a request with "logic": true gets the two logic events (after "result": one
 * "logic" per clear or possible passage, then one "logic-summary"; docs/LOGIC.md "Live check events"), so a page that
 * does not draw them keeps getting exactly the CheckEvent stream.
 */
export type CheckStreamEvent = CheckEvent | LogicEvent | LogicSummaryEvent;

export type CounterStore = Pick<ReportStore, "increment">;

// ---- input checks (the engine blocks private addresses again before every fetch and redirect) ----
const PRIVATE_HOST = [
  /^localhost$/i,
  /\.localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^0\./,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^\[?::1?\]?$/,
  /^\[?f[cd][0-9a-f]{2}:/i,
  /^\[?fe80:/i,
];

/** Returns a clean URL string, or null when the link is not a public http(s) address. */
export function checkUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > MAX_URL_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") && !host.includes(":")) return null;
  if (PRIVATE_HOST.some((re) => re.test(host))) return null;
  return url.toString();
}

export function checkPdf(bytes: Uint8Array): CheckError | null {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) return "too_big";
  const head = new TextDecoder().decode(bytes.subarray(0, 5));
  if (head === "%PDF-") return null;
  // .docx is a zip file ("PK"); old .doc files start with D0 CF 11 E0. Either way: ask for a PDF.
  if (head.startsWith("PK") || (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0)) {
    return "word_file";
  }
  return "bad_file";
}

/** A file name the browser can reject before uploading. */
export function isWordFileName(name: string): boolean {
  return /\.docx?$/i.test(name.trim());
}

// The engine (engine/check) throws plain sentences. Each family gets its own honest message on the page.
const ENGINE_ERRORS: [RegExp, CheckError][] = [
  [/^Word files\b/, "word_file"],
  [/larger than \d+ MB/, "too_big"],
  [
    /requires a login|could not be reached|did not provide a readable file|redirect|can't be checked\. Use a public handbook URL/i,
    "private",
  ],
  [
    /did not contain readable handbook text|file type can't be checked|link could not be read|Use a public PDF/i,
    "not_handbook",
  ],
  [/too long to respond|time limit/i, "slow"],
  [/not available right now|CHECK_MAX_USD|data directory/i, "unavailable"],
];

/** Turns an engine error into a code for the page. Anything unknown is a general failure. */
export function engineError(error: unknown): CheckError {
  const message = error instanceof Error ? error.message : "";
  return ENGINE_ERRORS.find(([pattern]) => pattern.test(message))?.[1] ?? "failed";
}

/** The HTTP status for an error sent before the stream starts. */
export function checkStatus(error: CheckError): number {
  if (error === "limit") return 429;
  if (error === "too_big") return 413;
  if (error === "unavailable") return 503;
  if (error === "failed" || error === "private" || error === "slow") return 502;
  return 400;
}

/** Counts this check against the visitor's and everyone's daily limit. Returns an error when over. */
export async function takeCheckSlot(visitor: string, store: CounterStore, now: Date): Promise<CheckError | null> {
  const day = now.toISOString().slice(0, 10);
  try {
    const mine = await store.increment(`bythebook:check-limit:${day}:${visitor}`, LIMIT_TTL_SECONDS);
    if (mine > CHECKS_PER_VISITOR_PER_DAY) return "limit";
    const all = await store.increment(`bythebook:check-limit:${day}:all`, LIMIT_TTL_SECONDS);
    if (all > CHECKS_PER_DAY_TOTAL) return "limit";
    return null;
  } catch (error) {
    logFailure("check limit store", error);
    return "unavailable";
  }
}

export interface ResultNotes {
  /** The file had no readable text (a scan): "nothing found" would be misleading. */
  scanned: boolean;
  /** "Only the first 80 pages were read." → 80. */
  pageLimit: number | null;
}

export function resultNotes(notes: readonly string[] = []): ResultNotes {
  const limit = notes.map((n) => n.match(/first (\d+) pages/i)?.[1]).find(Boolean);
  return {
    scanned: notes.some((n) => /did not contain readable text|scanned/i.test(n)),
    pageLimit: limit ? Number(limit) : null,
  };
}

/** Runs the engine and turns everything it says into events for the page. Never throws. Without input.logic the
 * stream holds only CheckEvents, exactly as before the logic check. */
export async function runCheck(input: CheckInput & { logic?: false }, engine: CheckEngine, loadRule: (id: string) => RuleCard | null, emit: (event: CheckEvent) => void): Promise<void>;
export async function runCheck(input: CheckInput, engine: CheckEngine, loadRule: (id: string) => RuleCard | null, emit: (event: CheckStreamEvent) => void): Promise<void>;
export async function runCheck(
  input: CheckInput,
  engine: CheckEngine,
  loadRule: (id: string) => RuleCard | null,
  sink: ((event: CheckEvent) => void) | ((event: CheckStreamEvent) => void),
): Promise<void> {
  // Safe: a logic event is only sent when input.logic is true, which the CheckEvent-only overload rules out.
  const emit = sink as (event: CheckStreamEvent) => void;
  try {
    let resultSent = false;
    const sendResult = (r: CheckEngineResult) => {
      if (resultSent) return;
      resultSent = true;
      const findings = r.findings.filter((f) => f.status !== "hidden");
      const rules: Record<string, RuleCard> = {};
      for (const f of findings) {
        const rule = loadRule(f.ruleId);
        if (rule) rules[rule.id] = rule;
      }
      // The engine's own notes stay on the server; the page only gets these two facts from them.
      const { scanned, pageLimit } = resultNotes(r.notes);
      emit({ type: "result", findings, pagesRead: r.pagesRead, rules, scanned, pageLimit });
    };
    let logicSent = 0;
    // "result" always goes first: a logic event that comes before it waits here.
    const waiting: LogicEvent[] = [];
    const flush = () => { for (const e of waiting.splice(0)) emit(e); };
    const result = await engine(input, {
      onProgress: (p) => emit({ type: "progress", stage: p.stage, done: p.done, total: p.total }),
      onFindings: (r) => { sendResult(r); flush(); },
      onLogic: (event) => {
        logicSent += 1;
        if (!input.logic) return;
        if (resultSent) emit(event); else waiting.push(event);
      },
      logic: input.logic === true,
    });
    sendResult(result);
    flush();
    if (result.logic && input.logic) {
      // An engine that does not stream sends its logic events here, after the result.
      if (!logicSent) for (const event of result.logic.events) emit(event);
      emit(result.logic.summary);
    }
  } catch (error) {
    const code = engineError(error);
    // Never log the link or the file: only that it failed.
    if (code === "failed") console.error("[check] engine failed:", error instanceof Error ? error.name : "unknown");
    emit({ type: "error", error: code });
  }
}
