// /check: bad links and files, the two daily limits, and how engine results and failures reach the page.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FindingSchema, RuleCardSchema } from "@/lib/schema";
import {
  CHECKS_PER_DAY_TOTAL,
  CHECKS_PER_VISITOR_PER_DAY,
  MAX_UPLOAD_BYTES,
  checkPdf,
  checkStatus,
  checkUrl,
  engineError,
  isWordFileName,
  runCheck,
  takeCheckSlot,
  type CheckEngine,
  type CheckEvent,
  type CounterStore,
} from "@/lib/ui/check";
import { fakeCheckEngine } from "@/lib/ui/check-fake";

const SAMPLE = path.resolve(__dirname, "../../public-data/sample");
const rule = RuleCardSchema.parse(JSON.parse(readFileSync(path.join(SAMPLE, "rules/recess-punishment.json"), "utf8")));
const sampleFinding = FindingSchema.parse(
  JSON.parse(readFileSync(path.join(SAMPLE, "results/99000010100001.json"), "utf8")).findings[0],
);
const NOW = new Date("2026-12-01T18:00:00.000Z");

function memoryCounters() {
  const counters = new Map<string, number>();
  const store: CounterStore = {
    async increment(key) {
      const n = (counters.get(key) ?? 0) + 1;
      counters.set(key, n);
      return n;
    },
  };
  return { store, counters };
}

describe("checkUrl: only public http(s) links", () => {
  it("accepts a normal handbook link and tidies it", () => {
    expect(checkUrl("  https://www.example.org/files/Handbook 2025.pdf ")).toBe("https://www.example.org/files/Handbook%202025.pdf");
    expect(checkUrl("http://example.org/handbook")).toBe("http://example.org/handbook");
  });

  it.each([
    ["empty", ""],
    ["not a link", "my school handbook"],
    ["no scheme", "example.org/handbook.pdf"],
    ["ftp", "ftp://example.org/h.pdf"],
    ["javascript", "javascript:alert(1)"],
    ["file", "file:///etc/passwd"],
    ["login in the link", "https://user:pass@example.org/h.pdf"],
    ["localhost", "http://localhost:3010/x"],
    ["127.x", "http://127.0.0.1/x"],
    ["10.x", "http://10.1.2.3/x"],
    ["192.168.x", "http://192.168.0.5/x"],
    ["172.16.x", "http://172.16.0.1/x"],
    ["169.254.x (cloud metadata)", "http://169.254.169.254/latest/meta-data"],
    ["::1", "http://[::1]/x"],
    ["single-word host", "http://intranet/x"],
    ["too long", `https://example.org/${"a".repeat(2100)}`],
  ])("rejects %s", (_name, url) => {
    expect(checkUrl(url)).toBeNull();
  });
});

describe("checkPdf", () => {
  const pdf = (n: number) => new Uint8Array([...new TextEncoder().encode("%PDF-1.7\n"), ...new Uint8Array(n)]);
  it("accepts a PDF under the size cap", () => expect(checkPdf(pdf(100))).toBeNull());
  it("rejects a file that isn't a PDF", () => expect(checkPdf(new TextEncoder().encode("<html>hi</html>"))).toBe("bad_file"));
  it("rejects a PDF over the cap", () => expect(checkPdf(pdf(MAX_UPLOAD_BYTES))).toBe("too_big"));
  it("asks for a PDF when a Word file is uploaded (.docx zip or old .doc)", () => {
    expect(checkPdf(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]))).toBe("word_file");
    expect(checkPdf(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]))).toBe("word_file");
    expect(isWordFileName("Handbook 2025.DOCX")).toBe(true);
    expect(isWordFileName("handbook.doc")).toBe(true);
    expect(isWordFileName("handbook.pdf")).toBe(false);
  });
});

