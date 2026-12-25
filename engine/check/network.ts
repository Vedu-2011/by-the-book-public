import { lookup as dnsLookup } from "node:dns/promises";
import type { RequestOptions } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";

export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
export const MAX_FETCH_MS = 10_000;
export const MAX_REDIRECTS = 3;

type ResolvedAddress = { address: string; family: number };
type NetworkResponse = { status: number; location: string | null; contentType: string | null; bytes: Uint8Array };
type NetworkDeps = {
  resolveHost: (host: string) => Promise<ResolvedAddress[]>;
  request: (url: URL, addresses: ResolvedAddress[], maxBytes: number, timeoutMs: number) => Promise<NetworkResponse>;
  waitForHost: (host: string, timeoutMs: number) => Promise<void>;
};
type FetchOptions = Partial<NetworkDeps> & { maxBytes?: number; timeoutMs?: number; maxRedirects?: number };

const nextHostRequestAt = new Map<string, number>();

function ipv4IsPublic(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) return false;
  if (a === 192 && ((b === 31 && c === 196) || (b === 52 && c === 193) || (b === 175 && c === 48))) return false;
  if (a === 192 && b === 88 && c === 99) return false;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
}

function ipv6Groups(address: string): number[] | null {
  const normalized = address.toLowerCase().split("%")[0];
  if (isIP(normalized) !== 6) return null;
  const halves = normalized.split("::");
  if (halves.length > 2) return null;
  const parse = (part: string) => part ? part.split(":").map((group) => Number.parseInt(group, 16)) : [];
  const left = parse(halves[0]);
  const right = halves.length === 2 ? parse(halves[1]) : [];
  const zeros = 8 - left.length - right.length;
  if (zeros < (halves.length === 2 ? 1 : 0)) return null;
  const groups = [...left, ...Array(zeros).fill(0), ...right];
  return groups.length === 8 && groups.every((group) => Number.isInteger(group) && group >= 0 && group <= 0xffff) ? groups : null;
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return ipv4IsPublic(address);
  if (family !== 6) return false;
  const groups = ipv6Groups(address);
  if (!groups) return false;
  if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
    const v4 = `${groups[6] >> 8}.${groups[6] & 255}.${groups[7] >> 8}.${groups[7] & 255}`;
    return ipv4IsPublic(v4);
  }
  // Only global-unicast 2000::/3 is routable from this checker. Reject transition,
  // documentation, unique-local, link-local, multicast, loopback and unspecified ranges.
  if ((groups[0] & 0xe000) !== 0x2000) return false;
  // 2001:0000–01ff is set aside for protocols (Teredo carries a hidden IPv4 address there); 3fff::/20 is for examples.
  if (groups[0] === 0x2001 && (groups[1] === 0x0db8 || groups[1] < 0x0200)) return false;
  if (groups[0] === 0x3fff && groups[1] < 0x1000) return false;
  if (groups[0] === 0x2002) return false;
  return true;
}

/**
 * Every hop is fetched over https on the normal port. A pasted http link is asked for over https instead, so it still
 * works on any site that has https. Returns null for anything else.
 */
export function httpsOnly(url: URL): URL | null {
  if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password || url.port) return null;
  if (url.protocol === "https:") return url;
  const secure = new URL(url.href);
  secure.protocol = "https:";
  return secure;
}

async function resolvePublicHost(host: string): Promise<ResolvedAddress[]> {
  const address = host.replace(/^\[|\]$/g, "");
  if (isIP(address)) return [{ address, family: isIP(address) }];
  if (!/^[a-z0-9.-]+$/i.test(address) || address === "localhost" || address.endsWith(".localhost") || address.endsWith(".local")) {
    throw new Error("This link can't be checked. Use a public handbook URL.");
  }
  let addresses: ResolvedAddress[];
  try {
    addresses = await dnsLookup(address, { all: true, verbatim: true });
  } catch {
    throw new Error("This handbook address could not be reached.");
  }
  if (!addresses.length || addresses.some(({ address: ip }) => !isPublicAddress(ip))) {
    throw new Error("This link can't be checked. Use a public handbook URL.");
  }
  return addresses;
}

async function waitForHost(host: string, timeoutMs: number): Promise<void> {
  const now = Date.now();
  const allowedAt = Math.max(now, nextHostRequestAt.get(host) ?? now);
  nextHostRequestAt.set(host, allowedAt + 1_000);
  const delay = allowedAt - now;
  if (delay >= timeoutMs) throw new Error("The handbook site took too long to respond.");
  if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
}

