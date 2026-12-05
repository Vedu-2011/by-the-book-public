// A one-way, per-day hash of the visitor's IP address, used only inside daily-limit counter keys that expire.
// Trusts Vercel's edge, which sets x-real-ip / x-forwarded-for itself (a client can't choose them there).
// Locally (`npm start`) anyone can set these headers, so per-visitor limits are only real on Vercel;
// the daily totals still apply everywhere.
import { createHmac } from "node:crypto";

export function visitorKey(request: Request, day: string): string {
  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const secret = process.env.KV_REST_API_TOKEN ?? "local";
  return createHmac("sha256", secret).update(`${day}|${ip}`).digest("hex").slice(0, 24);
}
