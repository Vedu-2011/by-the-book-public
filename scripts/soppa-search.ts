import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../pipeline/lib/paths";
import { PoliteClient } from "../pipeline/lib/http";
import { sameHost, resolvesPublicHost, createSanitizedFetcher } from "../pipeline/soppa/safe-fetch";
import { parseSitemap, stripTags, withoutNoise } from "../pipeline/find/html";
import { extractListVendors, prioritizedLinks, type Page } from "../pipeline/soppa/search";

type District = { id: number; district: string; county: string; website: string };
const sample = JSON.parse(fs.readFileSync("bench/soppa/sample.json", "utf8")) as { seed: number; sample: District[] };
const cacheDir = path.join(dataDir(), "soppa", "http-cache-redacted-v3");
const outDir = path.join(dataDir(), "soppa");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "results-redacted-v3.jsonl");
const prior = fs.existsSync(outPath) ? fs.readFileSync(outPath, "utf8").trim().split(/\r?\n/).filter(Boolean).map((x) => JSON.parse(x) as Record<string, unknown>) : [];
const currentById = new Map(sample.sample.map((row) => [row.id, row]));
for (const row of prior) {
  const current = currentById.get(row.id as number);
  if (!current || current.district !== row.district || current.website !== row.website) {
    throw new Error(`saved SOPPA result no longer matches sample identity for district id ${String(row.id)}; start a new versioned output`);
  }
}
const done = new Set(prior.map((r) => r.id as number));
const safeFetcher = createSanitizedFetcher();
const KEY = /\b(SOPPA|student online personal protection|student data privacy|privacy (?:policy|plan|practices)|data privacy|student data (?:protection|privacy))\b/i;
const AGREEMENT = /\b(operator|vendor|provider|third.party|subcontractor|agreement|contract|software|application|product)\b/i;
const MAX_PAGES = 8;
const MAX_SITEMAP_CHILDREN = 2;

const safeSiteHost = async (host: string, siteHost: string) => {
  const normalized = host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  return sameHost(normalized, siteHost) && resolvesPublicHost(host);
};

function pageText(html: string): string {
  const content = /<[a-z][^>]*>/i.test(html) ? withoutNoise(html) : html;
  return stripTags(content.replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/section|\/article)\b[^>]*>/gi, "\n"));
}

