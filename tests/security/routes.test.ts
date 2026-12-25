// The routes that take a visitor's input: other websites, oversized messages, and work done per request.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as ask } from "@/app/api/ask/route";
import { POST as check } from "@/app/api/check/route";
import { DELETE as mcpDelete, GET as mcpGet, POST as mcp } from "@/app/api/mcp/route";
import { POST as report } from "@/app/api/report/route";
import { apiRoute } from "@/lib/api/http";
import { searchSchools } from "@/lib/api/data";
import { isFromAnotherSite } from "@/lib/ui/same-site";

const SITE = "https://site.example";
const post = (path: string, body: string, headers: Record<string, string> = {}) =>
  new Request(`${SITE}${path}`, { method: "POST", body, headers: { host: "site.example", ...headers } });

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("requests sent by another website", () => {
  it.each([
    ["/api/check", check],
    ["/api/ask", ask],
    ["/api/report", report],
  ])("%s refuses them before it counts anything", async (path, route) => {
    const calls = vi.fn();
    vi.stubGlobal("fetch", calls);
    vi.stubEnv("KV_REST_API_URL", "https://counter.example");
    vi.stubEnv("KV_REST_API_TOKEN", "made-up");
    for (const origin of ["https://other.example", "null", "http://site.example.other.example"]) {
      const response = await route(post(path, "{}", { origin, "content-type": "text/plain" }));
      expect(response.status).toBe(403);
    }
    expect(calls).not.toHaveBeenCalled();
  });

  it("lets the site itself, the extension and a plain client through", () => {
    const own = (origin?: string) => isFromAnotherSite(post("/api/check", "{}", origin ? { origin } : {}));
    expect(own(SITE)).toBe(false);
    expect(own(`chrome-extension://${"a".repeat(32)}`)).toBe(false);
    expect(own()).toBe(false);
    expect(own("chrome-extension://site.example")).toBe(true);
  });
});

describe("/api/mcp", () => {
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  const call = { jsonrpc: "2.0", id: 1, method: "tools/list" };

  it("refuses a message over 64 KB", async () => {
    const response = await mcp(post("/api/mcp", JSON.stringify({ ...call, params: { x: "a".repeat(70_000) } }), headers));
    expect(response.status).toBe(413);
  });

  it("refuses a batch of more than 10 messages", async () => {
    const response = await mcp(post("/api/mcp", JSON.stringify(Array.from({ length: 11 }, (_, id) => ({ ...call, id }))), headers));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "batch_too_big" } });
  });

  it("answers text that is not JSON with a plain error", async () => {
    const response = await mcp(post("/api/mcp", "<b>", headers));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "bad_json", message: "The message is not JSON." } });
  });

  it("opens no stream for GET and DELETE", () => {
    expect(mcpGet().status).toBe(405);
    expect(mcpDelete().status).toBe(405);
  });
});

describe("work per request", () => {
  it("reads a state's results once for many searches in a row", () => {
    const search = (q: string) => searchSchools({ state: "CA", q, page: 1, pageSize: 1 });
    search("a");
    const parse = vi.spyOn(JSON, "parse");
    const started = performance.now();
    for (const q of ["b", "c", "d", "e", "f"]) search(q);
    expect(parse).not.toHaveBeenCalled();
    expect(performance.now() - started).toBeLessThan(1_500);
  });
});

describe("the log", () => {
  it("never gets an error's own words", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await apiRoute(() => { throw new Error("secret /private/path visitor words"); }, (v) => v);
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  });

  it("is never given a question, a link or a file by a route", () => {
    for (const file of ["app/api/ask/route.ts", "app/api/check/route.ts", "app/api/report/route.ts", "app/api/mcp/route.ts"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/console\.\w+\(/);
    }
  });
});

describe("a published handbook's link", () => {
  it("is looked up without reading every school's results again", async () => {
    vi.stubEnv("KV_REST_API_URL", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const { publishedCheck } = await import("@/lib/ui/published-check");
    const { loadAllResults } = await import("@/lib/ui/data");
    const known = loadAllResults().find((r) => r.docs.length > 0)!.docs[0].url;
    expect(publishedCheck(known)?.doc.id).toBeTruthy();
    const started = performance.now();
    for (let i = 0; i < 50; i += 1) expect(publishedCheck(`https://site.example/${i}.pdf`)).toBeNull();
    expect(performance.now() - started).toBeLessThan(1_500);
  });
});
