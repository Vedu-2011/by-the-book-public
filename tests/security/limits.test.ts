// The daily limits: who counts as one visitor, what the counter's key gives away, and that nothing is spent
// when the counter is slow or answers oddly.
import { afterEach, describe, expect, it, vi } from "vitest";
import { rateLimitResponse } from "@/lib/api/rate-limit";
import { askHandbook, type SchoolContext } from "@/lib/ask/ask";
import { ASK_PER_VISITOR_PER_DAY, memoryAskStore, redisAskStore } from "@/lib/ask/store";
import { upstashReportStore } from "@/lib/ui/kv";
import { OLD_REPORTS_KEY, REPORT_KEEP_SECONDS, reportsKey } from "@/lib/ui/report";
import { visitorKey } from "@/lib/ui/visitor";

const from = (address: string) => new Request("https://site.example/api/x", { headers: { "x-forwarded-for": address } });
const DAY = "2026-12-24";

afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

function useCounter(answer: (url: string, body: unknown) => Response | Promise<Response>) {
  vi.stubEnv("KV_REST_API_URL", "https://counter.example");
  vi.stubEnv("KV_REST_API_TOKEN", "made-up");
  const calls: { url: string; body: unknown; signal: AbortSignal | null | undefined }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const body = init.body ? JSON.parse(String(init.body)) : null;
    calls.push({ url, body, signal: init.signal });
    return answer(url, body);
  }));
  return calls;
}

describe("one visitor", () => {
  it("is one IPv6 network, however many addresses it uses", () => {
    expect(visitorKey(from("2001:db8:1:2:aaaa::1"), DAY)).toBe(visitorKey(from("2001:db8:1:2:bbbb:1:2:3"), DAY));
    expect(visitorKey(from("2001:db8:1::5"), DAY)).toBe(visitorKey(from("2001:0db8:0001:0:9::"), DAY));
    expect(visitorKey(from("2001:db8:1:2::1"), DAY)).not.toBe(visitorKey(from("2001:db8:1:3::1"), DAY));
  });

  it("is one IPv4 address, also when it is written inside IPv6", () => {
    expect(visitorKey(from("::ffff:198.51.100.7"), DAY)).toBe(visitorKey(from("198.51.100.7"), DAY));
    expect(visitorKey(from("198.51.100.7"), DAY)).not.toBe(visitorKey(from("198.51.100.8"), DAY));
  });

  it("has another key every day", () => {
    expect(visitorKey(from("198.51.100.7"), DAY)).not.toBe(visitorKey(from("198.51.100.7"), "2026-12-25"));
  });
});

describe("the counter", () => {
  it("never gets the visitor's address", async () => {
    const calls = useCounter(() => Response.json({ result: [1, 60] }));
    expect(await rateLimitResponse(from("198.51.100.71"))).toBeNull();
    expect(calls).toHaveLength(1);
    expect(decodeURIComponent(calls[0].url)).toContain("bythebook:api:day:");
    expect(decodeURIComponent(calls[0].url)).not.toContain("198.51.100.71");
  });

  it("is given a time limit on every request", async () => {
    const calls = useCounter((url) => Response.json(url.endsWith("/pipeline") ? [{ result: 1 }, { result: 1 }] : { result: [1, 60] }));
    await rateLimitResponse(from("198.51.100.71"));
    await upstashReportStore.increment("bythebook:x", 60);
    await redisAskStore.allowToday("v", DAY);
    expect(calls).toHaveLength(3);
    for (const call of calls) expect(call.signal).toBeInstanceOf(AbortSignal);
  });

  it("stops instead of allowing when it answers without a count", async () => {
    useCounter((url) => Response.json(url.endsWith("/pipeline") ? [{ result: null }] : { result: [null, null] }));
    await expect(upstashReportStore.increment("bythebook:x", 60)).rejects.toThrow();
    await expect(redisAskStore.allowToday("v", DAY)).rejects.toThrow();
    expect((await rateLimitResponse(from("198.51.100.71")))?.status).toBe(503);
  });

  it("gives saved reports an end date, the old list too", async () => {
    const calls = useCounter(() => Response.json([{ result: 1 }, { result: 1 }]));
    await upstashReportStore.append(reportsKey(new Date("2026-12-24T12:00:00Z")), "made-up");
    const [add, old] = calls[0].body as (string | number)[][];
    expect(add[1]).toContain("EXPIRE");
    expect(add.slice(3)).toEqual(["bythebook:reports:2026-12", "made-up", REPORT_KEEP_SECONDS]);
    expect(old[1]).toContain("EXPIRE");
    expect(old.slice(3)).toEqual([OLD_REPORTS_KEY, REPORT_KEEP_SECONDS]);
  });
});

describe("Ask", () => {
  it("lets one visitor ask a set number of new questions a day, and spends nothing after that", async () => {
    const store = memoryAskStore();
    for (let i = 0; i < ASK_PER_VISITOR_PER_DAY; i += 1) expect(await store.allowToday("one", DAY)).toBe(true);
    let calls = 0;
    const client = {
      messages: {
        async countTokens() { calls += 1; return { input_tokens: 10 }; },
        async create() { calls += 1; return { content: [], usage: { input_tokens: 10, output_tokens: 1 } }; },
      },
    };
    const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
    const { brotliCompressSync } = await import("node:zlib");
    const { tmpdir } = await import("node:os");
    const root = mkdtempSync(`${tmpdir()}/ask-limit-`);
    mkdirSync(`${root}/ca`);
    const docId = "0123456789abcdef";
    writeFileSync(`${root}/ca/${docId}.json.br`, brotliCompressSync(JSON.stringify({ docId, pages: [{ page: 1, text: "Students lose recess for late homework." }] })));
    const ctx: SchoolContext = {
      state: "ca", schoolId: "00000000000001", findings: [], cards: [],
      docs: [{ id: docId, title: "Made-up", url: "https://example.org/h.pdf", schoolYear: null }],
    };
    const ask = (visitor: string) => askHandbook(ctx, "Can they lose recess for homework?", { store, client, visitor, day: DAY, corpusRoot: root });
    expect((await ask("one")).status).toBe("resting");
    expect(calls).toBe(0);
    await ask("two");
    expect(calls).toBe(2);
  });
});
