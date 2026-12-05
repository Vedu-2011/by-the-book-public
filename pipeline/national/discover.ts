// Bounded fallback discovery for district sites that the shared California finder could not classify.
import type { HttpResult } from "../lib/http";
import { extractLinks, extractTitle, visibleTextLength } from "../find/html";
import { CANDIDATE_MIN_SCORE, canonicalUrl, kindOf, scoreLink } from "../find/score";
import type { Candidate } from "../find/crawl";

type Getter = { get(url: string): Promise<HttpResult> };
const COMMON_PATHS = [
  "/handbook",
  "/student-handbook",
  "/parents/handbook",
  "/families/handbook",
  "/?s=handbook",
  "/search?q=handbook",
];
const ELEMENTARY = /elementary|primary school|grade school|school\s*#?\s*\d/i;
const SEARCH_ROUTE = /(?:[?&](?:s|q)=handbook|\/search\/)/i;

function isHtml(contentType: string): boolean {
  return contentType.includes("html") || contentType === "";
}

/** Find document links from common handbook routes, built-in site search and elementary-school pages. */
export async function discoverFallbackCandidates(
  client: Getter,
  website: string,
  startYear: number,
): Promise<Candidate[]> {
  const candidates = new Map<string, Candidate>();
  const elementaryPages = new Map<string, string>();
  const unknownDocumentLinks = new Map<string, string>();
  const add = (url: string, text: string, foundOn: string) => {
    const kind = kindOf(url);
    if (!kind) return;
    const scored = scoreLink(url, text, startYear);
    if (scored.score < CANDIDATE_MIN_SCORE) return;
    const canonical = canonicalUrl(url);
    const prior = candidates.get(canonical);
    if (!prior || scored.score > prior.score) {
      candidates.set(canonical, { url: canonical, text, kind, ...scored, foundOn });
    }
  };
  const inspect = (result: Extract<HttpResult, { ok: true }>) => {
    if (!isHtml(result.contentType)) return;
    const html = result.body.toString("utf8");
    const title = extractTitle(html);
    add(result.url, title, result.url);
    if (!SEARCH_ROUTE.test(result.url) && visibleTextLength(html) >= 4_000) {
      const scored = scoreLink(result.url, title, startYear);
      if (scored.score >= CANDIDATE_MIN_SCORE) {
        const prior = candidates.get(result.url);
        if (!prior || scored.score > prior.score) candidates.set(result.url, { url: result.url, text: title, kind: "html", ...scored, foundOn: result.url });
      }
    }
    for (const link of extractLinks(html, result.url)) {
      add(link.url, link.text, result.url);
      if (!kindOf(link.url) && scoreLink(link.url, link.text, startYear).score >= CANDIDATE_MIN_SCORE) {
        unknownDocumentLinks.set(link.url, link.text);
      }
      if (ELEMENTARY.test(`${link.text} ${link.url}`) && !kindOf(link.url)) elementaryPages.set(link.url, link.text);
    }
  };

  let origin: URL;
  try { origin = new URL(website); } catch { return []; }
  const home = await client.get(website);
  if (home.ok) inspect(home);

  // Keep fallback requests bounded. robots.txt and per-host spacing are enforced by the shared client.
  for (const route of COMMON_PATHS) {
    const result = await client.get(new URL(route, origin).toString());
    if (result.ok) inspect(result);
  }
  for (const [url] of [...elementaryPages].slice(0, 3)) {
    const result = await client.get(url);
    if (result.ok) inspect(result);
  }
  for (const [url, linkText] of [...unknownDocumentLinks].slice(0, 3)) {
    const result = await client.get(url);
    if (!result.ok) continue;
    const filePath = new URL(result.url).pathname.toLowerCase();
    const kind = result.contentType.includes("pdf") || result.body.subarray(0, 5).toString("latin1") === "%PDF-" ? "pdf"
      : result.contentType.includes("wordprocessingml") || filePath.endsWith(".docx") ? "docx"
      : result.contentType.includes("html") || result.contentType === "" ? "html" : null;
    if (kind && kind !== "html") {
      const scored = scoreLink(result.url, linkText, startYear);
      if (scored.score >= CANDIDATE_MIN_SCORE) {
        const canonical = canonicalUrl(result.url);
        candidates.set(canonical, { url: canonical, text: linkText, kind, ...scored, foundOn: url });
      }
    } else if (kind === "html") inspect(result);
  }
  return [...candidates.values()].sort((a, b) => b.score - a.score || a.url.localeCompare(b.url));
}
