import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { DocSchema, RuleCardSchema, type Doc, type Finding, type Passage, type Reading, type RuleCard, type School } from "@/lib/schema";
import { decide, dedupeFindings } from "@/engine/decide";
import { shortlist } from "@/engine/retrieve";
import { readPassage, type MessageClient } from "@/engine/reader";
import { passageIdFor } from "@/engine/bench";
import { fetchPublicDocument, MAX_DOCUMENT_BYTES, MAX_FETCH_MS, MAX_REDIRECTS } from "@/engine/check/network";
import { htmlToText, LOGIN_MESSAGE } from "@/engine/check/html";
import { extractPdfPages, TIME_LIMIT_MESSAGE, type PageText, type PdfText } from "@/engine/check/pdf";
import { MAX_TEXT_CHARS, tidyText } from "@/engine/check/text";
import { liveLogicEvent, type LogicEvent, type LogicSummaryEvent } from "@/engine/check/logic";

/** Matches lib/ui/check.ts ENGINE_ERRORS → "unavailable". */
export const AI_UNAVAILABLE_MESSAGE = "The handbook check is not available right now.";
const AI_DOWN_STATUS = new Set([401, 402, 403, 429, 500, 502, 503, 529]);
const AI_DOWN_TEXT = /credit balance|rate.?limit|overloaded|quota|billing|AI budget guard|authentication|api key/i;

/** True when the AI provider refused the call for a reason the visitor can't fix (credit, limits, outage, key). */
export function isAiUnavailable(error: unknown): boolean {
  const status = typeof error === "object" && error !== null ? (error as { status?: unknown }).status : undefined;
  if (typeof status === "number" && AI_DOWN_STATUS.has(status)) return true;
  // The SDK's APIConnectionError / APIConnectionTimeoutError: the AI could not be reached at all. APIUserAbortError:
  // withDeadline ended a request (or its retries) that got no answer in time.
  if (error instanceof Anthropic.APIConnectionError || error instanceof Anthropic.APIUserAbortError) return true;
  return error instanceof Error && AI_DOWN_TEXT.test(error.message);
}

export const MAX_CHECK_PAGES = 80;
const MAX_CHECK_MS = 55_000;
const DEFAULT_CHECK_MAX_USD = 0.05;
const MAX_CHECK_COST_USD = 0.25;
const CARDS_DIR = join(/*turbopackIgnore: true*/ process.cwd(), "engine/cards");
const PDF_SIGNATURE = "%PDF-";
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type CheckProgress = {
  stage: "fetching" | "reading" | "shortlisting" | "checking" | "done";
  done?: number;
  total?: number;
};

export type CheckInput = { url?: string; pdfBytes?: Uint8Array };
export type CheckDocumentResult = {
  findings: Finding[]; pagesRead: number; costUsd: number; notes: string[];
  /** The logic check on each clear or possible passage (docs/LOGIC.md "Live check events"). Absent when it was off. */
  logic?: { events: LogicEvent[]; summary: LogicSummaryEvent };
};
export type CheckDocumentOptions = {
  mode?: "live" | "replay";
  maxCostUsd?: number;
  dataDir?: string;
  recordingsDir?: string;
  client?: MessageClient;
  model?: string;
  onProgress?: (event: CheckProgress) => void;
  /** Run the logic check on each clear or possible passage (default: on). */
  logic?: boolean;
  /** Run Z3 as the second checker (default: on unless CHECK_Z3=off). */
  z3?: boolean;
  /** Today's findings, as soon as they are known (before the logic check runs), so the page can show them first. */
  onFindings?: (result: CheckDocumentResult) => void;
  /** Each logic event as it finishes. */
  onLogic?: (event: LogicEvent) => void;
};

/** At most this many passages get the live logic check, and only while this much of the time limit is left. */
const MAX_LOGIC_PASSAGES = 6;
const LOGIC_MIN_MS_LEFT = 8_000;
const Z3_TIMEOUT_MS = 8_000;
const MAX_PASSAGES = 200;

type Fetched = { bytes: Uint8Array; contentType: string | null; finalUrl: string };
type CheckDependencies = {
  fetchDocument: typeof fetchPublicDocument;
  extractPdf: (bytes: Uint8Array, maxPages: number, onPage: (done: number, total: number) => void, timeoutMs: number) => Promise<PdfText>;
  createClient: (apiKey: string) => MessageClient;
};

function safeSourceUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.search = "";
    parsed.hash = "";
    return parsed.href;
  } catch {
    return "upload://temporary-handbook";
  }
}

