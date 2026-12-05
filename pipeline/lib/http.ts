// The only way the pipeline talks to the internet.
// Manners (docs/SETUP.md, special rule 6): obey robots.txt · at most 1 request per second per site ·
// 10-second timeout · every response cached on disk · GET only (never logs in, never submits a form).
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import fs from "node:fs";
import path from "node:path";
import { USER_AGENT } from "./paths";
import { ALLOW_ALL, isAllowed, parseRobots, robotsPath, type RobotsRules } from "./robots";
import { siteKey } from "./site";

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export type HttpResult =
  | {
      ok: true;
      url: string; // final URL after redirects
      status: number;
      contentType: string;
      body: Buffer;
      fromCache: boolean;
    }
  | {
      ok: false;
      url: string;
      status: number | null;
      reason: "robots" | "blocked" | "http" | "network" | "too_large" | "bad_url" | "redirects";
      detail: string;
    };

type CachedMeta = { url: string; status: number; contentType: string; location: string | null; savedAt: string };

/** True for loopback, private, link-local, unique-local and unspecified addresses (IPv4 and IPv6). */
export function isPrivateAddress(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^::ffff:/, "");
  if (isIP(v) === 4) {
    const [a, b] = v.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  return v === "::1" || v === "::" || v.startsWith("fe80:") || v.startsWith("fc") || v.startsWith("fd");
}

/** Never let a school site (or a redirect) point the crawler at this computer or the home network. */
function isLocalName(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  return isIP(h) !== 0 && isPrivateAddress(h);
}

async function resolvesPublic(host: string): Promise<boolean> {
  if (isLocalName(host)) return false;
  const h = host.replace(/^\[|\]$/g, "");
  if (isIP(h) !== 0) return true;
  try {
    const addrs = await lookup(h, { all: true });
    return addrs.length > 0 && addrs.every((a) => !isPrivateAddress(a.address));
  } catch {
    return false; // fail closed: if we can't check the address, we don't connect
  }
}

export type ClientOptions = {
  cacheDir: string;
  fetcher?: Fetcher;
  minIntervalMs?: number;
  timeoutMs?: number;
  maxBytes?: number;
  /** Offline mode: answer from the cache only, never touch the network. */
  cacheOnly?: boolean;
  /** Host safety check. Default: DNS-resolve and refuse private addresses (with a fake fetcher: names only). */
  allowHost?: (host: string) => Promise<boolean>;
};

const MAX_REDIRECTS = 5;
const MAX_CRAWL_DELAY_MS = 10_000;
const DEFAULT_MAX_BYTES = 40 * 1024 * 1024;

export function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

/** Pages that are a bot check rather than the real page (Cloudflare, Radware and similar). */
export function looksLikeBotCheck(status: number, contentType: string, body: Buffer): boolean {
  if (!contentType.includes("html")) return false;
  const head = body.subarray(0, 20_000).toString("utf8").toLowerCase();
  const markers = ["captcha", "cf-chl", "attention required", "just a moment...", "perfdrive", "are you a robot"];
  const hit = markers.some((m) => head.includes(m));
  return hit && (status === 403 || status === 429 || status === 503 || head.includes("<title>radware captcha"));
}

export class PoliteClient {
  private readonly fetcher: Fetcher;
  private readonly cacheDir: string;
  private readonly minIntervalMs: number;
  private readonly timeoutMs: number;
  private readonly maxBytes: number;
  private readonly cacheOnly: boolean;
  private readonly allowHost: (host: string) => Promise<boolean>;
  private readonly hostOk = new Map<string, Promise<boolean>>();
  private readonly lanes = new Map<string, Promise<void>>();
  private readonly robots = new Map<string, Promise<RobotsRules | "unreachable">>();
  networkRequests = 0;

  constructor(opts: ClientOptions) {
    this.fetcher = opts.fetcher ?? ((url, init) => fetch(url, init));
    this.cacheDir = opts.cacheDir;
    this.minIntervalMs = opts.minIntervalMs ?? 1000;
    this.timeoutMs = opts.timeoutMs ?? 10_000;
    this.maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;
    this.cacheOnly = opts.cacheOnly ?? false;
    this.allowHost = opts.allowHost ?? (opts.fetcher ? async (h) => !isLocalName(h) : resolvesPublic);
  }

  private cachePaths(url: string): { meta: string; body: string } {
    const h = sha256(url);
    const dir = path.join(this.cacheDir, h.slice(0, 2));
    return { meta: path.join(dir, `${h}.json`), body: path.join(dir, `${h}.bin`) };
  }

  private readCache(url: string): { meta: CachedMeta; body: Buffer } | null {
    const p = this.cachePaths(url);
    if (!fs.existsSync(p.meta) || !fs.existsSync(p.body)) return null;
    try {
      return { meta: JSON.parse(fs.readFileSync(p.meta, "utf8")) as CachedMeta, body: fs.readFileSync(p.body) };
    } catch {
      return null;
    }
  }

  private writeCache(meta: CachedMeta, body: Buffer): void {
    const p = this.cachePaths(meta.url);
    fs.mkdirSync(path.dirname(p.meta), { recursive: true });
    fs.writeFileSync(p.body, body);
    fs.writeFileSync(p.meta, JSON.stringify(meta));
  }

  /** Waits for this site's turn: one request per minIntervalMs (or the site's crawl-delay, if longer). */
  private async takeTurn(key: string, extraDelayMs: number): Promise<void> {
    const gap = Math.max(this.minIntervalMs, Math.min(extraDelayMs, MAX_CRAWL_DELAY_MS));
    const previous = this.lanes.get(key) ?? Promise.resolve();
    let release!: () => void;
    const mine = new Promise<void>((r) => (release = r));
    this.lanes.set(key, previous.then(() => mine));
    await previous;
    setTimeout(release, gap);
    // The timer runs while this request is in flight, so the gap is measured start-to-start.
  }

