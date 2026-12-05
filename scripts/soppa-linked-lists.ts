import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { dataDir } from "../pipeline/lib/paths";
import { PoliteClient } from "../pipeline/lib/http";
import { extractLinks } from "../pipeline/find/html";
import { extractListVendors } from "../pipeline/soppa/search";
import { createSanitizedFetcher, resolvesPublicHost, stripContactDetails } from "../pipeline/soppa/safe-fetch";

type Row = { id: number; district: string; website: string; result: string; pageUrl: string | null; listUrl?: string; vendors: string[]; placesLooked: string[]; [key: string]: unknown };
const data = path.join(dataDir(), "soppa");
const cache = path.join(data, "http-cache-linked-lists-redacted-v3");
const rawPath = path.join(data, "results-redacted-v3.jsonl");
const outputPath = path.join(data, "results-redacted-v3-linked.jsonl");
const raw = fs.readFileSync(rawPath, "utf8").trim().split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as Row);
const priorListingsPath = path.join(data, "linked-list-results-redacted-v2.json");
type PriorListing = { id: number; district: string; sourceUrl: string; listUrl: string; vendors: string[] };
const priorListings: PriorListing[] = fs.existsSync(priorListingsPath)
  ? JSON.parse(fs.readFileSync(priorListingsPath, "utf8")) as PriorListing[]
  : [];
const sample = JSON.parse(fs.readFileSync("bench/soppa/sample.json", "utf8")) as { sample: Row[] };
const manual = JSON.parse(fs.readFileSync("bench/soppa/manual-review.json", "utf8")) as { sampleHash?: string; decisions: { id: number; result: string; pageUrl?: string; listUrl?: string }[] };
const sampleHash = crypto.createHash("sha256").update(JSON.stringify(sample.sample)).digest("hex");
if (manual.sampleHash !== sampleHash) throw new Error("manual SOPPA decisions do not match the current seeded sample");
const sampleById = new Map(sample.sample.map((district) => [district.id, district]));
for (const row of raw) {
  const current = sampleById.get(row.id);
  if (!current || current.district !== row.district || current.website !== row.website) throw new Error(`SOPPA scan result no longer matches sample identity for district id ${row.id}`);
}
const bodyCache = path.join(data, "http-cache-redacted-v3");
const sha = (url: string) => crypto.createHash("sha256").update(url).digest("hex");
const safeFetcher = createSanitizedFetcher();
const allowLinkedHost = (expectedHost: string) => async (host: string) => host.toLowerCase().replace(/\.$/, "") === expectedHost.toLowerCase().replace(/\.$/, "") && resolvesPublicHost(host);

function findDirectListLinks(row: Row): { sourceUrl: string; url: string }[] {
  const found: { sourceUrl: string; url: string }[] = [];
  for (const sourceUrl of row.placesLooked ?? []) {
    if (!/^https?:/i.test(sourceUrl) || /robots\.txt|sitemap/i.test(sourceUrl)) continue;
    const hash = sha(sourceUrl);
    const file = path.join(bodyCache, hash.slice(0, 2), `${hash}.bin`);
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, "utf8");
    for (const link of extractLinks(html, sourceUrl)) {
      if (!/SOPPA resource list|agreement(?: list| link)?|approved software list|privacy agreement list/i.test(link.text)) continue;
      try {
        const u = new URL(link.url);
        found.push({ sourceUrl, url: u.toString() });
      } catch { /* skip malformed link */ }
    }
  }
  return [...new Map(found.map((entry) => [entry.url, entry])).values()];
}