function requestPinned(url: URL, addresses: ResolvedAddress[], maxBytes: number, timeoutMs: number): Promise<NetworkResponse> {
  const first = addresses[0];
  const pinnedLookup = ((
    _hostname: string,
    options: { all?: boolean },
    callback: (error: NodeJS.ErrnoException | null, address: string | ResolvedAddress[], family?: number) => void,
  ) => {
    if (options.all) {
      callback(null, [first]);
    } else {
      callback(null, first.address, first.family);
    }
  }) as NonNullable<RequestOptions["lookup"]>;
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error?: Error, response?: NetworkResponse) => {
      if (settled) return;
      settled = true;
      if (error) reject(error); else if (response) resolve(response);
    };
    const outgoing = httpsRequest(url, {
      method: "GET",
      headers: { accept: "application/pdf, text/html, application/xhtml+xml, application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
      lookup: pinnedLookup,
      signal: AbortSignal.timeout(Math.max(1, timeoutMs)),
      maxHeaderSize: 32 * 1024,
    }, (incoming) => {
      const status = incoming.statusCode ?? 0;
      const location = typeof incoming.headers.location === "string" ? incoming.headers.location : null;
      const contentType = typeof incoming.headers["content-type"] === "string" ? incoming.headers["content-type"].split(";", 1)[0].trim().toLowerCase() : null;
      if ([301, 302, 303, 307, 308].includes(status)) {
        // The body of a redirect is never read: drop the connection instead of downloading it.
        incoming.destroy();
        finish(undefined, { status, location, contentType, bytes: new Uint8Array() });
        return;
      }
      const declaredLength = Number(incoming.headers["content-length"]);
      if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
        incoming.destroy();
        finish(new Error("This file is larger than 15 MB."));
        return;
      }
      const chunks: Buffer[] = [];
      let received = 0;
      incoming.on("data", (chunk: Buffer | string) => {
        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        received += bytes.length;
        if (received > maxBytes) {
          const error = new Error("This file is larger than 15 MB.");
          incoming.destroy(error);
          outgoing.destroy(error);
          return;
        }
        chunks.push(bytes);
      });
      incoming.on("end", () => finish(undefined, { status, location, contentType, bytes: new Uint8Array(Buffer.concat(chunks)) }));
      incoming.on("error", (error) => finish(error));
    });
    outgoing.on("error", (error) => finish(error));
    outgoing.end();
  });
}

const defaultDeps: NetworkDeps = { resolveHost: resolvePublicHost, request: requestPinned, waitForHost };

export async function fetchPublicDocument(rawUrl: string, options: FetchOptions = {}): Promise<{ bytes: Uint8Array; contentType: string | null; finalUrl: string }> {
  const deps = { ...defaultDeps, ...options };
  const maxBytes = options.maxBytes ?? MAX_DOCUMENT_BYTES;
  const timeoutMs = options.timeoutMs ?? MAX_FETCH_MS;
  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS;
  const deadline = Date.now() + timeoutMs;
  let current: URL;
  try { current = new URL(rawUrl); } catch { throw new Error("Enter a valid public handbook URL."); }
  for (let redirects = 0; ; redirects += 1) {
    const secure = httpsOnly(current);
    if (!secure) throw new Error("This link can't be checked. Use a public PDF, handbook page, or DOCX file.");
    current = secure;
    const host = current.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    const dnsRemaining = deadline - Date.now();
    if (dnsRemaining <= 0) throw new Error("The handbook site took too long to respond.");
    let dnsTimer: ReturnType<typeof setTimeout> | undefined;
    let addresses: ResolvedAddress[];
    try {
      addresses = await Promise.race([
        deps.resolveHost(host),
        new Promise<ResolvedAddress[]>((_, reject) => {
          dnsTimer = setTimeout(() => reject(new Error("The handbook site took too long to respond.")), dnsRemaining);
        }),
      ]);
    } finally {
      if (dnsTimer) clearTimeout(dnsTimer);
    }
    if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
      throw new Error("This link can't be checked. Use a public handbook URL.");
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("The handbook site took too long to respond.");
    await deps.waitForHost(host, remaining);
    const response = await deps.request(current, addresses, maxBytes, deadline - Date.now());
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      if (!response.location || redirects >= maxRedirects) throw new Error("This handbook link redirects too many times.");
      try { current = new URL(response.location, current); } catch { throw new Error("This handbook link has an invalid redirect."); }
      continue;
    }
    if (response.status < 200 || response.status >= 300) throw new Error("The handbook site did not provide a readable file.");
    if (response.bytes.byteLength > maxBytes) throw new Error("This file is larger than 15 MB.");
    return { bytes: response.bytes, contentType: response.contentType, finalUrl: current.href };
  }
}