function fileKind(bytes: Uint8Array, contentType: string | null, sourceUrl: string): "pdf" | "html" | "docx" {
  const prefix = Buffer.from(bytes.subarray(0, 8));
  const startsPdf = prefix.subarray(0, PDF_SIGNATURE.length).toString("ascii") === PDF_SIGNATURE;
  let path = "";
  try { path = new URL(sourceUrl).pathname.toLowerCase(); } catch { /* uploaded input */ }
  if (startsPdf) return "pdf";
  if ((contentType === DOCX_MIME || path.endsWith(".docx")) && prefix[0] === 0x50 && prefix[1] === 0x4b) return "docx";
  if (contentType === "text/html" || contentType === "application/xhtml+xml") return "html";
  throw new Error("This file type can't be checked. Use a PDF, handbook webpage, or DOCX file.");
}

function extractYear(text: string): string | null {
  const years = new Set<string>();
  for (const match of text.matchAll(/\b(20\d{2})\s*[-–/ ]\s*(\d{2}|20\d{2})\b/g)) {
    const start = Number(match[1]);
    const rawEnd = match[2];
    const end = rawEnd.length === 2 ? Math.floor(start / 100) * 100 + Number(rawEnd) : Number(rawEnd);
    if (end === start + 1) years.add(`${start}-${String(end).slice(-2)}`);
  }
  for (const match of text.matchAll(/(?:^|\D)(2\d)\s*[-–/]\s*(\d{2})(?!\d)/g)) {
    const start = 2000 + Number(match[1]);
    const end = 2000 + Number(match[2]);
    if (end === start + 1) years.add(`${start}-${String(end).slice(-2)}`);
  }
  return years.size === 1 ? [...years][0] : null;
}

function timed<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  if (timeoutMs <= 0) return Promise.reject(new Error(TIME_LIMIT_MESSAGE));
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new Error(TIME_LIMIT_MESSAGE)), timeoutMs); }),
  ]).finally(() => { if (timer) clearTimeout(timer); });
}

/** Passages in page order, at most MAX_PASSAGES (a check's cost limit stops it long before that many). */
function shortlistPages(pages: Passage[], card: RuleCard): Passage[] {
  const passages: Passage[] = [];
  for (const page of pages) {
    passages.push(...shortlist(page, card, MAX_PASSAGES - passages.length));
    if (passages.length >= MAX_PASSAGES) break;
  }
  return passages;
}

const defaultDependencies: CheckDependencies = {
  fetchDocument: fetchPublicDocument,
  extractPdf: extractPdfPages,
  createClient: (apiKey) => new Anthropic({ apiKey }) as unknown as MessageClient,
};

type SdkOptions = { timeout?: number; signal?: AbortSignal };

/** Every AI request of a check, retries included, ends when the check's own time is up. */
export function withDeadline(client: MessageClient, deadline: number): MessageClient {
  const limit = (): SdkOptions => {
    const left = Math.max(1, deadline - Date.now());
    return { timeout: left, signal: AbortSignal.timeout(left) };
  };
  return {
    messages: {
      countTokens: (input) => (client.messages.countTokens as (i: typeof input, o?: SdkOptions) => ReturnType<MessageClient["messages"]["countTokens"]>)(input, limit()),
      create: (input) => (client.messages.create as (i: typeof input, o?: SdkOptions) => ReturnType<MessageClient["messages"]["create"]>)(input, limit()),
    },
  };
}

