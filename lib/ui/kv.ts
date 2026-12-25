// Upstash Redis over its REST API (env from the Vercel Marketplace, prefix KV_).
// The database is shared with other apps: every key we write starts with "bythebook:". Never flush it.
import "server-only";
import { COUNTER_TIMEOUT_MS } from "@/lib/ui/counter-timeout";
import { OLD_REPORTS_KEY, REPORT_KEEP_SECONDS, type ReportStore } from "@/lib/ui/report";

type Command = (string | number)[];

const INCREMENT_WITH_EXPIRY =
  "local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return n";

const APPEND_WITH_EXPIRY = "redis.call('RPUSH', KEYS[1], ARGV[1]) return redis.call('EXPIRE', KEYS[1], ARGV[2])";
const EXPIRE_IF_ENDLESS = "if redis.call('TTL', KEYS[1]) == -1 then return redis.call('EXPIRE', KEYS[1], ARGV[1]) end return 0";

async function pipeline(commands: Command[]): Promise<unknown[]> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("KV_REST_API_URL / KV_REST_API_TOKEN are not set");
  for (const command of commands) {
    // EVAL script numkeys key ... → the key is the 4th item; every other command here has it 2nd.
    const key = command[0] === "EVAL" ? command[3] : command[1];
    if (!String(key).startsWith("bythebook:")) throw new Error(`key without bythebook: prefix: ${key}`);
  }
  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    cache: "no-store",
    signal: AbortSignal.timeout(COUNTER_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Upstash HTTP ${res.status}`);
  const rows = (await res.json()) as { result?: unknown; error?: string }[];
  const failed = rows.find((r) => r.error);
  if (failed) throw new Error(`Upstash: ${failed.error}`);
  return rows.map((r) => r.result);
}

export const upstashReportStore: ReportStore = {
  async increment(key, ttlSeconds) {
    // One atomic step on the server: add 1, and set the expiry when the counter is new.
    const [count] = await pipeline([["EVAL", INCREMENT_WITH_EXPIRY, 1, key, ttlSeconds]]);
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1) throw new Error("the counter gave no count");
    return n;
  },
  async append(key, value) {
    await pipeline([
      ["EVAL", APPEND_WITH_EXPIRY, 1, key, value, REPORT_KEEP_SECONDS],
      // Reports saved before the monthly lists had no end date: this gives that list one, once.
      ["EVAL", EXPIRE_IF_ENDLESS, 1, OLD_REPORTS_KEY, REPORT_KEEP_SECONDS],
    ]);
  },
};
