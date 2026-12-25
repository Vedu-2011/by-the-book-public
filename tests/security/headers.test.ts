// The protective headers are on every address, and no later edit loosens them unnoticed.
import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";

async function sent(): Promise<Map<string, string>> {
  const rules = (await nextConfig.headers?.()) ?? [];
  const everywhere = rules.find((rule) => rule.source === "/:path*");
  return new Map((everywhere?.headers ?? []).map((header) => [header.key, header.value]));
}

describe("protective headers", () => {
  it("lets only the site's own files run, connect, or be framed by nobody", async () => {
    const rules = ((await sent()).get("Content-Security-Policy") ?? "").split("; ");
    for (const rule of ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"]) {
      expect(rules).toContain(rule);
    }
    expect(rules.join(" ")).not.toMatch(/https?:|\*/);
  });

  it("sends the smaller headers too, and doesn't name its software", async () => {
    const headers = await sent();
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("Permissions-Policy")).toMatch(/camera=\(\), microphone=\(\), geolocation=\(\)/);
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