  /** One GET with no redirect following. Cached. */
  private async getOnce(
    url: string,
    crawlDelayMs: number,
  ): Promise<{ meta: CachedMeta; body: Buffer; fromCache: boolean } | { error: HttpResult & { ok: false } }> {
    const cached = this.readCache(url);
    if (cached) return { ...cached, fromCache: true };
    if (this.cacheOnly) return { error: { ok: false, url, status: null, reason: "network", detail: "not in cache" } };

    const first = await this.download(url, crawlDelayMs);
    if (!("error" in first) || first.error.reason !== "network") return first;
    return this.download(url, crawlDelayMs); // one retry for a passing network error
  }

  private async download(
    url: string,
    crawlDelayMs: number,
  ): Promise<{ meta: CachedMeta; body: Buffer; fromCache: boolean } | { error: HttpResult & { ok: false } }> {
    await this.takeTurn(siteKey(new URL(url).hostname), crawlDelayMs);
    this.networkRequests += 1;
    try {
      const res = await this.fetcher(url, {
        method: "GET",
        redirect: "manual",
        headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      const body = await this.readLimited(res);
      if (body === null) {
        return { error: { ok: false, url, status: res.status, reason: "too_large", detail: `over ${this.maxBytes} bytes` } };
      }
      const meta: CachedMeta = {
        url,
        status: res.status,
        contentType: (res.headers.get("content-type") ?? "").toLowerCase(),
        location: res.headers.get("location"),
        savedAt: new Date().toISOString(),
      };
      this.writeCache(meta, body);
      return { meta, body, fromCache: false };
    } catch (err: unknown) {
      const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
      return { error: { ok: false, url, status: null, reason: "network", detail } };
    }
  }

  private async readLimited(res: Response): Promise<Buffer | null> {
    const declared = Number(res.headers.get("content-length") ?? "0");
    if (declared > this.maxBytes) {
      await res.body?.cancel();
      return null;
    }
    if (!res.body) return Buffer.alloc(0);
    const chunks: Buffer[] = [];
    let total = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > this.maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks);
  }

  /** Cached host safety check (no private, loopback or local addresses). */
  private hostAllowed(hostname: string): Promise<boolean> {
    let ok = this.hostOk.get(hostname);
    if (!ok) {
      ok = this.allowHost(hostname);
      this.hostOk.set(hostname, ok);
    }
    return ok;
  }

  /** robots.txt rules for a host. 4xx → allow all; 5xx or unreachable → treat the host as off-limits. */
  async robotsFor(origin: string): Promise<RobotsRules | "unreachable"> {
    let p = this.robots.get(origin);
    if (!p) {
      p = (async () => {
        // RFC 9309: follow up to 5 redirects for robots.txt itself (fetching robots.txt is always allowed).
        let url = `${origin}/robots.txt`;
        for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
          if (!(await this.hostAllowed(new URL(url).hostname))) return "unreachable" as const;
          const r = await this.getOnce(url, 0);
          if ("error" in r) return "unreachable" as const;
          const { status, location } = r.meta;
          if (status >= 300 && status < 400 && location) {
            try {
              url = new URL(location, url).toString();
            } catch {
              return ALLOW_ALL;
            }
            continue;
          }
          if (status >= 500) return "unreachable" as const;
          if (status >= 300) return ALLOW_ALL; // 4xx (or a redirect with no target): no rules
          return parseRobots(r.body.toString("utf8"));
        }
        return ALLOW_ALL; // too many redirects counts as "unavailable" (RFC 9309 → no rules)
      })();
      this.robots.set(origin, p);
    }
    return p;
  }

  /** GET with robots.txt checks on every hop, manual redirects, cache and per-site pacing. */
  async get(rawUrl: string): Promise<HttpResult> {
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      return { ok: false, url: rawUrl, status: null, reason: "bad_url", detail: "not a URL" };
    }
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return { ok: false, url: url.toString(), status: null, reason: "bad_url", detail: url.protocol };
      }
      url.hash = "";
      const href = url.toString();
      if (!(await this.hostAllowed(url.hostname))) {
        return { ok: false, url: href, status: null, reason: "bad_url", detail: "address check failed (private, local, or DNS did not answer)" };
      }
      const rules = await this.robotsFor(url.origin);
      if (rules === "unreachable") {
        return { ok: false, url: href, status: null, reason: "network", detail: "robots.txt unreachable" };
      }
      if (!isAllowed(rules, robotsPath(url))) {
        return { ok: false, url: href, status: null, reason: "robots", detail: "robots.txt disallows" };
      }
      const r = await this.getOnce(href, (rules.crawlDelay ?? 0) * 1000);
      if ("error" in r) return r.error;
      const { status, contentType, location } = r.meta;
      if (status >= 300 && status < 400 && location) {
        try {
          url = new URL(location, href);
        } catch {
          return { ok: false, url: href, status, reason: "bad_url", detail: `bad redirect ${location}` };
        }
        continue;
      }
      if (looksLikeBotCheck(status, contentType, r.body)) {
        return { ok: false, url: href, status, reason: "blocked", detail: "bot check page" };
      }
      if (status === 401 || status === 403 || status === 429) {
        return { ok: false, url: href, status, reason: "blocked", detail: `HTTP ${status}` };
      }
      if (status >= 400) return { ok: false, url: href, status, reason: "http", detail: `HTTP ${status}` };
      return { ok: true, url: href, status, contentType, body: r.body, fromCache: r.fromCache };
    }
    return { ok: false, url: url.toString(), status: null, reason: "redirects", detail: "too many redirects" };
  }
}
