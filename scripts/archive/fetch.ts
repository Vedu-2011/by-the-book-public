// The only way the time machine talks to the internet. It talks to web.archive.org and nothing else.
// Manners (docs/ARCHIVE.md): one request at a time · 2 s between request starts · User-Agent names the project ·
// back off on 429 / 5xx / network errors · only good (200) answers are cached on disk, so a retry is a real retry.
// (pipeline/lib/http.ts caches every answer, errors included, which is right for school sites but would turn a
// passing Archive 503 into a permanent one here.)
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { WAYBACK_HOST } from "@/engine/archive/cdx";
import { USER_AGENT } from "@/pipeline/lib/paths";

export const GAP_MS = 2_000;
const BACKOFF_MS = [10_000, 30_000, 90_000] as const;
/** "Slow down" (HTTP 429) means stop for 10 minutes before trying again (time-machine rule, docs/HISTORY.md). */
export const SLOW_DOWN_MS = 10 * 60_000;
const TIMEOUT_MS = 90_000;
const MAX_BYTES = 40 * 1024 * 1024;
const MAX_REDIRECTS = 5;

export type ArchiveResponse =
  | { ok: true; status: number; contentType: string; body: Buffer; fromCache: boolean; finalUrl: string }
  | { ok: false; status: number | null; detail: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/** Reads the body piece by piece and stops at MAX_BYTES (null), even when Content-Length is missing or wrong. */
export async function readLimited(res: Response, maxBytes = MAX_BYTES): Promise<Buffer | null> {
  if (!res.body) return Buffer.alloc(0);
  const chunks: Buffer[] = [];
  let total = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

export class ArchiveClient {
  private lastStart = 0;
  networkRequests = 0;

  constructor(private readonly cacheDir: string, private readonly log: (line: string) => void = () => {}) {}

  private cachePaths(url: string) {
    const h = hash(url);
    const dir = path.join(this.cacheDir, h.slice(0, 2));
    return { dir, meta: path.join(dir, `${h}.json`), body: path.join(dir, `${h}.bin`) };
  }

  private readCache(url: string): ArchiveResponse | null {
    const p = this.cachePaths(url);
    if (!fs.existsSync(p.meta) || !fs.existsSync(p.body)) return null;
    try {
      const meta = JSON.parse(fs.readFileSync(p.meta, "utf8")) as { status: number; contentType: string; finalUrl: string };
      return { ok: true, status: meta.status, contentType: meta.contentType, finalUrl: meta.finalUrl, body: fs.readFileSync(p.body), fromCache: true };
    } catch {
      return null;
    }
  }

  private writeCache(url: string, r: Extract<ArchiveResponse, { ok: true }>): void {
    const p = this.cachePaths(url);
    fs.mkdirSync(p.dir, { recursive: true });
    fs.writeFileSync(p.body, r.body);
    fs.writeFileSync(p.meta, JSON.stringify({ url, status: r.status, contentType: r.contentType, finalUrl: r.finalUrl, savedAt: new Date().toISOString() }));
  }

  private async waitTurn(): Promise<void> {
    const wait = this.lastStart + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    this.lastStart = Date.now();
  }

  /** One GET, following redirects only inside web.archive.org. No retries. */
  private async once(startUrl: string): Promise<ArchiveResponse> {
    let url = startUrl;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const u = new URL(url);
      if (u.protocol !== "https:" || u.hostname !== WAYBACK_HOST) return { ok: false, status: null, detail: `refused non-Archive link ${u.hostname}` };
      await this.waitTurn();
      this.networkRequests += 1;
      let res: Response;
      try {
        res = await fetch(url, { redirect: "manual", headers: { "User-Agent": USER_AGENT, Accept: "*/*" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      } catch (err: unknown) {
        return { ok: false, status: null, detail: err instanceof Error ? `${err.name}: ${err.message}` : String(err) };
      }
      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location) {
        await res.body?.cancel();
        url = new URL(location, url).toString();
        continue;
      }
      const declared = Number(res.headers.get("content-length") ?? "0");
      if (declared > MAX_BYTES) {
        await res.body?.cancel();
        return { ok: false, status: res.status, detail: `over ${MAX_BYTES} bytes` };
      }
      let body: Buffer | null;
      try {
        body = await readLimited(res);
      } catch (err: unknown) {
        return { ok: false, status: null, detail: err instanceof Error ? `${err.name}: ${err.message}` : String(err) };
      }
      if (body === null) return { ok: false, status: res.status, detail: `over ${MAX_BYTES} bytes` };
      if (res.status !== 200) return { ok: false, status: res.status, detail: `HTTP ${res.status}` };
      return { ok: true, status: 200, contentType: (res.headers.get("content-type") ?? "").toLowerCase(), body, fromCache: false, finalUrl: url };
    }
    return { ok: false, status: null, detail: "too many redirects" };
  }

  /** GET with cache and back-off. Retries only errors that may pass (429, 5xx, network); a 404 is final. */
  async get(url: string): Promise<ArchiveResponse> {
    const cached = this.readCache(url);
    if (cached) return cached;
    let last: ArchiveResponse = { ok: false, status: null, detail: "not tried" };
    for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt += 1) {
      last = await this.once(url);
      if (last.ok) {
        this.writeCache(url, last);
        return last;
      }
      const final = last.detail.startsWith("refused") || last.detail.startsWith("over") || last.detail === "too many redirects";
      const passing = !final && (last.status === null || last.status === 429 || last.status >= 500);
      if (!passing || attempt === BACKOFF_MS.length) return last;
      const wait = last.status === 429 ? SLOW_DOWN_MS : BACKOFF_MS[attempt];
      this.log(`  back off ${wait / 1000}s after ${last.detail}`);
      await sleep(wait);
    }
    return last;
  }
}
