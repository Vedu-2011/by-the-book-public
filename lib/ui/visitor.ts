// A one-way, per-day hash of the visitor's IP address, used only inside daily-limit counter keys that expire.
// Trusts Vercel's edge, which sets x-real-ip / x-forwarded-for itself (a client can't choose them there).
// Locally (`npm start`) anyone can set these headers, so per-visitor limits are only real on Vercel;
// the daily totals still apply everywhere.
import { createHmac } from "node:crypto";
import { isIPv6 } from "node:net";

const MAX_ADDRESS_CHARS = 80;
/** One home or phone gets a whole /64 of IPv6 addresses, so its first four groups stand for one visitor. */
const IPV6_NETWORK_GROUPS = 4;

/** "2001:db8::1" → "2001:db8:0:0" (its /64). An IPv4 address, also inside IPv6, stays itself. */
function visitorNetwork(address: string): string {
  const plain = address.split("%")[0].toLowerCase();
  const inside = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(plain);
  if (inside) return inside[1];
  if (!isIPv6(plain)) return address;
  const [head, tail] = plain.split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const groups = tail === undefined ? start : [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end];
  return groups.slice(0, IPV6_NETWORK_GROUPS).map((g) => Number.parseInt(g, 16).toString(16)).join(":");
}

/** The address the edge saw, or null when it sent none. */
export function visitorAddress(request: Request): string | null {
  const address = request.headers.get("x-real-ip")?.trim() || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return address ? address.slice(0, MAX_ADDRESS_CHARS) : null;
}

export function visitorKey(request: Request, day: string): string {
  const secret = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "local";
  const network = visitorNetwork(visitorAddress(request) ?? "unknown");
  return createHmac("sha256", secret).update(`${day}|${network}`).digest("hex").slice(0, 24);
}