async function loadDirectory(url: string): Promise<{ vendors: string[]; consulted: string[] }> {
  const consulted = new Set<string>();
  const allowHost = allowLinkedHost(new URL(url).hostname);
  const trackedFetcher = async (requested: string, init: RequestInit) => {
    consulted.add(requested);
    return safeFetcher(requested, init);
  };
  const initial = new PoliteClient({ cacheDir: cache, minIntervalMs: 1000, timeoutMs: 15_000, maxBytes: 12 * 1024 * 1024, fetcher: trackedFetcher, allowHost });
  const origin = new URL(url).origin;
  consulted.add(`${origin}/robots.txt`);
  const rules = await initial.robotsFor(origin);
  if (rules === "unreachable") return { vendors: [], consulted: [...consulted] };
  const minIntervalMs = Math.max(1000, (rules.crawlDelay ?? 0) * 1000);
  safeFetcher.setHostDelay(new URL(url).hostname, minIntervalMs);
  const client = new PoliteClient({ cacheDir: cache, minIntervalMs, timeoutMs: 15_000, maxBytes: 12 * 1024 * 1024, fetcher: trackedFetcher, allowHost });
  const page = await client.get(url);
  consulted.add(page.url);
  if (!page.ok) return { vendors: [], consulted: [...consulted] };
  const html = page.body.toString("utf8");
  return { vendors: extractListVendors(html), consulted: [...consulted] };
}

async function main() {
  const listings: { id: number; district: string; sourceUrl: string; listUrl: string; vendors: string[] }[] = [];
  for (const row of raw) {
    const manualLink = manual.decisions.find((item) => item.id === row.id && item.result === "found" && item.pageUrl && item.listUrl);
    const manualEntry = manualLink ? [{ sourceUrl: manualLink.pageUrl!, url: manualLink.listUrl! }] : [];
    const discovered = [
      ...(row.listUrl ? [{ sourceUrl: row.pageUrl ?? row.website, url: row.listUrl }] : []),
      ...findDirectListLinks(row),
    ];
    const links: { sourceUrl: string; url: string }[] = manualEntry.length
      ? manualEntry
      : [...new Map<string, { sourceUrl: string; url: string }>(discovered.map((item) => [item.url, item])).values()];
    for (const link of links) {
      const placesLooked = Array.isArray(row.placesLooked) ? row.placesLooked.filter((url): url is string => typeof url === "string") : [];
      row.placesLooked = [...new Set([...placesLooked, link.url])];
      const prior = priorListings.find((item) => item.id === row.id && item.listUrl === link.url);
      if (prior) {
        const vendors: string[] = prior.vendors.map((name: string) => stripContactDetails(name)).filter((name: string) => !/@|\b\d{3}[ .-]?\d{3}[ .-]?\d{4}\b/i.test(name));
        if (vendors.length) {
          listings.push({ id: row.id, district: row.district, sourceUrl: link.sourceUrl, listUrl: link.url, vendors });
          break;
        }
      }
      const loaded = await loadDirectory(link.url);
      row.placesLooked = [...new Set([...placesLooked, link.url, ...loaded.consulted])];
      if (loaded.vendors.length) {
        listings.push({ id: row.id, district: row.district, sourceUrl: link.sourceUrl, listUrl: link.url, vendors: loaded.vendors });
        break;
      }
    }
  }
  fs.writeFileSync(path.join(data, "linked-list-results-redacted-v3.json"), `${JSON.stringify(listings, null, 2)}\n`);
  const nextRows = raw.map((row) => {
    const manualLink = manual.decisions.find((item) => item.id === row.id && item.result === "found" && item.pageUrl && item.listUrl);
    const linked = listings.find((item) => item.id === row.id);
    if (manualLink && !linked) return { ...row, automatedResult: row.result, pageUrl: manualLink.pageUrl, listUrl: manualLink.listUrl, vendors: [], linkedListVerified: false };
    if (!linked) return { ...row, automatedResult: row.result };
    return { ...row, automatedResult: row.result, result: "found", pageUrl: linked.sourceUrl, listUrl: linked.listUrl, vendors: linked.vendors, placesLooked: [...new Set([...row.placesLooked, linked.listUrl])], linkedListVerified: true };
  });
  fs.writeFileSync(outputPath, `${nextRows.map((row) => JSON.stringify(row)).join("\n")}\n`);
  console.log(`verified ${listings.length} direct linked lists`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
