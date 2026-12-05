// Resumable national crawl. Uses memory-only HTTP caching and writes extracted text, never raw files.
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../lib/paths";
import { crawlSite, type SiteResult } from "../find/crawl";
import { kindOf } from "../find/score";
import { downloadUrlOf } from "../fetch/run";
import { parseRobots, isAllowed, ALLOW_ALL, robotsPath, type RobotsRules } from "../lib/robots";
import { isPrivateAddress, looksLikeBotCheck, type HttpResult, type PoliteClient } from "../lib/http";
import { extractDocx, extractHtml, extractPdf } from "../text/extract";
import { siteKey } from "../lib/site";
import { discoverFallbackCandidates } from "./discover";
import { extractPdfFallback } from "./pdf-fallback";
import { mapConcurrent } from "./workers";
import { savedDistrictCounter } from "./progress";

type DistrictRow = { leaid: string; name: string; state: string; website: string | null; stratum: string; weight: number; reserve: boolean };
type Saved = { leaid: string; name: string; state: string; website: string | null; status: "read" | "no handbook found" | "blocked" | "couldn't read"; documents: Array<{ url: string; title: string; pages: Array<{ page: number; text: string }>; sha256: string; fetchedAt: string; kind: string; truncated: boolean }>; detail: string | null; completedAt: string };
type Cache = { url: string; status: number; contentType: string; body: Buffer };
const MAX_TEXT_CHARS_PER_DOCUMENT = 100_000;
const MAX_HTTP_BYTES = 15_000_000;
const MAX_CACHE_BYTES = 30_000_000;

const root = () => path.join(dataDir(), "national");
const resultPath = (id: string) => path.join(root(), "results", `${id}.json`);
const ua = "ByTheBookBot/0.1 (+https://getbythebook.vercel.app/method)";

