// /api/check reads files from strangers. A small file must never be able to hold the server.
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import recess from "@/engine/cards/recess-punishment.json";
import { AI_UNAVAILABLE_MESSAGE, createCheckDocument, withDeadline } from "@/engine/check";
import { htmlToText } from "@/engine/check/html";
import { extractPdfPages, MAX_READERS } from "@/engine/check/pdf";
import { MAX_LINE_CHARS, tidyText } from "@/engine/check/text";
import { shortlist } from "@/engine/retrieve";
import { RuleCardSchema } from "@/lib/schema";
import { withOwnLedger } from "@/lib/ui/check-engine";
import { nestedFormsPdf, plainPdf, unpackingPdf } from "./pdf-files";

const nothing = () => undefined;
const card = RuleCardSchema.parse(recess);
/** Far above what one pass needs, far below what the old patterns took on the same input. */
const ONE_PASS_MS = 3_000;
/** What a server with 2 GB can spare for reading PDFs. */
const MOST_MEMORY_BYTES = 1_400 * 1024 * 1024;

function took(run: () => unknown): number {
  const started = performance.now();
  try { run(); } catch { /* a refused page is fine: only the time matters here */ }
  return performance.now() - started;
}

describe("PDF files", () => {
  it("reads an ordinary PDF in its own thread", async () => {
    const result = await extractPdfPages(plainPdf(["Student Handbook", "Be kind."]), 80, nothing, 20_000);
    expect(result.totalPages).toBe(1);
    expect(result.pages[0].text).toContain("Student Handbook");
    expect(result.pages[0].text).toContain("Be kind.");
  });

  it("stops a tiny PDF that asks for endless work, and the server keeps answering meanwhile", async () => {
    const file = nestedFormsPdf(40);
    expect(file.byteLength).toBeLessThan(12_000);
    let ticks = 0;
    const clock = setInterval(() => { ticks += 1; }, 50);
    const started = performance.now();
    try {
      await expect(extractPdfPages(file, 80, nothing, 2_000)).rejects.toThrow(/time limit|too complicated/);
    } finally {
      clearInterval(clock);
    }
    expect(performance.now() - started).toBeLessThan(6_000);
    expect(ticks).toBeGreaterThan(10);
  });

  it("stops a PDF that unpacks to more memory than one check may use", async () => {
    const file = unpackingPdf(400);
    expect(file.byteLength).toBeLessThan(1_000_000);
    await expect(extractPdfPages(file, 80, nothing, 20_000, 150 * 1024 * 1024)).rejects.toThrow("too complicated");
  }, 30_000);

  it("keeps many heavy PDFs at once within the server's memory, and still reads the honest one beside them", async () => {
    const heavy = unpackingPdf(1_000);
    const honest = plainPdf(["Student Handbook", "Be kind."]);
    const memoryBefore = process.memoryUsage.rss();
    let mostMemory = 0;
    const watch = setInterval(() => { mostMemory = Math.max(mostMemory, process.memoryUsage.rss() - memoryBefore); }, 20);
    // One after another, the way a visitor would send them: each starts while the ones before it are still growing.
    const read = async (file: Uint8Array, index: number) => {
      await new Promise((resolve) => setTimeout(resolve, index * 700));
      return extractPdfPages(file, 80, nothing, 25_000);
    };
    try {
      const results = await Promise.allSettled([heavy, heavy, heavy, heavy, heavy, heavy, honest].map(read));
      expect(results.slice(0, 6).map((result) => result.status)).toEqual(Array(6).fill("rejected"));
      expect(results[6]).toMatchObject({ status: "fulfilled", value: { totalPages: 1 } });
    } finally {
      clearInterval(watch);
    }
    expect(mostMemory).toBeLessThan(MOST_MEMORY_BYTES);
  }, 60_000);

  it("gives up in time when every reader place stays busy, and the places come back", async () => {
    const endless = nestedFormsPdf(40);
    const honest = plainPdf(["Be kind."]);
    const busy = Array.from({ length: MAX_READERS }, () => extractPdfPages(endless, 80, nothing, 3_000).catch(() => "stopped"));
    await expect(extractPdfPages(honest, 80, nothing, 300)).rejects.toThrow("time limit");
    expect(await Promise.all(busy)).toEqual(Array(MAX_READERS).fill("stopped"));
    await expect(extractPdfPages(honest, 80, nothing, 20_000)).resolves.toMatchObject({ totalPages: 1 });
  }, 40_000);

  it("fails cleanly on a broken PDF", async () => {
    await expect(extractPdfPages(new TextEncoder().encode("%PDF-1.7 nothing here"), 80, nothing, 20_000)).rejects.toThrow();
  });
});

