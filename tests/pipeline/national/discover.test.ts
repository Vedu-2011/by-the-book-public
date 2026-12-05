import { describe, expect, it } from "vitest";
import type { HttpResult } from "@/pipeline/lib/http";
import { discoverFallbackCandidates } from "@/pipeline/national/discover";

describe("national fallback handbook discovery", () => {
  it("checks common routes and the site's own search for handbook document links", async () => {
    const requested: string[] = [];
    const client = {
      async get(url: string): Promise<HttpResult> {
        requested.push(url);
        const html = url.includes("/search?q=handbook")
          ? '<html><a href="/files/student-handbook-2026-27.pdf">Student Handbook 2026-27</a></html>'
          : "<html><title>District</title></html>";
        return { ok: true, url, status: 200, contentType: "text/html", body: Buffer.from(html), fromCache: false };
      },
    };
    const found = await discoverFallbackCandidates(client, "https://district.example.org", 2026);
    expect(found.map((item) => item.url)).toContain("https://district.example.org/files/student-handbook-2026-27.pdf");
    expect(found.map((item) => item.url)).not.toContain("https://district.example.org/search?q=handbook");
    expect(requested).toContain("https://district.example.org/handbook");
    expect(requested).toContain("https://district.example.org/?s=handbook");
    expect(requested).toContain("https://district.example.org/search?q=handbook");
  });

  it("checks up to three linked elementary-school pages", async () => {
    const requested: string[] = [];
    const client = {
      async get(url: string): Promise<HttpResult> {
        requested.push(url);
        const html = url.endsWith("/")
          ? '<a href="/elementary/cedar">Cedar Elementary School</a>'
          : url.endsWith("/elementary/cedar")
            ? '<a href="/docs/family-handbook.pdf">Family Handbook 2026-27</a>'
            : "<html></html>";
        return { ok: true, url, status: 200, contentType: "text/html", body: Buffer.from(html), fromCache: false };
      },
    };
    const found = await discoverFallbackCandidates(client, "https://district.example.org/", 2026);
    expect(requested).toContain("https://district.example.org/elementary/cedar");
    expect(found.map((item) => item.url)).toContain("https://district.example.org/docs/family-handbook.pdf");
  });

  it("follows a handbook link without a file extension and keeps it when the response is a PDF", async () => {
    const client = {
      async get(url: string): Promise<HttpResult> {
        if (url.includes("short.example.org")) {
          return { ok: true, url: "https://files.example.org/student.pdf", status: 200, contentType: "application/pdf", body: Buffer.from("%PDF-test"), fromCache: false };
        }
        const html = url.endsWith("/")
          ? '<a href="https://short.example.org/abc123">Student Handbook 2026-27</a>'
          : "<html></html>";
        return { ok: true, url, status: 200, contentType: "text/html", body: Buffer.from(html), fromCache: false };
      },
    };
    const found = await discoverFallbackCandidates(client, "https://district.example.org/", 2026);
    expect(found.map((item) => item.url)).toContain("https://files.example.org/student.pdf");
  });
});