describe("daily limits", () => {
  it("allows 3 checks per visitor per day; the 4th is refused; another visitor is fine", async () => {
    const { store } = memoryCounters();
    for (let i = 0; i < CHECKS_PER_VISITOR_PER_DAY; i++) expect(await takeCheckSlot("a", store, NOW)).toBeNull();
    expect(await takeCheckSlot("a", store, NOW)).toBe("limit");
    expect(checkStatus("limit")).toBe(429);
    expect(await takeCheckSlot("b", store, NOW)).toBeNull();
  });

  it("allows 100 checks in total per day, then refuses everyone", async () => {
    const { store } = memoryCounters();
    for (let i = 0; i < CHECKS_PER_DAY_TOTAL; i++) expect(await takeCheckSlot(`v${i}`, store, NOW)).toBeNull();
    expect(await takeCheckSlot("someone-new", store, NOW)).toBe("limit");
  });

  it("starts again the next day, and every key starts with bythebook:", async () => {
    const { store, counters } = memoryCounters();
    for (let i = 0; i < 4; i++) await takeCheckSlot("a", store, NOW);
    expect(await takeCheckSlot("a", store, new Date("2026-12-02T18:00:00.000Z"))).toBeNull();
    expect([...counters.keys()].every((k) => k.startsWith("bythebook:check-limit:"))).toBe(true);
  });

  it("says 'unavailable' when the counter store is down", async () => {
    const down: CounterStore = { increment: async () => Promise.reject(new Error("down")) };
    expect(await takeCheckSlot("a", down, NOW)).toBe("unavailable");
  });
});

describe("runCheck", () => {
  it("passes progress through, then the findings with their rule cards (hidden ones left out)", async () => {
    const engine: CheckEngine = async (_input, { onProgress }) => {
      onProgress?.({ stage: "reading", done: 3, total: 3 });
      onProgress?.({ stage: "checking", done: 1, total: 2 });
      return {
        findings: [sampleFinding, { ...sampleFinding, id: "h", status: "hidden" }],
        pagesRead: 3,
        costUsd: 0.01,
        notes: ["internal note"],
      };
    };
    const events: CheckEvent[] = [];
    await runCheck({ url: "https://example.org/h.pdf" }, engine, (id) => (id === rule.id ? rule : null), (e) => events.push(e));
    expect(events.slice(0, 2)).toEqual([
      { type: "progress", stage: "reading", done: 3, total: 3 },
      { type: "progress", stage: "checking", done: 1, total: 2 },
    ]);
    const last = events.at(-1)!;
    expect(last.type).toBe("result");
    if (last.type !== "result") return;
    expect(last.findings.map((f) => f.id)).toEqual([sampleFinding.id]);
    expect(Object.keys(last.rules)).toEqual([rule.id]);
    expect(JSON.stringify(events)).not.toContain("internal note"); // notes and cost are not sent to visitors
    expect(JSON.stringify(events)).not.toContain("0.01");
  });

  it("turns an engine crash into a friendly 'failed', without logging the link", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const events: CheckEvent[] = [];
    const url = "https://example.org/secret-path.pdf";
    await runCheck({ url }, async () => Promise.reject(new Error(`could not fetch ${url}`)), () => null, (e) => events.push(e));
    expect(events).toEqual([{ type: "error", error: "failed" }]);
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret-path");
    log.mockRestore();
  });

  it("a Word file behind a link (the engine's own message) becomes the friendly 'word_file', not a failure", async () => {
    const events: CheckEvent[] = [];
    const wordError = new Error("Word files can't be checked yet because their page numbers can change between devices. Save this handbook as a PDF and try again.");
    await runCheck({ url: "https://example.org/h.docx" }, async () => Promise.reject(wordError), () => null, (e) => events.push(e));
    expect(events).toEqual([{ type: "error", error: "word_file" }]);
    expect(engineError(new Error("This page requires a login and can't be checked."))).toBe("private");
    expect(engineError("not an error")).toBe("failed");
  });

  it("the fake engine (CHECK_ENGINE=fake) reports every stage and points the finding at the checked link", async () => {
    process.env.CHECK_FAKE_STEP_MS = "0";
    const stages: string[] = [];
    const result = await fakeCheckEngine({ url: "https://example.org/h.pdf" }, { onProgress: (p) => stages.push(p.stage) });
    expect(new Set(stages)).toEqual(new Set(["fetching", "reading", "shortlisting", "checking", "done"]));
    expect(result.findings[0].sourceUrl).toBe("https://example.org/h.pdf");
  });
});
