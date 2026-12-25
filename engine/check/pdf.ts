import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { MAX_PAGE_CHARS, MAX_TEXT_CHARS, tidyText } from "@/engine/check/text";

export const TIME_LIMIT_MESSAGE = "The check reached its time limit.";
export const TOO_HEAVY_MESSAGE = "This PDF is too complicated to read here.";
/** Longest time one PDF may take to read. The slowest of 1,680 saved handbooks took 3 seconds on a busy computer. */
export const MAX_PDF_MS = 15_000;
const MAX_HEAP_MB = 512;
/**
 * Most memory one PDF may use while it is read. File data sits outside the thread's heap limit, so it is watched from
 * here. Real handbooks need little: the heaviest of 1,680 saved ones used 111 MB (Dec 24, 2026).
 */
const MAX_READER_MEMORY_BYTES = 200 * 1024 * 1024;
const MEMORY_CHECK_MS = 25;
/** PDFs read at the same time on one server; the rest wait. More than the 3 checks a day one visitor gets. */
export const MAX_READERS = 4;

export type PageText = { page: number; text: string };
export type PdfText = { pages: PageText[]; totalPages: number };
type Message =
  | { type: "open"; totalPages: number; readCount: number }
  | { type: "page"; page: number; text: string }
  | { type: "done" };

/** Started from its own file: next.config.ts ships engine/check/pdf-worker.mjs and node_modules/unpdf with the route. */
const workerFile = () => join(/*turbopackIgnore: true*/ process.cwd(), "engine/check/pdf-worker.mjs");

let busyReaders = 0;
let waiting: readonly (() => void)[] = [];

/** Waits for one of the reader places; false when none came free in time. */
function takePlace(timeoutMs: number): Promise<boolean> {
  if (busyReaders < MAX_READERS) {
    busyReaders += 1;
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const start = () => {
      clearTimeout(timer);
      resolve(true);
    };
    const timer = setTimeout(() => {
      waiting = waiting.filter((other) => other !== start);
      resolve(false);
    }, Math.max(1, timeoutMs));
    waiting = [...waiting, start];
  });
}

/** Hands the place straight to the PDF that has waited longest, if there is one. */
function freePlace(): void {
  const [next, ...rest] = waiting;
  waiting = rest;
  if (next) next();
  else busyReaders -= 1;
}

/** Bytes this reader itself uses, so a heavy PDF is stopped and the ones beside it are not. */
async function memoryOf(worker: Worker): Promise<number> {
  const { external_memory: files, used_heap_size: heap } = await worker.getHeapStatistics();
  return files + heap;
}

/**
 * The text of a PDF's first pages. Only a few PDFs are read at once, and each has its own memory limit, so together
 * they can't use up the server.
 */
export async function extractPdfPages(
  bytes: Uint8Array, maxPages: number, onPage: (done: number, total: number) => void, timeoutMs: number,
  maxMemory = MAX_READER_MEMORY_BYTES,
): Promise<PdfText> {
  const deadline = Date.now() + timeoutMs;
  if (!await takePlace(timeoutMs)) throw new Error(TIME_LIMIT_MESSAGE);
  try {
    return await readInThread(bytes, maxPages, onPage, deadline - Date.now(), maxMemory);
  } finally {
    freePlace();
  }
}

/**
 * The reading happens in a separate thread that has none of the server's keys, and
 * that is stopped when it runs past its time or memory, whatever the file makes it do.
 */
function readInThread(
  bytes: Uint8Array, maxPages: number, onPage: (done: number, total: number) => void, timeoutMs: number, maxMemory: number,
): Promise<PdfText> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(workerFile(), {
      workerData: { bytes, maxPages, maxPageChars: MAX_PAGE_CHARS },
      env: {},
      resourceLimits: { maxOldGenerationSizeMb: MAX_HEAP_MB },
      stdout: true,
      stderr: true,
    });
    const pages: PageText[] = [];
    let totalPages = 0;
    let readCount = 0;
    let characters = 0;
    let settled = false;
    const settle = (finish: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearInterval(memoryWatch);
      // The place is only free again once the thread, and its memory, is gone.
      void worker.terminate().then(finish, finish);
    };
    const fail = (message: string) => settle(() => reject(new Error(message)));
    const timer = setTimeout(() => fail(TIME_LIMIT_MESSAGE), Math.max(1, Math.min(timeoutMs, MAX_PDF_MS)));
    const memoryWatch = setInterval(() => {
      // A thread that is just starting or already gone can't answer; the next look or the time limit covers it.
      memoryOf(worker).then((used) => { if (used > maxMemory) fail(TOO_HEAVY_MESSAGE); }, () => undefined);
    }, MEMORY_CHECK_MS);

    worker.on("message", (message: Message) => {
      if (settled) return;
      if (message.type === "open") {
        totalPages = message.totalPages;
        readCount = message.readCount;
        return;
      }
      if (message.type === "page") {
        const text = tidyText(message.text, MAX_TEXT_CHARS - characters);
        characters += text.length;
        pages.push({ page: message.page, text });
        onPage(message.page, readCount);
      }
      if (message.type === "done" || characters >= MAX_TEXT_CHARS) settle(() => resolve({ pages, totalPages }));
    });
    worker.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "ERR_WORKER_OUT_OF_MEMORY") fail(TOO_HEAVY_MESSAGE);
      else settle(() => reject(error));
    });
    worker.on("exit", () => fail("This PDF could not be read."));
  });
}
