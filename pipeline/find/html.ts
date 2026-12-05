// Small, dependency-free HTML helpers for the finder: links, title, visible text, sitemap URLs.
// Good enough for link discovery; the text stage has its own main-text extractor.

export type Link = { url: string; text: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    const c = code.toLowerCase();
    try {
      if (c.startsWith("#x")) return String.fromCodePoint(parseInt(c.slice(2), 16));
      if (c.startsWith("#")) return String.fromCodePoint(parseInt(c.slice(1), 10));
    } catch {
      return m;
    }
    return ENTITIES[c] ?? m;
  });
}

function squash(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function stripTags(html: string): string {
  return squash(decodeEntities(html.replace(/<[^>]*>/g, " ")));
}

export function withoutNoise(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ");
}

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? decodeEntities(m[2] ?? m[3] ?? m[4] ?? "") : null;
}

/** All <a href> links with their visible text (or title / aria-label), resolved against the page URL. */
export function extractLinks(html: string, pageUrl: string): Link[] {
  const out: Link[] = [];
  const seen = new Set<string>();
  const clean = withoutNoise(html);
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  for (let m = re.exec(clean); m; m = re.exec(clean)) {
    const tag = `<a ${m[1]}>`;
    const href = attr(tag, "href");
    if (!href || /^(javascript:|mailto:|tel:|#)/i.test(href.trim())) continue;
    let url: URL;
    try {
      url = new URL(href.trim(), pageUrl);
    } catch {
      continue;
    }
    url.hash = "";
    const text = stripTags(m[2]) || attr(tag, "title") || attr(tag, "aria-label") || "";
    const key = `${url.toString()} ${text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ url: url.toString(), text: squash(text).slice(0, 200) });
  }
  return out;
}

export function extractTitle(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? stripTags(m[1]).slice(0, 200) : "";
}

/** Visible text length of the page (rough), used to spot long handbook-style HTML pages. */
export function visibleTextLength(html: string): number {
  return stripTags(withoutNoise(html)).length;
}

/** <loc> entries of a sitemap or sitemap index. */
export function parseSitemap(xml: string): { urls: string[]; isIndex: boolean } {
  const isIndex = /<sitemapindex\b/i.test(xml);
  const urls = [...xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((m) =>
    decodeEntities(m[1].replace(/^<!\[CDATA\[|\]\]>$/g, "").trim()),
  );
  return { urls, isIndex };
}