export class NationalClient {
  networkRequests = 0;
  private cache = new Map<string, Cache>();
  private cachedBytes = 0;
  private robots = new Map<string, Promise<RobotsRules | "unreachable">>();
  private lanes = new Map<string, Promise<void>>();
  private nextAt = new Map<string, number>();
  async get(input: string): Promise<HttpResult> {
    let url: URL;
    try { url = new URL(input); } catch { return { ok: false, url: input, status: null, reason: "bad_url", detail: "invalid URL" }; }
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return { ok: false, url: input, status: null, reason: "bad_url", detail: "only public HTTP(S) links are allowed" };
    let current = url;
    for (let redirects = 0; redirects <= 5; redirects += 1) {
      if (current.protocol !== "http:" && current.protocol !== "https:") return { ok: false, url: current.toString(), status: null, reason: "bad_url", detail: "only public HTTP(S) links are allowed" };
      if (current.username || current.password) return { ok: false, url: current.toString(), status: null, reason: "bad_url", detail: "embedded credentials are refused" };
      current.hash = "";
      if (!(await this.publicHost(current.hostname))) return { ok: false, url: current.toString(), status: null, reason: "blocked", detail: "private or unresolved host refused" };
      const rules = await this.rules(current);
      if (rules === "unreachable") return { ok: false, url: current.toString(), status: null, reason: "network", detail: "robots.txt could not be read; skipped" };
      if (!isAllowed(rules, robotsPath(current))) return { ok: false, url: current.toString(), status: 403, reason: "robots", detail: "disallowed by robots.txt" };
      const cached = this.cache.get(current.toString());
      if (cached) return { ok: true, url: cached.url, status: cached.status, contentType: cached.contentType, body: cached.body, fromCache: true };
      await this.turn(siteKey(current.hostname), rules.crawlDelay ?? 0);
      let response: Response;
      try {
        this.networkRequests += 1;
        response = await fetch(current, { method: "GET", redirect: "manual", headers: { "User-Agent": ua, Accept: "text/html,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,*/*" }, signal: AbortSignal.timeout(15_000) });
      }
      catch (error) { return { ok: false, url: current.toString(), status: null, reason: "network", detail: error instanceof Error ? error.message : String(error) }; }
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location || redirects === 5) return { ok: false, url: current.toString(), status: response.status, reason: "redirects", detail: "too many or invalid redirects" };
        current = new URL(location, current); continue;
      }
      const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
      const body = await this.readLimited(response);
      if (!body) return { ok: false, url: current.toString(), status: response.status, reason: "too_large", detail: "over 15 MB" };
      if (looksLikeBotCheck(response.status, contentType, body) || [401, 403, 429].includes(response.status)) return { ok: false, url: current.toString(), status: response.status, reason: "blocked", detail: "site blocks automated reading" };
      if (response.status < 200 || response.status >= 300) return { ok: false, url: current.toString(), status: response.status, reason: "http", detail: `HTTP ${response.status}` };
      const record = { url: current.toString(), status: response.status, contentType, body };
      this.remember(record);
      return { ok: true, ...record, fromCache: false };
    }
    return { ok: false, url: input, status: null, reason: "redirects", detail: "redirect limit reached" };
  }
  private remember(record: Cache): void {
    this.cache.delete(record.url);
    this.cache.set(record.url, record);
    this.cachedBytes += record.body.length;
    while (this.cachedBytes > MAX_CACHE_BYTES && this.cache.size) {
      const oldestKey = this.cache.keys().next().value as string | undefined;
      if (!oldestKey) break;
      const oldest = this.cache.get(oldestKey)!;
      this.cache.delete(oldestKey);
      this.cachedBytes -= oldest.body.length;
    }
  }
  private async readLimited(response: Response): Promise<Buffer | null> {
    const declared = Number(response.headers.get("content-length") ?? "0");
    if (declared > MAX_HTTP_BYTES) { await response.body?.cancel(); return null; }
    if (!response.body) return Buffer.alloc(0);
    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks);
      total += value.byteLength;
      if (total > MAX_HTTP_BYTES) { await reader.cancel(); return null; }
      chunks.push(Buffer.from(value));
    }
  }
  private async publicHost(host: string): Promise<boolean> {
    const h = host.replace(/^\[|\]$/g, "").toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
    if (isIP(h)) return !isPrivateAddress(h);
    try { const records = await lookup(h, { all: true }); return records.length > 0 && records.every((r) => !isPrivateAddress(r.address)); } catch { return false; }
  }
  async robotsFor(origin: string): Promise<RobotsRules | "unreachable"> {
    return this.rules(new URL(origin));
  }
  private async rules(url: URL): Promise<RobotsRules | "unreachable"> {
    const origin = url.origin;
    let current = this.robots.get(origin);
    if (!current) {
      current = (async () => {
        let robotsUrl = new URL("/robots.txt", origin);
        for (let redirects = 0; redirects <= 5; redirects += 1) {
          if (!(await this.publicHost(robotsUrl.hostname))) return "unreachable";
          await this.turn(siteKey(robotsUrl.hostname), 0);
          try {
            this.networkRequests += 1;
            const response = await fetch(robotsUrl, { redirect: "manual", headers: { "User-Agent": ua }, signal: AbortSignal.timeout(10_000) });
            if (response.status >= 300 && response.status < 400) {
              const location = response.headers.get("location");
              if (!location) return ALLOW_ALL;
              robotsUrl = new URL(location, robotsUrl);
              continue;
            }
            if (response.status >= 500) return "unreachable";
            if (response.status >= 400) return ALLOW_ALL;
            return parseRobots(await response.text());
          } catch { return "unreachable"; }
        }
        return ALLOW_ALL;
      })();
      this.robots.set(origin, current);
    }
    return current;
  }
  private async turn(host: string, crawlDelay: number): Promise<void> {
    const prior = this.lanes.get(host) ?? Promise.resolve();
    let release!: () => void;
    const mine = new Promise<void>((resolve) => { release = resolve; });
    this.lanes.set(host, prior.then(() => mine));
    await prior;
    const wait = Math.max(1000, crawlDelay * 1000, (this.nextAt.get(host) ?? 0) - Date.now());
    this.nextAt.set(host, Date.now() + wait);
    await new Promise((resolve) => setTimeout(resolve, wait));
    release();
  }
}

