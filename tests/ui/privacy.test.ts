// /privacy has to stay true: its numbers come from the code, its claims about the browser hold in the source, and every
// page's footer links to it.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import PrivacyPage from "@/app/(en)/privacy/page";
import { SiteFooter } from "@/components/site-chrome";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import { submitReport } from "@/lib/ui/report";

const ROOT = path.resolve(__dirname, "../..");
const page = () => renderToStaticMarkup(createElement(PrivacyPage));

const everyText = (node: unknown): string[] =>
  typeof node === "string" ? [node] : node && typeof node === "object" ? Object.values(node).flatMap(everyText) : [];

describe("/privacy", () => {
  it("shows every section, with the code's own numbers of days and no unfilled blanks", () => {
    const html = page();
    for (const section of Object.values(en.privacy.sections)) expect(html).toContain(section.title);
    expect(html).toContain("answered it for 30 days");
    expect(html).toContain("deleted 180 days after");
    expect(html).toContain("deleted within 2 days");
    expect(html).not.toMatch(/\{\w+\}/);
  });

  it("names every company that gets something, and says Vercel gets the IP address", () => {
    const html = page();
    for (const name of ["Vercel", "Upstash", "Anthropic"]) expect(html).toContain(`>${name}</a>`);
    expect(html).toMatch(/Vercel gets your internet \(IP\) address/);
  });

  it("says I, not we, and makes no promise nobody can keep", () => {
    for (const text of everyText(en.privacy)) {
      expect(text).not.toMatch(/\b(we|our|us)\b/i);
      expect(text).not.toMatch(/unhackable|100%|bank-grade|GDPR|COPPA|HIPAA|we collect nothing/i);
    }
    for (const text of everyText(es.privacy)) expect(text).not.toMatch(/\bnosotros\b|\bnuestr[oa]s?\b/i);
  });

  it("is linked from the footer", () => {
    expect(renderToStaticMarkup(createElement(SiteFooter))).toContain('href="/privacy"');
  });

  it("is right that the site sets no cookies and stores nothing in the browser", () => {
    const search = () =>
      execFileSync(
        "git",
        ["grep", "-nE", "localStorage|sessionStorage|indexedDB|document\\.cookie|cookies\\(|Set-Cookie|cookieStore", "--", "app", "components", "lib", "extension/src"],
        { cwd: ROOT, encoding: "utf8" },
      );
    // git grep leaves with 1 when it finds nothing.
    expect(search).toThrow(expect.objectContaining({ status: 1 }));
  });

  it("is right that other texts no longer say nothing about the visitor is kept", () => {
    expect(en.check.copyNothingKept).toMatch(/2 days/);
    expect(es.check.copyNothingKept).toMatch(/2 días/);
  });
});

describe("a report the database refuses", () => {
  it("never puts the report's words in the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const store = {
      increment: async () => 1,
      append: async (_key: string, value: string) => {
        throw new Error(`Upstash: ERR out of space, command was: RPUSH ${value}`);
      },
    };
    const outcome = await submitReport({ cds: "01100170112607", text: "Page 4 changed" }, "visitor", store);
    const logged = log.mock.calls.flat().join(" ");
    log.mockRestore();
    expect(outcome).toEqual({ ok: false, error: "unavailable" });
    expect(logged).toContain("report store");
    expect(logged).not.toContain("Page 4 changed");
  });
});
