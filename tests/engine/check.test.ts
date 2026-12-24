import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import recess from "@/engine/cards/recess-punishment.json";
import { passageIdFor } from "@/engine/bench";
import { createCheckDocument, MAX_CHECK_PAGES } from "@/engine/check";
import { fetchPublicDocument, isPublicAddress } from "@/engine/check/network";
import { RuleCardSchema, type Reading } from "@/lib/schema";
import { shortlist } from "@/engine/retrieve";

const card = RuleCardSchema.parse(recess);
const bytes = Buffer.from("%PDF-1.7 made-up handbook");
const handbookText = "2025-26 Student Handbook\nStudents who repeatedly disrupt class will sit out at recess.";
const expectedReading: Reading = {
  verdict: "conflict",
  quote: "Students who repeatedly disrupt class will sit out at recess.",
  isPunishment: true,
  gradesNamed: null,
  safetyExceptionOnly: false,
  why: "The sentence lists losing recess as a consequence.",
};

describe("checkDocument", () => {
  it("replays a made-up handbook and reports unknown grades as possible", async () => {
    const recordingsDir = await mkdtemp(join(tmpdir(), "bythebook-check-replay-"));
    const docId = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    const passage = shortlist({ docId, page: 1, text: handbookText }, card)[0];
    const key = `${docId}:1:${card.id}:${passageIdFor(passage, card.id)}`;
    try {
      await writeFile(join(recordingsDir, `${encodeURIComponent(key)}.json`), JSON.stringify({ reading: expectedReading }));
      const checkDocument = createCheckDocument({
        extractPdf: async (_input, maxPages) => ({ pages: [{ page: 1, text: handbookText }].slice(0, maxPages), totalPages: 1 }),
      });
      const stages: string[] = [];
      const result = await checkDocument({ pdfBytes: bytes }, { recordingsDir, onProgress: (event) => stages.push(event.stage) });

      expect(result.findings).toHaveLength(1);
      expect(result.findings[0].level).toBe("possible");
      expect(result.findings[0].cds).toBe("external");
      expect(result.findings[0].docId).toBe(docId);
      expect(result.costUsd).toBe(0);
      expect(stages).toContain("shortlisting");
      expect(stages.at(-1)).toBe("done");
    } finally {
      await rm(recordingsDir, { recursive: true, force: true });
    }
  });

  it("reads a two-digit school year from a handbook filename", async () => {
    const recordingsDir = await mkdtemp(join(tmpdir(), "bythebook-check-year-"));
    const docId = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    const filenameText = handbookText.replace("2025-26 Student Handbook", "Student Handbook");
    const passage = shortlist({ docId, page: 1, text: filenameText }, card)[0];
    const key = `${docId}:1:${card.id}:${passageIdFor(passage, card.id)}`;
    try {
      await writeFile(join(recordingsDir, `${encodeURIComponent(key)}.json`), JSON.stringify({ reading: expectedReading }));
      const checkDocument = createCheckDocument({
        fetchDocument: async () => ({ bytes, contentType: "application/pdf", finalUrl: "https://example.org/24-25_handbook.pdf" }),
        extractPdf: async (_input, maxPages) => ({ pages: [{ page: 1, text: filenameText }].slice(0, maxPages), totalPages: 1 }),
      });
      const result = await checkDocument({ url: "https://example.org/24-25_handbook.pdf" }, { mode: "replay", recordingsDir });
      expect(result.findings[0]?.schoolYear).toBe("2024-25");
    } finally {
      await rm(recordingsDir, { recursive: true, force: true });
    }
  });

  it("reads at most 80 pages from a 200-page fixture", async () => {
    let requestedLimit = 0;
    let pagesReported = 0;
    const checkDocument = createCheckDocument({
      extractPdf: async (_input, maxPages, onPage) => {
        requestedLimit = maxPages;
        const pages = Array.from({ length: Math.min(200, maxPages) }, (_, index) => ({ page: index + 1, text: "No relevant rule here." }));
        for (let page = 1; page <= pages.length; page += 1) onPage(page, pages.length);
        return { pages, totalPages: 200 };
      },
    });
    const result = await checkDocument({ pdfBytes: bytes }, { onProgress: (event) => { if (event.stage === "reading" && event.done) pagesReported = Math.max(pagesReported, event.done); } });
    expect(requestedLimit).toBe(MAX_CHECK_PAGES);
    expect(result.pagesRead).toBe(80);
    expect(pagesReported).toBe(80);
    expect(result.notes).toContain("Only the first 80 pages were read.");
  });

  it("returns no findings for an ordinary recipe page without calling the model", async () => {
    let modelCalls = 0;
    const recipe = Buffer.from("<html><title>Apple pie recipe</title><body>Mix flour and sugar. Bake until golden.</body></html>");
    const checkDocument = createCheckDocument({
      fetchDocument: async () => ({ bytes: recipe, contentType: "text/html", finalUrl: "https://example.org/recipe" }),
      createClient: () => ({ messages: {
        countTokens: async () => ({ input_tokens: 1 }),
        create: async () => { modelCalls += 1; throw new Error("no passage should reach the model"); },
      } }),
    });
    const result = await checkDocument({ url: "https://example.org/recipe" }, { mode: "live", dataDir: "/tmp/bythebook-unused" });
    expect(result.findings).toEqual([]);
    expect(result.costUsd).toBe(0);
    expect(modelCalls).toBe(0);
  });

  it("replaces invalid numeric entities instead of failing an HTML check", async () => {
    const html = Buffer.from("<html><title>Handbook &#99999999999999999999;</title><body>Mix flour and sugar.</body></html>");
    const checkDocument = createCheckDocument({
      fetchDocument: async () => ({ bytes: html, contentType: "text/html", finalUrl: "https://example.org/handbook" }),
    });
    await expect(checkDocument({ url: "https://example.org/handbook" })).resolves.toMatchObject({ findings: [], costUsd: 0 });
  });

  it("explains why DOCX files must be saved as PDF for reliable page references", async () => {
    const docx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]);
    const checkDocument = createCheckDocument({
      fetchDocument: async () => ({
        bytes: docx,
        contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        finalUrl: "https://example.org/handbook.docx",
      }),
    });
    await expect(checkDocument({ url: "https://example.org/handbook.docx" })).rejects.toThrow("Save this handbook as a PDF");
  });

  it("stops before generation when the per-check spend reservation exceeds the limit", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-check-budget-"));
    let generationCalls = 0;
    const checkDocument = createCheckDocument({
      extractPdf: async (_input, maxPages) => ({ pages: [{ page: 1, text: handbookText }].slice(0, maxPages), totalPages: 1 }),
    });
    try {
      const result = await checkDocument({ pdfBytes: bytes }, {
        mode: "live", dataDir, maxCostUsd: 0.05, model: "claude-haiku-5-5",
        client: { messages: {
          countTokens: async () => ({ input_tokens: 600_000 }),
          create: async () => { generationCalls += 1; throw new Error("budget guard should stop first"); },
        } },
      });
      expect(generationCalls).toBe(0);
      expect(result.findings).toEqual([]);
      expect(result.notes[1]).toMatch(/cost limits/);
      await expect(readFile(join(dataDir, "ai-ledger.jsonl"), "utf8")).rejects.toMatchObject({ code: "ENOENT" });
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it.each([
    ["credit too low", Object.assign(new Error("400 Your credit balance is too low to access the Anthropic API."), { status: 400 })],
    ["rate limit", Object.assign(new Error("429 rate_limit_error"), { status: 429 })],
    ["overloaded", Object.assign(new Error("529 overloaded_error"), { status: 529 })],
    ["can't connect", new Anthropic.APIConnectionError({ message: "Connection error." })],
    ["timed out", new Anthropic.APIConnectionTimeoutError()],
  ])("says the check is unavailable (not 'nothing found') when the AI refuses the first call: %s", async (_name, apiError) => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-check-down-"));
    const checkDocument = createCheckDocument({
      extractPdf: async (_input, maxPages) => ({ pages: [{ page: 1, text: handbookText }].slice(0, maxPages), totalPages: 1 }),
    });
    try {
      await expect(checkDocument({ pdfBytes: bytes }, {
        mode: "live", dataDir, maxCostUsd: 0.05, model: "claude-haiku-5-5",
        client: { messages: {
          countTokens: async () => ({ input_tokens: 600 }),
          create: async () => { throw apiError; },
        } },
      })).rejects.toThrow("not available right now");
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("gives concurrent checks separate caps while sharing the project ledger", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "bythebook-check-concurrent-"));
    let generationCalls = 0;
    const checkDocument = createCheckDocument({
      extractPdf: async (_input, maxPages) => ({ pages: [{ page: 1, text: handbookText }].slice(0, maxPages), totalPages: 1 }),
    });
    const client = { messages: {
      countTokens: async () => ({ input_tokens: 300_000 }),
      create: async () => {
        generationCalls += 1;
        return {
          content: [{ type: "text", text: JSON.stringify(expectedReading) }],
          usage: { input_tokens: 300_000, output_tokens: 30 },
        };
      },
    } };
    try {
      const concurrentResults = await Promise.all([
        checkDocument({ pdfBytes: bytes }, { mode: "live", dataDir, maxCostUsd: 0.05, model: "claude-haiku-5-5", client }),
        checkDocument({ pdfBytes: bytes }, { mode: "live", dataDir, maxCostUsd: 0.05, model: "claude-haiku-5-5", client }),
      ]);
      expect(generationCalls).toBeGreaterThanOrEqual(1);
      expect(concurrentResults.every((result) => result.costUsd <= 0.05)).toBe(true);
      const results = [...concurrentResults];
      if (generationCalls === 1) {
        results.push(await checkDocument({ pdfBytes: bytes }, { mode: "live", dataDir, maxCostUsd: 0.05, model: "claude-haiku-5-5", client }));
      }
      expect(results.filter((result) => result.costUsd > 0).length).toBe(2);
      expect(results.filter((result) => result.costUsd > 0).every((result) => result.costUsd <= 0.05)).toBe(true);
      expect(generationCalls).toBe(2);
      const ledger = (await readFile(join(dataDir, "ai-ledger.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line) as { costUsd: number });
      expect(ledger).toHaveLength(2);
      expect(ledger.reduce((sum, row) => sum + row.costUsd, 0)).toBeCloseTo(0.06003, 5);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});

describe("public handbook URL safety", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "192.168.1.1", "169.254.169.254", "172.16.0.1",
    "192.0.2.1", "192.31.196.1", "192.52.193.1", "192.175.48.1", "198.51.100.1", "240.0.0.1",
    "::1", "fc00::1", "fe80::1", "::ffff:127.0.0.1",
  ])("rejects private or local address %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it("re-checks a redirect target and never requests a private address", async () => {
    const requested: string[] = [];
    await expect(fetchPublicDocument("https://public.example/handbook.pdf", {
      resolveHost: async (host) => [{ address: host === "public.example" ? "93.184.216.34" : "127.0.0.1", family: 4 }],
      waitForHost: async () => undefined,
      request: async (url) => {
        requested.push(url.hostname);
        return { status: 302, location: "http://127.0.0.1/private", contentType: null, bytes: new Uint8Array() };
      },
    })).rejects.toThrow("public handbook URL");
    expect(requested).toEqual(["public.example"]);
  });
});
