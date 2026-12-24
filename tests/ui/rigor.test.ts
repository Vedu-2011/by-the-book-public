import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { BaselineCiTable, baselinePairs, CoverageLine, rangesOverlap } from "@/components/rigor-tables";
import { shortRange } from "@/lib/ui/bench";
import { CallsFileSchema } from "@/lib/ui/calls";
import { setLang } from "@/lib/ui/i18n";
import { BaselineFileSchema } from "@/lib/ui/baseline";

// the language is kept per request with React's cache(); outside a request it needs this stand-in to hold a value
vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: <T>(fn: () => T) => {
    let value: T | undefined;
    let done = false;
    return () => {
      if (!done) {
        value = fn();
        done = true;
      }
      return value as T;
    };
  },
}));

describe("rigor tables", () => {
  it("says two close scores overlap", () => {
    expect(rangesOverlap({ right: 24, of: 25 }, { right: 20, of: 24 })).toBe(true);
  });

  it("says far-apart scores do not overlap", () => {
    expect(rangesOverlap({ right: 100, of: 100 }, { right: 10, of: 100 })).toBe(false);
  });

  it("pairs every By the Book baseline row with a plain-AI-with-law row from the published file", () => {
    const file = BaselineFileSchema.parse(JSON.parse(readFileSync("public-data/live/baseline.json", "utf8")));
    const pairs = baselinePairs(file);
    expect(pairs.length).toBeGreaterThan(0);
    for (const p of pairs) {
      expect(p.btb.right).toBeLessThanOrEqual(p.btb.of);
      expect(p.plain.right).toBeLessThanOrEqual(p.plain.of);
    }
  });

  it("gives a short 95% range, and none when nothing was checked", () => {
    expect(shortRange(28, 28)).toBe("88–100%");
    expect(shortRange(0, 0)).toBe("");
  });

  it.each(["en", "es"] as const)("round 1 line in %s carries a range for each of its three rates", (lang) => {
    setLang(lang);
    const file = BaselineFileSchema.parse(JSON.parse(readFileSync("public-data/live/baseline.json", "utf8")));
    const html = renderToStaticMarkup(BaselineCiTable({ file })).replace(/<[^>]+>/g, " ");
    expect(html).toMatch(lang === "en" ? /95% range \d+–\d+%/ : /rango del 95%: \d+–\d+%/);
    expect(html.match(/\(\d+–\d+%\)/g)?.length).toBeGreaterThanOrEqual(2);
    expect(html).not.toMatch(/[{}]/);
    setLang("en");
  });

  it.each(["en", "es"] as const)("coverage line in %s adds up every live law and links to the coverage table", (lang) => {
    setLang(lang);
    const calls = CallsFileSchema.parse(JSON.parse(readFileSync("public-data/live/calls.json", "utf8")));
    const html = renderToStaticMarkup(CoverageLine({ calls })!);
    const read = calls.laws.reduce((s, l) => s + l.read, 0);
    expect(html).toContain(read.toLocaleString("en-US"));
    expect(html).toContain('href="#coverage"');
    expect(html).not.toMatch(/[{}]/);
    setLang("en");
  });
});
