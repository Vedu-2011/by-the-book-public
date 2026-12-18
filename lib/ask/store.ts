// Spending caps, the per-visitor pace limit, the answer cache and the ledger for "Ask your handbook".
// On Vercel this is the shared Upstash Redis (every key starts "bythebook:ask:"; never flushed). With no Redis the
// ask step is "resting": it never spends without a shared counter. Tests use the in-memory store.

/** Hard caps (US dollars). Changing these is a planner decision. */
export const ASK_TOTAL_CAP_USD = 3;
export const ASK_DAILY_CAP_USD = 0.5;
/** One question per visitor per this many seconds. */
export const ASK_PACE_SECONDS = 10;
/** Cached answers live this long (same school + same question = same answer, no new spend). */
export const ASK_CACHE_SECONDS = 60 * 60 * 24 * 30;

const MICRO = 1_000_000;
const toMicro = (usd: number) => Math.ceil(usd * MICRO);

export interface LedgerRow {
  at: string;
  model: string;
  school: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export interface AskStore {
  /** true = this visitor may ask now (and the pace window starts). */
  pace(visitor: string): Promise<boolean>;
  getCache(key: string): Promise<string | null>;
  setCache(key: string, value: string): Promise<void>;
  /** Reserves `usd` against both caps in one atomic step; false = a cap would be passed (nothing reserved). */
  reserve(usd: number, day: string): Promise<boolean>;
  /** Corrects a reservation to the real cost (delta may be negative). */
  settle(deltaUsd: number, day: string): Promise<void>;
  ledger(row: LedgerRow): Promise<void>;
  spent(day: string): Promise<{ totalUsd: number; dayUsd: number }>;
}

const KEY = {
  total: "bythebook:ask:spent:total",
  day: (d: string) => `bythebook:ask:spent:${d}`,
  pace: (v: string) => `bythebook:ask:pace:${v}`,
  cache: (k: string) => `bythebook:ask:cache:${k}`,
  ledger: "bythebook:ask:ledger",
};

// Atomic: add the reservation to both counters only when neither cap would be passed.
const RESERVE =
  "local t=tonumber(redis.call('GET',KEYS[1]) or '0') local d=tonumber(redis.call('GET',KEYS[2]) or '0') " +
  "local r=tonumber(ARGV[1]) if t+r>tonumber(ARGV[2]) or d+r>tonumber(ARGV[3]) then return 0 end " +
  "redis.call('INCRBY',KEYS[1],r) redis.call('INCRBY',KEYS[2],r) redis.call('EXPIRE',KEYS[2],ARGV[4]) return 1";

type Command = (string | number)[];

async function upstash(commands: Command[]): Promise<unknown[]> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Redis is not configured");
  for (const c of commands) {
    const key = String(c[0] === "EVAL" ? c[3] : c[1]);
    if (!key.startsWith("bythebook:ask:")) throw new Error(`key without bythebook:ask: prefix: ${key}`);
  }
  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash HTTP ${res.status}`);
  const rows = (await res.json()) as { result?: unknown; error?: string }[];
  const failed = rows.find((r) => r.error);
  if (failed) throw new Error(`Upstash: ${failed.error}`);
  return rows.map((r) => r.result);
}

export const redisAskStore: AskStore = {
  async pace(visitor) {
    const [ok] = await upstash([["SET", KEY.pace(visitor), "1", "NX", "EX", ASK_PACE_SECONDS]]);
    return ok === "OK";
  },
  async getCache(key) {
    const [v] = await upstash([["GET", KEY.cache(key)]]);
    return typeof v === "string" ? v : null;
  },
  async setCache(key, value) {
    await upstash([["SET", KEY.cache(key), value, "EX", ASK_CACHE_SECONDS]]);
  },
  async reserve(usd, day) {
    const [ok] = await upstash([
      ["EVAL", RESERVE, 2, KEY.total, KEY.day(day), toMicro(usd), toMicro(ASK_TOTAL_CAP_USD), toMicro(ASK_DAILY_CAP_USD), 60 * 60 * 48],
    ]);
    return Number(ok) === 1;
  },
  async settle(deltaUsd, day) {
    const micro = deltaUsd >= 0 ? toMicro(deltaUsd) : -Math.floor(-deltaUsd * MICRO);
    if (micro === 0) return;
    await upstash([["INCRBY", KEY.total, micro], ["INCRBY", KEY.day(day), micro]]);
  },
  async ledger(row) {
    await upstash([["RPUSH", KEY.ledger, JSON.stringify(row)]]);
  },
  async spent(day) {
    const [t, d] = await upstash([["GET", KEY.total], ["GET", KEY.day(day)]]);
    return { totalUsd: Number(t ?? 0) / MICRO, dayUsd: Number(d ?? 0) / MICRO };
  },
};

/** For tests: the same rules, in memory. */
export function memoryAskStore(start: { totalUsd?: number; dayUsd?: number } = {}): AskStore & { rows: LedgerRow[] } {
  let total = toMicro(start.totalUsd ?? 0);
  const days = new Map<string, number>();
  const paced = new Set<string>();
  const cache = new Map<string, string>();
  const rows: LedgerRow[] = [];
  return {
    rows,
    async pace(v) {
      if (paced.has(v)) return false;
      paced.add(v);
      return true;
    },
    async getCache(k) {
      return cache.get(k) ?? null;
    },
    async setCache(k, v) {
      cache.set(k, v);
    },
    async reserve(usd, day) {
      const r = toMicro(usd);
      const d = days.get(day) ?? toMicro(start.dayUsd ?? 0);
      if (total + r > toMicro(ASK_TOTAL_CAP_USD) || d + r > toMicro(ASK_DAILY_CAP_USD)) return false;
      total += r;
      days.set(day, d + r);
      return true;
    },
    async settle(delta, day) {
      const m = Math.round(delta * MICRO);
      total += m;
      days.set(day, (days.get(day) ?? 0) + m);
    },
    async ledger(row) {
      rows.push(row);
    },
    async spent(day) {
      return { totalUsd: total / MICRO, dayUsd: (days.get(day) ?? 0) / MICRO };
    },
  };
}

/** The store to use on the server, or null when no shared counter is configured (then Ask rests). */
export function serverAskStore(): AskStore | null {
  return process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN ? redisAskStore : null;
}