describe("handbook web pages", () => {
  it.each([
    ["comments that never end", "<!--".repeat(200_000)],
    ["titles that never end", "<title>".repeat(200_000)],
    ["scripts that never end", "<script>".repeat(200_000)],
    ["menus that never end", "<nav>".repeat(200_000)],
    ["forms with login words that never end", "<form>login ".repeat(100_000)],
    ["login words after one form", `<form>${"login ".repeat(200_000)}`],
    ["inputs that never end", "<input ".repeat(200_000)],
    ["inputs with one far end", `${"<input type=".repeat(100_000)}>`],
    ["inputs that each end", `<input type=${" ".repeat(30)}x>`.repeat(50_000)],
    ["open brackets", "<".repeat(1_000_000)],
    ["half entities", "&#x1".repeat(300_000)],
  ])("reads a page of %s in one pass", (_name, page) => {
    expect(took(() => htmlToText(page, "https://example.org/handbook"))).toBeLessThan(ONE_PASS_MS);
  });

  it("still reads an ordinary page the same way", () => {
    const page = `<html><head><title>Oak &amp; Elm Handbook</title><style>p{}</style></head><body><nav>Menu</nav>
      <!-- note --><h1>Rules</h1><p>Students may&nbsp;sit out<br>at recess.</p><SCRIPT>bad()</SCRIPT ><p>5 &lt; 6</p><footer>x</footer></body></html>`;
    const { text, title } = htmlToText(page, "https://example.org/handbook");
    expect(title).toBe("Oak & Elm Handbook");
    expect(tidyText(text)).toBe("Oak & Elm Handbook\nRules\nStudents may sit out\nat recess.\n5 < 6");
  });

  it.each([
    ["a password box", '<p>Hi</p><input name="p" type="password">'],
    ["a login form", "<form action=x><label>Log in</label><button>Go</button></form>"],
  ])("still says a page with %s needs a login", (_name, page) => {
    expect(() => htmlToText(page, "https://example.org/handbook")).toThrow("requires a login");
  });

  it("still says a login address needs a login", () => {
    expect(() => htmlToText("<p>Hi</p>", "https://example.org/login")).toThrow("requires a login");
  });
});