/** Reads one public handbook URL or one uploaded PDF. File bytes and recordings stay temporary. */
export function createCheckDocument(dependencies: Partial<CheckDependencies> = {}) {
  const deps = { ...defaultDependencies, ...dependencies };
  return async function checkDocument(input: CheckInput, options: CheckDocumentOptions = {}): Promise<CheckDocumentResult> {
    const hasUrl = typeof input.url === "string" && input.url.trim().length > 0;
    const hasPdf = input.pdfBytes instanceof Uint8Array;
    if (hasUrl === hasPdf) throw new Error("Provide one public handbook URL or one PDF upload.");

    const mode = options.mode ?? (process.env.AI_MODE === "live" ? "live" : "replay");
    const maxCostUsd = options.maxCostUsd ?? Number(process.env.CHECK_MAX_USD ?? DEFAULT_CHECK_MAX_USD);
    if (!Number.isFinite(maxCostUsd) || maxCostUsd <= 0 || maxCostUsd > MAX_CHECK_COST_USD) {
      throw new Error("CHECK_MAX_USD must be greater than $0 and no more than $0.25 per check.");
    }
    const startedAt = Date.now();
    const deadline = startedAt + MAX_CHECK_MS;
    const progress = options.onProgress ?? (() => undefined);
    const notes = ["This check uses California law. It is not legal advice."];
    let fetched: Fetched;
    if (hasUrl) {
      progress({ stage: "fetching" });
      try {
        fetched = await timed(deps.fetchDocument(input.url!.trim(), { timeoutMs: Math.min(MAX_FETCH_MS, deadline - Date.now()), maxBytes: MAX_DOCUMENT_BYTES, maxRedirects: MAX_REDIRECTS }), Math.min(MAX_FETCH_MS, deadline - Date.now()));
      } catch (error) {
        throw new Error(error instanceof Error && error.message.startsWith("This ") ? error.message : "The handbook link could not be read. Try a public PDF, webpage, or DOCX file.");
      }
    } else {
      const pdfBytes = input.pdfBytes!;
      if (pdfBytes.byteLength > MAX_DOCUMENT_BYTES) throw new Error("This file is larger than 15 MB.");
      fetched = { bytes: pdfBytes, contentType: "application/pdf", finalUrl: "upload://temporary-handbook" };
    }

    const kind = fileKind(fetched.bytes, fetched.contentType, fetched.finalUrl);
    if (kind === "docx") {
      throw new Error("Word files can't be checked yet because their page numbers can change between devices. Save this handbook as a PDF and try again.");
    }
    if (kind === "html") {
      const html = Buffer.from(fetched.bytes).toString("utf8");
      const extracted = htmlToText(html, fetched.finalUrl);
      const text = tidyText(extracted.text, MAX_TEXT_CHARS);
      if (!text) throw new Error("This page did not contain readable handbook text.");
      if (/\b(sign in|log in|login required|authentication required|access denied)\b/i.test(`${extracted.title}\n${text}`) && /\b(password|account|credentials)\b/i.test(`${extracted.title}\n${text}`)) {
        throw new Error(LOGIN_MESSAGE);
      }
      fetched = { ...fetched, bytes: Buffer.from(text), contentType: "text/plain" };
    }

    const hash = createHash("sha256").update(fetched.bytes).digest("hex");
    const docId = hash.slice(0, 16);
    progress({ stage: "reading" });
    let pages: PageText[];
    let totalPages: number;
    if (kind === "pdf") {
      const extracted = await deps.extractPdf(fetched.bytes, MAX_CHECK_PAGES, (done, total) => progress({ stage: "reading", done, total }), deadline - Date.now());
      pages = extracted.pages.slice(0, MAX_CHECK_PAGES).map((page) => ({ ...page, page: page.page }));
      totalPages = extracted.totalPages;
      if (totalPages > MAX_CHECK_PAGES) notes.push("Only the first 80 pages were read.");
    } else {
      const text = Buffer.from(fetched.bytes).toString("utf8");
      pages = [{ page: 1, text }];
      totalPages = 1;
      progress({ stage: "reading", done: 1, total: 1 });
    }
    const pagesRead = Math.min(pages.length, MAX_CHECK_PAGES);
    const cleanPages: Passage[] = pages.slice(0, MAX_CHECK_PAGES).map((page) => ({ docId, page: page.page, text: page.text }));
    const documentText = cleanPages.map((page) => page.text).join("\n");
    if (!cleanPages.some((page) => page.text.trim())) {
      notes.push("This file did not contain readable text. Scanned pages are not checked yet.");
      progress({ stage: "done" });
      return { findings: [], pagesRead, costUsd: 0, notes };
    }

    const card = RuleCardSchema.parse(JSON.parse(await readFile(join(CARDS_DIR, "recess-punishment.json"), "utf8")));
    if (card.status !== "on") throw new Error("The handbook check is not available right now.");
    progress({ stage: "shortlisting" });
    const passages = shortlistPages(cleanPages, card);
    if (!passages.length) {
      notes.push("No likely recess-punishment passages were found.");
      progress({ stage: "checking", done: 0, total: 0 });
      progress({ stage: "done" });
      return { findings: [], pagesRead, costUsd: 0, notes };
    }
    const sourceUrl = safeSourceUrl(fetched.finalUrl);
    let sourceName = "Uploaded handbook";
    if (hasUrl) {
      try {
        const parsed = new URL(fetched.finalUrl);
        sourceName = decodeURIComponent(basename(parsed.pathname)) || parsed.hostname;
      } catch { /* keep generic title */ }
    }
    sourceName = sourceName.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "Submitted handbook";
    const schoolYear = extractYear(`${sourceName}\n${cleanPages.slice(0, 3).map((page) => page.text).join("\n")}`);
    const doc: Doc = DocSchema.parse({
      id: docId,
      cds: null,
      districtCds: "external",
      scope: "school",
      url: sourceUrl,
      title: sourceName,
      schoolYear,
      fetchedAt: new Date().toISOString(),
      kind,
      pages: pagesRead,
      textStatus: "ok",
      lang: "en",
    });
    const school: School = {
      cds: "external",
      name: sourceName,
      district: "Unknown",
      districtCds: "external",
      county: "Unknown",
      city: "Unknown",
      gradeLow: "unknown",
      gradeHigh: "unknown",
      charter: false,
      website: null,
      lat: null,
      lng: null,
    };

    const findings: Finding[] = [];
    let costUsd = 0;
    let logic: CheckDocumentResult["logic"];
    if (!passages.length) notes.push("No likely recess-punishment passages were found.");
    progress({ stage: "checking", done: 0, total: passages.length });
    const dataDir = options.dataDir ?? process.env.DATA_DIR;
    if (mode === "live" && !dataDir) throw new Error("The check needs a configured data directory.");
    const projectBudgetUsd = Number(process.env.AI_BUDGET_USD ?? 20);
    const model = options.model ?? process.env.READER_MODEL;
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (mode === "live" && !options.client && !apiKey) throw new Error(AI_UNAVAILABLE_MESSAGE);
    const rawClient = options.client ?? (mode === "live" ? deps.createClient(apiKey!) : undefined);
    const client = rawClient && withDeadline(rawClient, deadline);
    const tempDir = mode === "live" ? await mkdtemp(join(tmpdir(), "bythebook-check-")) : null;
    const recordingsDir = mode === "replay" ? options.recordingsDir ?? join(/*turbopackIgnore: true*/ process.cwd(), "tests/engine/recordings") : tempDir!;
    try {
      let aiAnswered = false;
      for (const [index, passage] of passages.entries()) {
        if (Date.now() >= deadline) {
          // "Nothing found" would be wrong here: part of the handbook was never checked.
          if (findings.length === 0) throw new Error(TIME_LIMIT_MESSAGE);
          notes.push("The time limit was reached before every passage could be checked.");
          break;
        }
        const key = `${doc.id}:${passage.page}:${card.id}:${passageIdFor(passage, card.id)}`;
        let reading: Reading;
        try {
          reading = await readPassage(card, key, passage.text, {
            mode,
            dataDir,
            recordingsDir,
            budgetUsd: projectBudgetUsd,
            model,
            client,
            requestTimeoutMs: Math.max(1, deadline - Date.now()),
            onReserve: (estimatedCostUsd) => {
              if (costUsd + estimatedCostUsd > maxCostUsd) {
                throw new Error(`CHECK_MAX_USD would be exceeded: $${(costUsd + estimatedCostUsd).toFixed(6)} is above $${maxCostUsd.toFixed(2)}.`);
              }
            },
            onUsage: ({ costUsd: callCost }) => { costUsd += callCost; aiAnswered = true; },
          });
        } catch (error) {
          // The AI could not be reached before it answered once (no credit, rate limit, outage): say so instead of
          // showing "nothing found". Passages skipped without a call (e.g. contact details) don't count as answers.
          if (findings.length === 0 && !aiAnswered && isAiUnavailable(error)) throw new Error(AI_UNAVAILABLE_MESSAGE);
          if (findings.length === 0 && Date.now() >= deadline) throw new Error(TIME_LIMIT_MESSAGE);
          notes.push("The check stopped before every passage was reviewed to stay within its time and cost limits.");
          break;
        }
        const finding = decide({ reading, passage, doc, school, card, documentText });
        if (finding) findings.push({ ...finding, sourceUrl });
        progress({ stage: "checking", done: index + 1, total: passages.length });
      }
      if (options.logic !== false) {
        const logicCost = { usd: 0 };
        const readerOptions = {
          mode, dataDir, recordingsDir, budgetUsd: projectBudgetUsd, model, client,
          onReserve: (estimatedCostUsd: number) => {
            if (costUsd + estimatedCostUsd > maxCostUsd) throw new Error(`CHECK_MAX_USD would be exceeded: $${(costUsd + estimatedCostUsd).toFixed(6)} is above $${maxCostUsd.toFixed(2)}.`);
          },
          onUsage: ({ costUsd: callCost }: { costUsd: number }) => { costUsd += callCost; logicCost.usd += callCost; },
        };
        options.onFindings?.({ findings: dedupeFindings(findings), pagesRead, costUsd: mode === "replay" ? 0 : costUsd, notes: [...notes] });
        logic = await runLogic(dedupeFindings(findings), passages, cleanPages, doc, deadline, readerOptions, recordingsDir, options.z3 ?? process.env.CHECK_Z3 !== "off", logicCost, options.onLogic);
      }
    } finally {
      if (tempDir) await rm(tempDir, { recursive: true, force: true });
    }
    progress({ stage: "done" });
    if (mode === "replay") costUsd = 0;
    return { findings: dedupeFindings(findings), pagesRead, costUsd, notes, ...(logic ? { logic } : {}) };
  };
}

