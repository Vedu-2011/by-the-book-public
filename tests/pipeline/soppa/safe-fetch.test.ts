import { describe, expect, it } from "vitest";
import { createSanitizedFetcher, sameHost, sanitizePageForCache, scrubRobotsComments, stripContactDetails } from "../../../pipeline/soppa/safe-fetch";

describe("SOPPA fetch safeguards", () => {
  it("redacts emails, phone numbers, addresses, and contact links before cache storage", () => {
    expect(stripContactDetails("mailto:person@example.org tel:555-555-0100 123 Main Street")).toBe(
      "mailto:[redacted] tel:[redacted] [street address redacted]",
    );
  });

  it("only treats www aliases of the same host as the same district site", () => {
    expect(sameHost("www.district.k12.il.us", "district.k12.il.us")).toBe(true);
    expect(sameHost("other.k12.il.us", "district.k12.il.us")).toBe(false);
  });

  it("redacts encoded email addresses and staff contact rows", () => {
    expect(stripContactDetails("staff&#64;example&#46;org <tr><td><a href=\"mailto:x@example.org\">Staff Name</a></td></tr>"))
      .toBe("[email redacted] [contact row redacted]");
  });

  it("keeps only generic topic text, links, and product columns in cached HTML", () => {
    const cached = sanitizePageForCache('<h1>Student Data Privacy Contact Jane Smith</h1><a href="/soppa">Student privacy list for Jane Smith</a><table><tr><th>Product Name</th><th>Contact</th></tr><tr><td>Sample Math App</td><td>Jane Smith</td></tr></table><p>Call (555)555-0100</p>');
    expect(cached).toContain("Student Data Privacy");
    expect(cached).toContain("Privacy agreement list");
    expect(cached).toContain("Sample Math App");
    expect(cached).not.toContain("Jane Smith");
    expect(cached).not.toContain("555");
  });

  it("does not label every topical link as a direct list", () => {
    const cached = sanitizePageForCache('<a href="/student-technology">Student technology support</a><a href="/approved-apps">Approved apps and websites</a>');
    expect(cached).toContain("Resource link</a>");
    expect(cached).toContain("Approved software list</a>");
  });

  it("keeps sitemap URLs while dropping other page text", () => {
    const cached = sanitizePageForCache('<sitemapindex><sitemap><loc>https://district.example/sitemap-student.xml</loc></sitemap></sitemapindex>');
    expect(cached).toContain("<sitemapindex>");
    expect(cached).toContain("sitemap-student.xml");
  });

  it("preserves robots directives even when the server omits Content-Type", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(new TextEncoder().encode("User-agent: *\nDisallow: /private\n"));
    try {
      const fetcher = createSanitizedFetcher(0);
      const response = await fetcher("https://district.example/robots.txt", {});
      expect(await response.text()).toContain("Disallow: /private");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("redacts compact phone formats and leaves preceding product rows intact", () => {
    const scrubbed = stripContactDetails('<tr><td>Sample Product</td></tr><tr><td>Call (555)555-0100</td></tr>');
    expect(scrubbed).toContain("Sample Product");
    expect(scrubbed).not.toContain("555");
  });

  it("preserves robots path rules while scrubbing contact text from comments", () => {
    expect(scrubRobotsComments("Disallow: /old/555-555-0100 # call 555-555-0100\n"))
      .toBe("Disallow: /old/555-555-0100 # call [phone redacted]\n");
  });
});
