import { lookup } from "node:dns/promises";
import { lookup as dnsLookup } from "node:dns";
import { isIP } from "node:net";
import { Agent } from "undici";
import { extractPdf } from "../text/extract";
import { isPrivateAddress, type Fetcher } from "../lib/http";

const normalizeHost = (host: string) => host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");

export function sameHost(a: string, b: string): boolean {
  return normalizeHost(a) === normalizeHost(b);
}

export async function resolvesPublicHost(host: string): Promise<boolean> {
  const name = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (name === "localhost" || name.endsWith(".localhost") || name.endsWith(".local") || name.endsWith(".internal")) return false;
  if (isIP(name)) return !isPrivateAddress(name);
  try {
    const addresses = await lookup(name, { all: true });
    return addresses.length > 0 && addresses.every((address) => !isPrivateAddress(address.address));
  } catch {
    return false;
  }
}

export function stripContactDetails(text: string): string {
  return text
    .replace(/&#(?:0*64|x0*40);|&commat;/gi, "@")
    .replace(/&#(?:0*46|x0*2e);|&period;/gi, ".")
    .replace(/<(tr|li)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, (row) => /(?:mailto:|tel:)/i.test(row) ? "[contact row redacted]" : row)
    .replace(/<a\b[^>]*href\s*=\s*(['"])\s*(?:mailto:|tel:)[\s\S]*?<\/a\s*>/gi, "[contact redacted]")
    .replace(/\bmailto:[^\s"'<>]+/gi, "mailto:[redacted]")
    .replace(/\btel:[^\s"'<>]+/gi, "tel:[redacted]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redacted]")
    .replace(/(?:\+?1[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}(?:\s*(?:x|ext\.?)\s*\d+)?/gi, "[phone redacted]")
    .replace(/\b(?:mailing\s+)?address\s*:\s*[^<\n]+/gi, "Address: [redacted]")
    .replace(/\b\d{1,6}\s+(?:[A-Z0-9.'’-]+\s+){1,5}(?:Street|St\.?|Avenue|Ave\.?|Boulevard|Blvd\.?|Road|Rd\.?|Drive|Dr\.?|Lane|Ln\.?|Parkway|Pkwy\.?)\b[^<\n]*/gi, "[street address redacted]");
}

const dispatcher = new Agent({ connect: { lookup: (hostname, options, callback) => {
  dnsLookup(hostname, { all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    const publicAddress = addresses.find((address) => !isPrivateAddress(address.address));
    if (!publicAddress) return callback(new Error("host did not resolve to a public address"), "", 0);
    const wantsAll = typeof options === "object" && "all" in options && options.all === true;
    if (wantsAll) callback(null, [{ address: publicAddress.address, family: publicAddress.family }]);
    else callback(null, publicAddress.address, publicAddress.family);
  });
} } });

async function readBounded(response: Response, limit: number): Promise<Buffer | null> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > limit) { await response.body?.cancel(); return null; }
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks);
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); return null; }
    chunks.push(Buffer.from(value));
  }
}

export function scrubRobotsComments(text: string): string {
  return text.split(/\r?\n/).map((line) => {
    const index = line.indexOf("#");
    return index < 0 ? line : `${line.slice(0, index + 1)}${stripContactDetails(line.slice(index + 1))}`;
  }).join("\n");
}

const SAFE_TOPIC = /soppa|student|privacy|data|vendor|operator|agreement|contract|technology|software|application|product|resource|approved|ed.?tech/i;
const SAFE_NAME_HEADER = /\b(resource|product|software|vendor|operator|provider|application|app\/?website)\s+name\b/i;

/** Keep only crawl links, topic headings, product-name columns, and labeled product lines in disk cache. */
export function sanitizePageForCache(input: string): string {
  const source = stripContactDetails(input);
  const safe: string[] = [];
  const sitemapLocs = [...source.matchAll(/<loc\b[^>]*>([\s\S]*?)<\/loc\s*>/gi)].map((match) => match[1].trim()).filter((url) => /^https?:\/\//i.test(url) && !/@|\b\d{3}[ .-]?\d{3}[ .-]?\d{4}\b/i.test(url));
  if (sitemapLocs.length) {
    const indexTag = /<sitemapindex\b/i.test(source);
    const wrapper = indexTag ? "sitemapindex" : "urlset";
    const item = indexTag ? "sitemap" : "url";
    return `<${wrapper}>${sitemapLocs.map((url) => `<${item}><loc>${url.replace(/[<>]/g, "")}</loc></${item}>`).join("")}</${wrapper}>`;
  }
  for (const match of source.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const href = match[1].match(/\bhref\s*=\s*(['"])(.*?)\1/i)?.[2];
    const label = match[2].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const topic = `${href} ${label}`;
    if (!href || /^(?:mailto:|tel:|javascript:)/i.test(href) || !SAFE_TOPIC.test(topic) || /@|\b\d{3}[ .-]?\d{3}[ .-]?\d{4}\b/i.test(href)) continue;
    const safeLabel = /approved.{0,40}(?:software|apps?|applications?|websites?)/i.test(topic) ? "Approved software list"
      : /(?:privacy|student data).{0,40}(?:agreement|list|directory)/i.test(topic) ? "Privacy agreement list"
      : /soppa.{0,40}(?:list|agreement|resource|directory|database)/i.test(topic) ? "SOPPA resource list"
      : /agreement/i.test(topic) ? "Agreement link" : "Resource link";
    safe.push(`<a href="${href.replace(/["<>]/g, "")}">${safeLabel}</a>`);
  }
  for (const match of source.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
    const heading = match[2].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    const terms = heading.match(/SOPPA|student online personal protection|student data privacy|student data protection|data privacy|operator agreements?|privacy|technology|software|vendor|agreement/gi);
    if (terms?.length) safe.push(`<${match[1]}>${terms.join(" ")}</${match[1]}>`);
  }
  for (const match of source.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table\s*>/gi)) {
    const table = match[1];
    const rows: string[] = table.match(/<tr\b[^>]*>[\s\S]*?<\/tr\s*>/gi) ?? [];
    const header = rows.find((row) => /<th\b/i.test(row));
    if (!header) continue;
    const headers: string[] = [...header.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map((cell) => cell[1].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
    const index = headers.findIndex((name) => SAFE_NAME_HEADER.test(name));
    if (index < 0) continue;
    const cellsFor = (row: string): string[] => [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi)].map((cell) => cell[1].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
    const names = rows.slice(rows.indexOf(header) + 1).map(cellsFor).map((cells) => cells[index]).filter((name): name is string => Boolean(name) && name.length <= 100 && !/@|\b\d{3}[ .-]?\d{3}[ .-]?\d{4}\b/i.test(name));
    if (names.length) safe.push(`<table><tr><th>Product Name</th></tr>${names.map((name) => `<tr><td>${name.replace(/[<>]/g, "")}</td></tr>`).join("")}</table>`);
  }
  for (const list of source.matchAll(/<ul\b[^>]*>([\s\S]*?)<\/ul\s*>/gi)) {
    const before = source.slice(Math.max(0, list.index! - 1000), list.index!);
    const heading = before.match(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]\s*>/gi)?.at(-1) ?? "";
    if (!/approved.{0,40}(?:software|app|application|website)|(?:vendor|product|application|software)\s+list/i.test(heading.replace(/<[^>]*>/g, " "))) continue;
    const items = [...list[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi)].map((item) => item[1].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim())
      .filter((name) => name.length > 1 && name.length <= 100 && !/@|\b\d{3}[ .-]?\d{3}[ .-]?\d{4}\b/i.test(name) && !/^(?:contact|staff|principal|superintendent|director)\b/i.test(name));
    if (items.length) safe.push(`<h2>Approved Software Application List</h2><ul>${items.map((name) => `<li>${name.replace(/[<>]/g, "")}</li>`).join("")}</ul>`);
  }
  for (const match of source.matchAll(/<(li|p)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
    const line = match[2].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    if (/^(?:vendor|operator|provider|product|application|software|ed.?tech(?:\s+(?:tool|product))?)\s*[:\-–]/i.test(line) && !/@|\b\d{3}[ .-]?\d{3}[ .-]?\d{4}\b/i.test(line)) safe.push(`<${match[1]}>${line.replace(/[<>]/g, "")}</${match[1]}>`);
  }
  // PDF text and text/plain responses are reduced to explicitly labeled product lines.
  if (!/<(?:html|body|table|a)\b/i.test(source)) {
    const lines = source.split(/\r?\n/).map((value) => value.trim());
    let inList = false;
    for (const line of lines) {
      if (/^(?:vendor|operator|provider|product|application|software|ed.?tech(?:\s+(?:tool|product))?)\s*[:\-–]/i.test(line) && !/@|\b\d{3}[ .-]?\d{3}[ .-]?\d{4}\b/i.test(line)) safe.push(line);
      if (/approved.{0,40}(?:software|app|application|website)|(?:vendor|product|application|software)\s+list/i.test(line)) { inList = true; continue; }
      if (inList && !line) inList = false;
      else if (inList && line.length > 1 && line.length <= 100 && !/@|\b\d{3}[ .-]?\d{3}[ .-]?\d{4}\b/i.test(line) && !/^(?:contact|staff|principal|superintendent|director)\b/i.test(line)) safe.push(line);
    }
  }
  return safe.join("\n");
}

/** Fetches public pages with shared per-host pacing and caches only bounded, contact-scrubbed text. */
export function createSanitizedFetcher(minIntervalMs = 1000): Fetcher & { setHostDelay(host: string, ms: number): void } {
  const lastStarted = new Map<string, number>();
  const lanes = new Map<string, Promise<void>>();
  const delays = new Map<string, number>();
  const fetcher: Fetcher = async (url, init) => {
    const host = normalizeHost(new URL(url).hostname);
    const gap = Math.max(minIntervalMs, delays.get(host) ?? 0);
    const previous = lanes.get(host) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => { release = resolve; });
    lanes.set(host, previous.then(() => current));
    await previous;
    const wait = (lastStarted.get(host) ?? 0) + gap - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastStarted.set(host, Date.now());
    release();
    const response = await fetch(url, { ...init, dispatcher } as RequestInit & { dispatcher: Agent });
    const contentType = response.headers.get("content-type") ?? "";
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    const body = await readBounded(response, 12 * 1024 * 1024);
    if (body === null) return new Response(null, { status: 413, statusText: "Response too large", headers });
    if (/application\/pdf/i.test(contentType)) {
      const extracted = await extractPdf(body);
      const text = sanitizePageForCache(extracted.textStatus === "ok" ? extracted.pages.map((page) => page.text).join("\n") : "");
      headers.set("content-type", "application/x-soppa-pdf-text");
      return new Response(text, { status: response.status, statusText: response.statusText, headers });
    }
    const rawText = body.toString("utf8");
    const isRobotsText = /(?:^|\n)\s*(?:user-agent|disallow|allow|crawl-delay|sitemap)\s*:/i.test(rawText);
    if (/robots\.txt(?:$|\?)/i.test(new URL(url).pathname) || isRobotsText) {
      const text = scrubRobotsComments(rawText);
      return new Response(text, { status: response.status, statusText: response.statusText, headers });
    }
    if (/text|html|xml|json/i.test(contentType) || !contentType) {
      const text = sanitizePageForCache(rawText);
      return new Response(text, { status: response.status, statusText: response.statusText, headers });
    }
    return new Response(null, { status: response.status, statusText: response.statusText, headers });
  };
  return Object.assign(fetcher, {
    setHostDelay(host: string, ms: number) { delays.set(normalizeHost(host), Math.max(minIntervalMs, ms)); },
  });
}
