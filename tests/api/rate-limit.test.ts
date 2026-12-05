import { afterEach, describe, expect, it, vi } from "vitest";
import { rateLimitResponse } from "@/lib/api/rate-limit";

describe("API rate limit", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("allows 120 requests per client per day and returns the shared error shape after that", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T23:59:00.000Z"));
    const request = new Request("https://example.test/api/v1/stats", { headers: { "x-forwarded-for": "198.51.100.71" } });
    for (let i = 0; i < 120; i += 1) expect(await rateLimitResponse(request)).toBeNull();
    const limited = await rateLimitResponse(request);
    expect(limited?.status).toBe(429);
    expect(await limited?.json()).toEqual({ error: { code: "rate_limited", message: "Daily API limit reached. Try again tomorrow." } });
    expect(limited?.headers.get("retry-after")).toBe("60");
    vi.advanceTimersByTime(60_000);
    expect(await rateLimitResponse(request)).toBeNull();
  });

  it("fails closed in production when the shared counter is not configured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const response = await rateLimitResponse(new Request("https://example.test/api/mcp", { headers: { "x-forwarded-for": "198.51.100.72" } }));
    expect(response?.status).toBe(503);
    expect(await response?.json()).toEqual({ error: { code: "rate_limit_unavailable", message: "The API is temporarily unavailable." } });
  });

  it("does not group missing production client addresses into one caller", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
    const response = await rateLimitResponse(new Request("https://example.test/api/mcp"));
    expect(response?.status).toBe(503);
    expect(await response?.json()).toEqual({ error: { code: "client_ip_unavailable", message: "The API is temporarily unavailable." } });
  });

  it("reports the remaining Redis counter lifetime", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ result: [121, 37] })));
    const response = await rateLimitResponse(new Request("https://example.test/api/mcp", { headers: { "x-forwarded-for": "198.51.100.73" } }));
    expect(response?.status).toBe(429);
    expect(response?.headers.get("retry-after")).toBe("37");
  });
});