function readJsonl<T>(file: string): T[] {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T) : [];
}

async function readDoc(client: NationalClient, url: string, issues: string[]): Promise<Saved["documents"][number] | null> {
  const sourceKind = kindOf(url);
  const result = await client.get(downloadUrlOf(url, sourceKind ?? ""));
  if (!result.ok) { issues.push(`${result.reason}: ${result.detail}`); return null; }
  const buffer = result.body;
  const contentType = result.contentType;
  const ext = new URL(result.url).pathname.toLowerCase();
  const kind = contentType.includes("pdf") || ext.endsWith(".pdf") ? "pdf"
    : contentType.includes("wordprocessingml") || ext.endsWith(".docx") ? "docx" : "html";
  let extracted = kind === "pdf" ? await extractPdf(buffer) : kind === "docx" ? await extractDocx(buffer) : extractHtml(buffer);
  if (kind === "pdf" && extracted.textStatus !== "ok") {
    const fallback = await extractPdfFallback(buffer);
    if (fallback.textStatus === "ok" || (extracted.textStatus === "scanned" && fallback.textStatus === "scanned")) extracted = fallback;
  }
  if (extracted.textStatus !== "ok" || !extracted.pages.length) {
    issues.push(extracted.textStatus === "scanned" ? "scanned PDF has no usable text layer" : `${kind} extraction failed${extracted.detail ? `: ${extracted.detail}` : ""}`);
    return null;
  }
  const contentHash = createHash("sha256").update(buffer).digest("hex");
  let remaining = MAX_TEXT_CHARS_PER_DOCUMENT;
  let truncated = false;
  const pages = extracted.pages.flatMap((page) => {
    if (remaining <= 0) { truncated = true; return []; }
    const text = page.text.slice(0, remaining);
    remaining -= text.length;
    if (text.length < page.text.length) truncated = true;
    return text ? [{ page: page.page, text }] : [];
  });
  return { url, title: extracted.title || new URL(url).pathname.split("/").pop() || "Handbook", pages, sha256: contentHash, fetchedAt: new Date().toISOString(), kind, truncated };
}

async function crawlOne(row: DistrictRow, client: NationalClient): Promise<Saved> {
  const base = { leaid: row.leaid, name: row.name, state: row.state, website: row.website };
  if (!row.website) return { ...base, status: "no handbook found", documents: [], detail: "No district website in the NCES directory.", completedAt: new Date().toISOString() };
  let result: SiteResult;
  try { result = await crawlSite(row.website, client as unknown as PoliteClient, new Date(), 2026); }
  catch (error) { return { ...base, status: "couldn't read", documents: [], detail: error instanceof Error ? error.message : String(error), completedAt: new Date().toISOString() }; }
  if (result.status === "blocked" || result.status === "robots") return { ...base, status: "blocked", documents: [], detail: result.detail, completedAt: new Date().toISOString() };
  if (result.status === "unreachable") return { ...base, status: "couldn't read", documents: [], detail: result.detail, completedAt: new Date().toISOString() };
  const documents: Saved["documents"] = [];
  const failed: string[] = [];
  const tried = new Set<string>();
  const tryCandidates = async (candidates: typeof result.candidates) => {
    for (const candidate of candidates) {
      if (documents.length >= 3 || tried.has(candidate.url)) continue;
      tried.add(candidate.url);
      const issues: string[] = [];
      const doc = await readDoc(client, candidate.url, issues);
      if (doc) documents.push(doc);
      else failed.push(`${candidate.url}: ${issues[0] ?? "no readable document text"}`);
    }
  };
  await tryCandidates(result.candidates.slice(0, 3));
  let fallbackCount = 0;
  if (!documents.length) {
    const fallback = await discoverFallbackCandidates(client, row.website, 2026);
    fallbackCount = fallback.length;
    await tryCandidates(fallback.slice(0, 3));
  }
  const status: Saved["status"] = documents.length ? "read" : tried.size && failed.length ? "couldn't read" : "no handbook found";
  const detail = status === "read"
    ? `${result.candidates.length} initial candidates; ${fallbackCount} fallback candidates; ${documents.length} readable documents`
    : failed.length
      ? `${failed.length} candidate documents could not be read; ${fallbackCount} fallback candidates checked; ${failed.filter((item) => item.includes("scanned PDF")).length} scanned PDFs: ${failed.slice(0, 3).join("; ")}`
      : "No handbook candidate found after the shared finder, common handbook routes, site search, and elementary-school pages.";
  return { ...base, status, documents, detail, completedAt: new Date().toISOString() };
}

