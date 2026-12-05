// One polite request per unique link (inside and outside the site), at most one per second per outside site.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { LINK_TIMEOUT_MS, PER_HOST_GAP_MS } from "./config";

const run = promisify(execFile);

export type LinkResult = {
  url: string;
  status: number | null;
  /** ok · broken (404/410/5xx/network error) · blocked (the site refuses robots: 401/403/429/999) · redirect-loop */
  verdict: "ok" | "broken" | "blocked";
  note: string;
};

const BLOCKED = new Set([401, 403, 405, 406, 429, 451, 999]);
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Verdict for one finished request. */
export function verdictFor(status: number | null): LinkResult["verdict"] {
  if (status === null) return "broken";
  if (status < 400) return "ok";
  return BLOCKED.has(status) ? "blocked" : "broken";
}

async function requestOnce(url: string): Promise<LinkResult> {
  try {
    // GET with a 1-byte range: some servers reject HEAD; this downloads almost nothing.
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: { "user-agent": UA, range: "bytes=0-0", accept: "*/*" },
      signal: AbortSignal.timeout(LINK_TIMEOUT_MS),
    });
    await response.body?.cancel().catch(() => undefined);
    return { url, status: response.status, verdict: verdictFor(response.status), note: response.redirected ? `→ ${response.url}` : "" };
  } catch (error) {
    const message = error instanceof Error ? (error.cause instanceof Error ? error.cause.message : error.message) : String(error);
    // Node ships its own certificate list; some good sites (ilga.gov) chain to a root only the system knows. Ask curl.
    if (/certificate|issuer/i.test(message)) return curlOnce(url, message);
    return { url, status: null, verdict: "broken", note: message.slice(0, 120) };
  }
}

async function curlOnce(url: string, why: string): Promise<LinkResult> {
  try {
    const { stdout } = await run("curl", ["-s", "-o", "/dev/null", "-L", "-r", "0-0", "-A", UA, "--max-time", String(LINK_TIMEOUT_MS / 1000), "-w", "%{http_code}", url]);
    const status = Number(stdout.trim()) || null;
    return { url, status, verdict: verdictFor(status), note: `checked with curl (Node said: ${why.slice(0, 60)})` };
  } catch {
    return { url, status: null, verdict: "broken", note: why.slice(0, 120) };
  }
}

/** Check every link once, in order, waiting PER_HOST_GAP_MS between two requests to the same site. */
export async function checkLinks(urls: string[], onDone?: (result: LinkResult, index: number) => void): Promise<LinkResult[]> {
  const lastHit = new Map<string, number>();
  const results: LinkResult[] = [];
  for (const [index, url] of urls.entries()) {
    let host = "";
    try { host = new URL(url).host; } catch { results.push({ url, status: null, verdict: "broken", note: "not a valid address" }); continue; }
    const wait = (lastHit.get(host) ?? 0) + PER_HOST_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
    const result = await requestOnce(url);
    results.push(result);
    onDone?.(result, index);
  }
  return results;
}
