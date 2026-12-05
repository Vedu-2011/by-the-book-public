import { decodeEntities, extractLinks, stripTags, withoutNoise } from "../find/html";

const TERMS = /\b(SOPPA|student online personal protection|student data privacy|student data protection|operator agreements?|data privacy|student information privacy|technology vendors?)\b/i;
const AGREEMENT_CONTEXT = /\b(operator|vendor|provider|subcontractor|agreement|contract|software|application|product)\b/i;
const PRIORITY = /\b(SOPPA|student online personal protection|student data privacy|student data protection|operator agreements?|data privacy|privacy|technology|vendors?|ed.?tech)\b/i;

export type Page = { url: string; html: string; kind?: "html" | "pdf" };
export type SearchResult = { found: boolean; pageUrl: string | null; vendors: string[]; examinedUrls: string[] };

/** Search only supplied pages from the district site; callers are responsible for robots and domain checks. */
export function inspectPages(pages: Page[]): SearchResult {
  const examinedUrls = [...new Set(pages.map((page) => page.url))];
  for (const page of pages) {
    if (!TERMS.test(page.html) || !AGREEMENT_CONTEXT.test(page.html)) continue;
    const text = page.kind === "pdf" ? page.html : decodeEntities(withoutNoise(page.html).replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/section|\/article)\b[^>]*>/gi, "\n").replace(/<[^>]*>/g, " "));
    const vendors = extractVendorLines(text);
    return { found: true, pageUrl: page.url, vendors, examinedUrls };
  }
  return { found: false, pageUrl: null, vendors: [], examinedUrls };
}

export function prioritizedLinks(html: string, pageUrl: string, allowedHost: (host: string) => boolean): string[] {
  return extractLinks(html, pageUrl)
    .filter(({ url }) => {
      try { return allowedHost(new URL(url).hostname) && !/\.(?:jpg|png|gif|zip|mp4|css|js)(?:$|\?)/i.test(url); }
      catch { return false; }
    })
    .sort((a, b) => Number(PRIORITY.test(b.text + " " + b.url)) - Number(PRIORITY.test(a.text + " " + a.url)))
    .map(({ url }) => url);
}

/** Conservative name extraction: lines explicitly labeled as vendors/products, no contact-like strings. */
export function extractVendorLines(text: string): string[] {
  const out = new Set<string>();
  for (const raw of text.split(/[\n\r]+/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line || line.length > 180 || /@|\b\+?\d[\d ().-]{7,}\b/.test(line)) continue;
    const match = line.match(/^(?:vendor|operator|provider|product|application|software|ed.?tech(?:\s+(?:tool|product))?)\s*[:\-–]\s*(.+)$/i);
    if (match) {
      for (const name of match[1].split(/[,;|]/).map((s) => s.trim()).filter((s) => s.length > 1 && s.length < 80)) out.add(name);
    }
  }
  return [...out].sort((a, b) => a.localeCompare(b));
}

/** Plain-code parser for district linked-list tables. Returns only the product/resource column. */
export function extractListVendors(html: string): string[] {
  const names = new Set<string>();
  const clean = /<[a-z][^>]*>/i.test(html) ? withoutNoise(html) : html;
  const tables = [...clean.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table\s*>/gi)];
  for (const tableMatch of tables) {
    const rows = tableMatch[1].match(/<tr\b[^>]*>[\s\S]*?<\/tr\s*>/gi) ?? [];
    const headerIndex = rows.findIndex((row) => /<th\b/i.test(row));
    if (headerIndex < 0) continue;
    const headers = [...rows[headerIndex].matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map((m) => stripTags(m[1]).toLowerCase());
    const nameIndex = headers.findIndex((header) => /\b(resource|product|software|vendor|application|app\/?website)\s+name\b/.test(header));
    if (nameIndex < 0) continue;
    for (const row of rows.slice(headerIndex + 1)) {
      const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripTags(m[1]));
      const raw = cells[nameIndex];
      if (!raw) continue;
      const name = raw.replace(/\s+Purpose\s*:.*/i, "").replace(/\s*Privacy Policy\s*$/i, "").replace(/^Image:\s*/i, "").replace(/[’']s Logo\b/i, "").replace(/\s+/g, " ").trim();
      if (!name || name.length > 100 || /@|\b\+?\d[\d ().-]{7,}\b/.test(name) || /^(resource name|company name|approved|not approved|renewal pending|declined|did not pursue)$/i.test(name)) continue;
      names.add(name);
    }
  }
  const text = decodeEntities(/<[a-z][^>]*>/i.test(clean) ? stripTags(clean.replace(/<\/(?:p|li|tr|h[1-6]|section|article)\s*>/gi, "\n")) : clean);
  for (const name of extractVendorLines(text)) names.add(name);
  for (const list of clean.matchAll(/<ul\b[^>]*>([\s\S]*?)<\/ul\s*>/gi)) {
    const prior = clean.slice(Math.max(0, list.index! - 800), list.index!).match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]\s*>/gi)?.at(-1) ?? "";
    if (!/approved.{0,40}(?:software|app|application|website)|(?:vendor|product|application|software)\s+list/i.test(stripTags(prior))) continue;
    for (const li of list[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi)) {
      const name = stripTags(li[1]).replace(/\s+/g, " ").trim();
      if (name.length > 1 && name.length <= 100 && !/@|\b\+?\d[\d ().-]{7,}\b/.test(name)) names.add(name);
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}
