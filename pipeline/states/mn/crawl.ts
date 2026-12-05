// Crawls ONE website looking for handbook-like documents.
// Home page → sitemap.xml (if there is one, up to MAX_SITEMAPS files) → up to MAX_PAGES same-site pages,
// visiting handbook-looking links first, then parent/student pages. Never leaves the site to crawl, but records
// documents linked from it that live elsewhere (Google Docs, file hosts).
import type { HttpResult, PoliteClient } from "../../lib/http";
import { siteKey } from "../../lib/site";
import { extractLinks, extractTitle, parseSitemap, visibleTextLength, type Link } from "../../find/html";
import { CANDIDATE_MIN_SCORE, canonicalUrl, followPriority, kindOf, scoreLink, type CandidateKind } from "../../find/score";

export const MAX_PAGES = 40;
const MAX_SITEMAPS = 3;
const MAX_DEPTH = 3;
const LONG_HTML_CHARS = 4000;
const SKIP_EXT = /\.(jpe?g|png|gif|webp|svg|ico|mp[34]|mov|avi|zip|xlsx?|pptx?|csv|ics|css|js|json|xml|doc|rtf|txt)$/i;

/** Minnesota delegates k12.mn.us domains per district, unlike generic siteKey's fallback .mn.us grouping. */
export function mnCrawlSiteKey(hostname: string): string {
  const host = hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  const labels = host.split(".");
  if (host.endsWith(".k12.mn.us")) return labels.slice(-4).join(".");
  if (host.endsWith(".mn.us")) return labels.slice(-3).join(".");
  return siteKey(host);
}

export function sameMnSite(a: URL, b: URL): boolean {
  return mnCrawlSiteKey(a.hostname) === mnCrawlSiteKey(b.hostname);
}

export type Candidate = {
  url: string;
  text: string;
  kind: CandidateKind;
  score: number;
  reasons: string[];
  foundOn: string;
};

export type SiteStatus = "ok" | "blocked" | "robots" | "unreachable";

export type SiteResult = {
  startUrl: string;
  finalUrl: string | null;
  siteKey: string;
  status: SiteStatus;
  detail: string | null;
  pagesVisited: number;
  sitemapUrls: number;
  candidates: Candidate[];
  crawledAt: string;
};

function failureStatus(r: Extract<HttpResult, { ok: false }>): SiteStatus {
  if (r.reason === "robots") return "robots";
  if (r.reason === "blocked") return "blocked";
  return "unreachable";
}

function isHtml(contentType: string): boolean {
  return contentType.includes("html") || contentType === "";
}

function contentKind(contentType: string): CandidateKind | null {
  if (contentType.includes("pdf")) return "pdf";
  if (contentType.includes("wordprocessingml")) return "docx";
  return null;
}

const KIND_ORDER: Record<CandidateKind, number> = { pdf: 0, docx: 0, gdoc: 0, gdrive: 0, html: 1 };