function concurrencyFromEnv(): number {
  const raw = process.env.NATIONAL_CONCURRENCY ?? "12";
  const concurrency = Number(raw);
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 24) {
    throw new Error("NATIONAL_CONCURRENCY must be an integer from 1 to 24 (default 12).");
  }
  return concurrency;
}

async function main(): Promise<void> {
  const national = root();
  const sampleFile = path.join(national, "sample.jsonl");
  if (!fs.existsSync(sampleFile)) throw new Error("Missing DATA_DIR/national/sample.jsonl; run pipeline/national/sample.ts first.");
  const rows = readJsonl<DistrictRow>(sampleFile).filter((row) => !row.reserve);
  const resultsDir = path.join(national, "results"); fs.mkdirSync(resultsDir, { recursive: true });
  const docsFile = path.join(national, "documents.jsonl");
  const client = new NationalClient();
  const previous = new Map<string, Saved["status"]>();
  for (const row of rows) {
    const file = resultPath(row.leaid);
    if (!fs.existsSync(file)) continue;
    try { previous.set(row.leaid, (JSON.parse(fs.readFileSync(file, "utf8")) as Saved).status); }
    catch { /* invalid saved result is retried */ }
  }
  const pending = rows.filter((row) => previous.get(row.leaid) !== "read");
  // `pending` includes already-saved non-readable results that are being retried. Count
  // distinct result files, not writes across runs, or retries make this exceed 1,000.
  const saved = savedDistrictCounter(previous.keys());
  const readDone = rows.length - pending.length;
  let lastProgress = Math.floor(saved.size / 10) * 10;
  process.stdout.write(`National crawl resuming: ${saved.size}/${rows.length} districts saved; ${readDone} readable districts retained; ${pending.length} not-read districts to retry; concurrency ${concurrencyFromEnv()}\n`);
  await mapConcurrent(pending, concurrencyFromEnv(), async (row) => {
    let result: Saved;
    try {
      result = await crawlOne(row, client);
    } catch (error) {
      result = {
        leaid: row.leaid, name: row.name, state: row.state, website: row.website,
        status: "couldn't read", documents: [], detail: error instanceof Error ? error.message : String(error),
        completedAt: new Date().toISOString(),
      };
    }
    fs.writeFileSync(resultPath(row.leaid), JSON.stringify(result) + "\n");
    const priorSaved = saved.size;
    const savedCount = saved.add(row.leaid);
    if (result.documents.length) fs.appendFileSync(docsFile, result.documents.map((doc) => JSON.stringify({ leaid: row.leaid, url: doc.url, title: doc.title, sha256: doc.sha256, fetchedAt: doc.fetchedAt, kind: doc.kind, pages: doc.pages.length, chars: doc.pages.reduce((sum, page) => sum + page.text.length, 0), truncated: doc.truncated })).join("\n") + "\n");
    if (savedCount > priorSaved && (savedCount - lastProgress >= 10 || savedCount === rows.length)) {
      process.stdout.write(`National crawl saved ${savedCount}/${rows.length}\n`);
      lastProgress = Math.floor(savedCount / 10) * 10;
    }
  });
  process.stdout.write(`National crawl complete: ${saved.size}/${rows.length} unique districts saved\n`);
}

if (process.argv[1]?.endsWith("crawl.ts")) {
  main().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`); process.exitCode = 1; });
}
