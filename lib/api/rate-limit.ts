import { COUNTER_TIMEOUT_MS } from "@/lib/ui/counter-timeout";
import { visitorAddress, visitorKey } from "@/lib/ui/visitor";

const DAILY_LIMIT = 120;
const localCounts = new Map<string, { count: number; expiresAt: number }>();

/** The visitor's per-day hash (never the address itself), so the counter's key says nothing about who asked. */
function clientKey(request: Request, day: string): string {
  if (!visitorAddress(request) && process.env.NODE_ENV === "production") throw new Error("trusted client IP is missing");
  return visitorKey(request, day);
}

export async function rateLimitResponse(request: Request): Promise<Response | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const ttlSeconds = Math.max(1, Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()) / 1000));
  let visitor: string;
  try { visitor = clientKey(request, day); }
  catch {
    return Response.json({ error: { code: "client_ip_unavailable", message: "The API is temporarily unavailable." } }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const key = `bythebook:api:day:${day}:${visitor}`;
  if (!url || !token) {
    if (process.env.NODE_ENV === "production") {
      return Response.json({ error: { code: "rate_limit_unavailable", message: "The API is temporarily unavailable." } }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    const nowMs = now.getTime();
    const entry = localCounts.get(key);
    const next = !entry || entry.expiresAt <= nowMs ? { count: 1, expiresAt: nowMs + ttlSeconds * 1000 } : { ...entry, count: entry.count + 1 };
    localCounts.set(key, next);
    if (next.count <= DAILY_LIMIT) return null;
    return Response.json({ error: { code: "rate_limited", message: "Daily API limit reached. Try again tomorrow." } }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(Math.max(1, Math.ceil((next.expiresAt - nowMs) / 1000))) } });
  }
  try {
    const script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]); end; return {n,redis.call('TTL',KEYS[1])}";
    const response = await fetch(`${url.replace(/\/$/, "")}/eval/${encodeURIComponent(script)}/1/${encodeURIComponent(key)}/${ttlSeconds}`, {
      method: "POST", headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
      signal: AbortSignal.timeout(COUNTER_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error("rate limit service returned an error");
    const payload = await response.json() as { result?: unknown };
    const result = payload.result;
    if (!Array.isArray(result)) throw new Error("rate limit service returned an invalid count");
    const count = Number(result[0]);
    const ttl = Number(result[1]);
    if (!Number.isFinite(count) || count < 1 || !Number.isFinite(ttl)) throw new Error("rate limit service returned an invalid count");
    if (count <= DAILY_LIMIT) return null;
    return Response.json({ error: { code: "rate_limited", message: "Daily API limit reached. Try again tomorrow." } }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(Math.max(1, ttl)) } });
  } catch {
    return Response.json({ error: { code: "rate_limit_unavailable", message: "The API is temporarily unavailable." } }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