/** origin + path, ignoring the query: "/docs/handbook?l=es" and "/docs/handbook/" are the same page. */
export function pageKey(url: string): string {
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}`.toLowerCase();
  } catch {
    return url;
  }
}

class CandidateSet {
  private readonly byKey = new Map<string, Candidate>();
  add(raw: Candidate): void {
    const c = { ...raw, url: canonicalUrl(raw.url) };
    const key = c.kind === "html" ? pageKey(c.url) : c.url;
    const prev = this.byKey.get(key);
    const better = !prev || c.score > prev.score || (c.score === prev.score && c.url.length < prev.url.length);
    if (better) this.byKey.set(key, prev && !c.text ? { ...c, text: prev.text } : c);
  }
  list(): Candidate[] {
    const depth = (u: string) => new URL(u).pathname.split("/").filter(Boolean).length;
    return [...this.byKey.values()].sort(
      (a, b) =>
        b.score - a.score || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || depth(a.url) - depth(b.url) || a.url.localeCompare(b.url),
    );
  }
}

type QueueItem = { url: string; priority: number; depth: number };

export async function crawlMnSite(startUrl: string, client: PoliteClient, now: Date, startYear: number): Promise<SiteResult> {
  const base = {
    startUrl,
    siteKey: mnCrawlSiteKey(new URL(startUrl).hostname),
    crawledAt: now.toISOString(),
  };
  const home = await client.get(startUrl);
  if (!home.ok) {
    return {
      ...base,
      finalUrl: null,
      status: failureStatus(home),
      detail: `${home.reason}: ${home.detail}`,
      pagesVisited: 0,
      sitemapUrls: 0,
      candidates: [],
    };
  }

  const homeUrl = new URL(home.url);
  const onSite = (u: URL) => sameMnSite(u, homeUrl) || sameMnSite(u, new URL(startUrl));
  const candidates = new CandidateSet();
  const visited = new Set<string>([pageKey(startUrl), pageKey(home.url)]);
  const queued = new Set<string>();
  const queue: QueueItem[] = [];

  const consider = (link: Link, foundOn: string, depth: number) => {
    let u: URL;
    try {
      u = new URL(link.url);
    } catch {
      return;
    }
    const kind = kindOf(link.url);
    if (kind) {
      const s = scoreLink(link.url, link.text, startYear);
      if (s.score >= CANDIDATE_MIN_SCORE) candidates.add({ url: link.url, text: link.text, kind, ...s, foundOn });
      return;
    }
    if (!onSite(u) || SKIP_EXT.test(u.pathname) || depth > MAX_DEPTH) return;
    const priority = followPriority(link.url, link.text);
    const key = pageKey(link.url);
    if (priority === 0 || visited.has(key) || queued.has(key)) return;
    queued.add(key);
    queue.push({ url: link.url, priority, depth });
  };

  const readPage = (r: Extract<HttpResult, { ok: true }>, depth: number) => {
    if (!isHtml(r.contentType)) {
      const kind = contentKind(r.contentType);
      if (kind) {
        const s = scoreLink(r.url, "", startYear);
        if (s.score >= CANDIDATE_MIN_SCORE) candidates.add({ url: r.url, text: "", kind, ...s, foundOn: r.url });
      }
      return;
    }
    const html = r.body.toString("utf8");
    const title = extractTitle(html);
    const self = scoreLink(r.url, title, startYear);
    if (self.score >= CANDIDATE_MIN_SCORE && visibleTextLength(html) >= LONG_HTML_CHARS) {
      candidates.add({ url: r.url, text: title, kind: "html", ...self, reasons: [...self.reasons, "long page"], foundOn: r.url });
    }
    for (const link of extractLinks(html, r.url)) consider(link, r.url, depth + 1);
  };

  readPage(home, 0);

  // Sitemaps: robots.txt "Sitemap:" lines first, then /sitemap.xml.
  const robots = await client.robotsFor(homeUrl.origin);
  const sitemapQueue = [...(robots === "unreachable" ? [] : robots.sitemaps), `${homeUrl.origin}/sitemap.xml`];
  let sitemapFiles = 0;
  let sitemapUrls = 0;
  const seenSitemaps = new Set<string>();
  while (sitemapQueue.length > 0 && sitemapFiles < MAX_SITEMAPS) {
    const sm = sitemapQueue.shift()!;
    if (seenSitemaps.has(sm)) continue;
    seenSitemaps.add(sm);
    const r = await client.get(sm);
    sitemapFiles += 1;
    if (!r.ok) continue;
    const { urls, isIndex } = parseSitemap(r.body.toString("utf8"));
    if (isIndex) {
      sitemapQueue.push(...urls.filter((u) => /page|post|file|doc|attach|media|default|sitemap\.xml$/i.test(u) || urls.length <= 3));
      continue;
    }
    sitemapUrls += urls.length;
    for (const u of urls) consider({ url: u, text: "" }, sm, 1);
  }

  let pagesVisited = 0;
  while (queue.length > 0 && pagesVisited < MAX_PAGES) {
    queue.sort((a, b) => b.priority - a.priority || a.depth - b.depth);
    const next = queue.shift()!;
    if (visited.has(pageKey(next.url))) continue;
    visited.add(pageKey(next.url));
    const r = await client.get(next.url);
    pagesVisited += 1;
    if (!r.ok) continue;
    visited.add(pageKey(r.url));
    readPage(r, next.depth);
  }

  return {
    ...base,
    finalUrl: home.url,
    status: "ok",
    detail: null,
    pagesVisited,
    sitemapUrls,
    candidates: candidates.list(),
  };
}