describe("the text of a check", () => {
  it("cuts endless lines and odd spaces without losing words", () => {
    const line = "recess detention ".repeat(1_000).trim();
    const tidy = tidyText(`${line}\u2003\u00a0\u2003end`);
    expect(tidy.split("\n").every((part) => part.length <= MAX_LINE_CHARS)).toBe(true);
    expect(tidy.split(/\s+/)).toEqual([...line.split(" "), "end"]);
  });

  it("picks at most the asked number of passages from a page made of matching lines", () => {
    const text = Array.from({ length: 5_000 }, (_, i) => `Students lose recess as punishment number ${i}.`).join("\n");
    expect(shortlist({ docId: "0123456789abcdef", page: 1, text }, card, 200)).toHaveLength(200);
  });

  it("finishes a page that matches everywhere, sends few AI requests and stays under its cost cap", async () => {
    const html = `<title>x</title>${Array.from({ length: 40_000 }, (_, i) => `<p>Students lose recess as punishment ${i}.</p>`).join("")}`;
    let calls = 0;
    const checkDocument = createCheckDocument({
      fetchDocument: async () => ({ bytes: Buffer.from(html), contentType: "text/html", finalUrl: "https://example.org/handbook" }),
    });
    const started = performance.now();
    const result = await withOwnLedger((dataDir) => checkDocument({ url: "https://example.org/handbook" }, {
      mode: "live", dataDir, maxCostUsd: 0.05, model: "claude-haiku-5-5", logic: false,
      client: { messages: {
        countTokens: async () => ({ input_tokens: 1_000 }),
        create: async () => {
          calls += 1;
          return { content: [{ type: "text", text: '{"verdict":"unclear","quote":"","isPunishment":false,"gradesNamed":null,"safetyExceptionOnly":false,"why":"x"}' }], usage: { input_tokens: 1_000, output_tokens: 1_500 } };
        },
      } },
    }));
    expect(result.costUsd).toBeLessThanOrEqual(0.05);
    expect(calls).toBeLessThanOrEqual(200);
    expect(performance.now() - started).toBeLessThan(20_000);
  });
});

describe("AI requests of a check", () => {
  it("ends every request, retries included, when the check's time is up", async () => {
    const signals: (AbortSignal | undefined)[] = [];
    const client = withDeadline({ messages: {
      countTokens: (async (_input: unknown, options?: { signal?: AbortSignal }) => { signals.push(options?.signal); return { input_tokens: 1 }; }) as never,
      create: (async (_input: unknown, options?: { signal?: AbortSignal }) => { signals.push(options?.signal); return { content: [], usage: { input_tokens: 1, output_tokens: 1 } }; }) as never,
    } }, Date.now() + 60);
    await client.messages.countTokens({ model: "m", messages: [] });
    await client.messages.create({ model: "m", max_tokens: 1, output_config: { format: { type: "json_schema", schema: {} } }, messages: [] });
    expect(signals).toHaveLength(2);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(signals.every((signal) => signal?.aborted)).toBe(true);
  });

  describe("a check that ran out of time before it found anything never says nothing was found", () => {
    const noted = Array.from({ length: 2_000 }, (_, i) => `<p>Students lose recess as punishment ${i}.</p>`).join("");
    const check = createCheckDocument({
      fetchDocument: async () => ({ bytes: Buffer.from(`<title>x</title>${noted}`), contentType: "text/html", finalUrl: "https://example.org/handbook" }),
    });
    const run = (create: () => Promise<never>) => withOwnLedger((dataDir) => check({ url: "https://example.org/handbook" }, {
      mode: "live", dataDir, model: "claude-haiku-5-5", logic: false,
      client: { messages: { countTokens: async () => ({ input_tokens: 1_000 }), create } },
    }));
    afterEach(() => { vi.restoreAllMocks(); });

    it("when the AI never answered", async () => {
      await expect(run(async () => { throw new Anthropic.APIUserAbortError(); })).rejects.toThrow(AI_UNAVAILABLE_MESSAGE);
    });

    it("when the AI answered some passages first", async () => {
      const answer = { content: [{ type: "text", text: '{"verdict":"unclear","quote":"","isPunishment":false,"gradesNamed":null,"safetyExceptionOnly":false,"why":"x"}' }], usage: { input_tokens: 1_000, output_tokens: 50 } };
      const realNow = Date.now;
      await expect(run(async () => {
        vi.spyOn(Date, "now").mockImplementation(() => realNow() + 60_000);
        return answer as never;
      })).rejects.toThrow("time limit");
    });
  });

  it("gives each visitor's check its own ledger folder, so one can't block another", async () => {
    const folders = await Promise.all([1, 2].map(() => withOwnLedger(async (dataDir) => {
      await writeFile(join(dataDir, "ai-ledger.lock"), "held", { flag: "wx" });
      return dataDir;
    })));
    expect(new Set(folders).size).toBe(2);
    expect(folders.some((folder) => existsSync(folder))).toBe(false);
  });
});