const levelOf = (f: Finding) => (f.level === "clear" ? "clear" : "possible");

/** The live logic check on each clear or possible finding's passage, inside the check's time and cost limits. */
async function runLogic(
  findings: Finding[], passages: Passage[], pages: Passage[], doc: Doc, deadline: number,
  reader: Parameters<typeof liveLogicEvent>[1]["reader"], recordingsDir: string, z3Wanted: boolean, spent: { usd: number },
  onLogic?: (event: LogicEvent) => void,
): Promise<NonNullable<CheckDocumentResult["logic"]>> {
  const wanted = findings.filter((f) => f.level === "clear" || f.level === "possible");
  const events: LogicEvent[] = [];
  let z3On = z3Wanted;
  let z3Off: string | undefined = z3Wanted ? undefined : "Z3 is turned off on this server";
  let stopped: string | null = null;
  let notRead = 0; // no matching passage, no logic rule for the card, or the fact reader gave no usable answer
  let notReached = 0; // the time or cost limit came before this passage
  const year = doc.schoolYear && /^\d{4}/.test(doc.schoolYear) ? Number(doc.schoolYear.slice(0, 4)) : null;
  // Z3 stays started for the next check on this server (closing it here would stop it for any other check running now).
  {
    const tried = wanted.slice(0, MAX_LOGIC_PASSAGES);
    for (const [i, f] of tried.entries()) {
      if (deadline - Date.now() < LOGIC_MIN_MS_LEFT) { stopped = "the time limit was close"; notReached = tried.length - i; break; }
      const passage = passages.find((p) => p.page === f.page && p.text.includes(f.quote)) ?? passages.find((p) => p.page === f.page);
      if (!passage) { notRead += 1; continue; }
      try {
        const out = await liveLogicEvent(
          { cardId: f.ruleId, docId: doc.id, page: f.page, passage: passage.text, quote: f.quote, todaysDecision: levelOf(f), pages: pages.map(({ page, text }) => ({ page, text })), ctx: { schoolYear: year, schoolGrades: null } },
          { reader: { ...reader, requestTimeoutMs: Math.max(1, deadline - Date.now()) }, recordingsDir, z3: z3On, z3TimeoutMs: Math.min(Z3_TIMEOUT_MS, Math.max(1, deadline - Date.now() - 1_000)), z3Off },
        );
        if (!out) { notRead += 1; continue; }
        events.push(out.event);
        onLogic?.(out.event);
        if (out.z3Failed) { z3On = false; z3Off = out.z3Failed; }
      } catch {
        stopped = "the cost or time limit was reached";
        notReached = tried.length - i;
        break;
      }
    }
  }
  const overCap = Math.max(0, wanted.length - MAX_LOGIC_PASSAGES);
  const z3Ran = events.length > 0 && events.every((e) => e.checkers.z3 !== null);
  const notes = [
    overCap ? `${overCap} of ${wanted.length} passages got no logic check (at most ${MAX_LOGIC_PASSAGES} per check).` : null,
    notReached ? `${notReached} more got none because ${stopped}.` : null,
    notRead ? `${notRead} could not be read for the logic check.` : null,
    !z3Ran && events.length ? `Only the TypeScript checker ran (${z3Off ?? "Z3 did not run"}).` : null,
  ].filter(Boolean);
  return { events, summary: { type: "logic-summary", passages: wanted.length, checked: events.length, costUsd: Number(spent.usd.toFixed(6)), z3: z3Ran ? "ran" : "not_run", note: notes.join(" ") || null } };
}

export const checkDocument = createCheckDocument();