async function checkOne(d: District): Promise<Record<string, unknown>> {
  let start: URL;
  try { start = new URL(d.website); } catch { return { ...d, result: "couldn't read", reason: "invalid website", placesLooked: [] }; }
  const siteHost = start.hostname;
  const placesLooked = new Set<string>([`${start.origin}/robots.txt`]);
  const trackedFetcher = async (url: string, init: RequestInit) => {
    placesLooked.add(url);
    return safeFetcher(url, init);
  };
  const client = new PoliteClient({ cacheDir, minIntervalMs: 1000, timeoutMs: 12_000, maxBytes: 12 * 1024 * 1024, fetcher: trackedFetcher, allowHost: (host) => safeSiteHost(host, siteHost) });
  const initialRules = await client.robotsFor(start.origin);
  if (initialRules === "unreachable") return { ...d, result: "couldn't read", reason: "robots.txt unreachable", placesLooked: [...placesLooked] };
  safeFetcher.setHostDelay(start.hostname, (initialRules.crawlDelay ?? 0) * 1000);
  const visited = new Set<string>();
  const pages: Page[] = [];
  const queue: string[] = [start.toString()];
  const considered = new Set<string>();
  const sitemapQueue = [`${start.origin}/sitemap.xml`, `${start.origin}/sitemap_index.xml`];
  for (const mapUrl of sitemapQueue) {
    if (visited.size >= MAX_PAGES) break;
    placesLooked.add(mapUrl);
    const r = await client.get(mapUrl);
    placesLooked.add(r.url);
    visited.add(mapUrl);
    if (r.ok && (r.contentType.includes("xml") || r.body.toString("utf8").includes("<urlset"))) {
      const parsed = parseSitemap(r.body.toString("utf8"));
      for (const url of parsed.urls) {
        try { const u = new URL(url); if (sameHost(u.hostname, siteHost) && /soppa|privacy|student|data|vendor|operator|agreement|technology|edtech/i.test(u.href)) queue.push(u.href); } catch { /* ignore malformed sitemap URL */ }
      }
      if (parsed.isIndex) {
        for (const child of parsed.urls.slice(0, MAX_SITEMAP_CHILDREN)) {
          let childUrl: URL;
          try { childUrl = new URL(child); } catch { continue; }
          if (!sameHost(childUrl.hostname, siteHost)) continue;
          placesLooked.add(childUrl.toString());
          const sr = await client.get(childUrl.toString()); visited.add(childUrl.toString());
          placesLooked.add(sr.url);
          if (sr.ok) for (const url of parseSitemap(sr.body.toString("utf8")).urls) {
            try { const u = new URL(url); if (sameHost(u.hostname, siteHost) && /soppa|privacy|student|data|vendor|operator|agreement|technology|edtech/i.test(u.href)) queue.push(u.href); } catch { /* ignore */ }
          }
        }
      }
    }
  }
  let pageAttempts = 0;
  while (queue.length && pageAttempts < MAX_PAGES) {
    const url = queue.shift()!;
    if (considered.has(url) || visited.has(url)) continue;
    considered.add(url);
    let u: URL;
    try { u = new URL(url); } catch { continue; }
    if (!sameHost(u.hostname, siteHost) || !/^https?:$/.test(u.protocol)) continue;
    pageAttempts += 1;
    placesLooked.add(u.toString());
    const r = await client.get(url);
    placesLooked.add(r.url);
    visited.add(url);
    if (!r.ok) continue;
    if (r.contentType.includes("application/x-soppa-pdf-text")) {
      pages.push({ url: r.url, html: r.body.toString("utf8"), kind: "pdf" });
      continue;
    }
    if (!r.contentType.includes("html") && !r.body.toString("utf8").toLowerCase().includes("<html")) continue;
    const html = r.body.toString("utf8");
    pages.push({ url: r.url, html });
    if (pages.length < MAX_PAGES) {
      for (const link of prioritizedLinks(html, r.url, (host) => sameHost(host, siteHost))) {
        if (!considered.has(link) && !visited.has(link)) queue.push(link);
      }
      queue.sort((a, b) => Number(/soppa|privacy|student|data|vendor|operator|agreement|technology|edtech/i.test(b)) - Number(/soppa|privacy|student|data|vendor|operator|agreement|technology|edtech/i.test(a)));
    }
  }
  // A list counts only when a product table appears on a page discussing covered privacy/operator topics.
  const directList = pages.find((page) => extractListVendors(page.html).length > 0 && KEY.test(pageText(page.html)) && AGREEMENT.test(pageText(page.html)));
  const hit = directList ?? null;
  const body = hit ? pageText(hit.html) : "";
  const vendors = hit ? [...new Set(body.split(/[\n\r]+/).map((s) => s.trim()).filter((s) => s.length > 1 && s.length < 100 && !/@|\b\+?\d[\d ().-]{7,}\b/.test(s) && /\b(?:vendor|operator|provider|product|application|software)\s*[:\-–]/i.test(s)).map((s) => s.replace(/^(?:vendor|operator|provider|product|application|software)\s*[:\-–]\s*/i, "").trim()))] : [];
  return {
    id: d.id, district: d.district, county: d.county, website: d.website,
    result: hit ? "found" : pages.length === 0 ? "couldn't read" : "not found where I looked",
    pageUrl: hit?.url ?? null, vendors: directList ? extractListVendors(directList.html) : vendors, districtListVerified: Boolean(directList),
    placesLooked: [...new Set([...placesLooked, ...visited])], crawledAt: new Date().toISOString(), readablePages: pages.length,
    notes: pages.some((p) => p.kind === "pdf" && !p.html) ? "A linked PDF had no usable text layer." : null,
  };
}

async function main() {
  const pending = sample.sample.filter((d) => !done.has(d.id));
  const workers = Array.from({ length: 8 }, async () => {
    for (;;) {
      const d = pending.shift();
      if (!d) return;
      const row = await checkOne(d);
      fs.appendFileSync(outPath, `${JSON.stringify(row)}\n`);
      console.log(`${d.id}/100 ${row.result ?? "couldn't read"} ${d.website} (${(row.placesLooked as string[] | undefined)?.length ?? 0} URLs)`);
    }
  });
  await Promise.all(workers);
  console.log(`saved results at ${outPath}`);
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
