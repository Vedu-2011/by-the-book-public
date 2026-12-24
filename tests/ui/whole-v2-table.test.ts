// /judges round 3 table: the public file matches the bench output, and the table prints its numbers in EN + ES
// with no banned wording and an honest "not significant" line when p >= alpha.
import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { WholeV2Headline } from "@/components/whole-v2-headline";
import { WholeV2Table } from "@/components/whole-v2-table";
import { setLang } from "@/lib/ui/i18n";
import { shortRange } from "@/lib/ui/bench";
import { formatP, plainCatchesMoreButFlagsWorse, WholeV2FileSchema } from "@/lib/ui/whole-v2";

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

const file = WholeV2FileSchema.parse(JSON.parse(readFileSync("public-data/live/whole-v2.json", "utf8")));
const results = JSON.parse(readFileSync("data/bench/whole-handbook-v2/results.json", "utf8"));
const BANNED = [/illegal/i, /violat/i, /broke the law/i, /\bilegal/i, /\bviola/i];
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ");

describe("round 3 whole-handbook table", () => {
  it("public file carries the same counts as the bench results", () => {
    expect(file.handbooks).toEqual(results.handbooks);
    for (const k of file.keys) {
      const row = results.tables.find((t: { key: string; scope: string; group: string }) => t.key === k.key && t.scope === "recess" && t.group === "all");
      if (k.key === "agreed") {
        // the first-screen line says how many flags each system made in all
        expect(file.quotesOnPage.byTheBook.of).toBe(row.systems["by-the-book"].flags);
        expect(file.quotesOnPage.plainAi.of).toBe(row.systems["plain-ai"].flags);
      }
      expect(k.byTheBook.precision).toEqual({ right: row.systems["by-the-book"].precision.k, of: row.systems["by-the-book"].precision.n });
      expect(k.plainAi.recall).toEqual({ right: row.systems["plain-ai"].recall.k, of: row.systems["plain-ai"].recall.n });
      expect(k.mcnemar.handbooks.p).toBe(row.byTheBookVsPlain.handbooks.p);
    }
  });

  it.each(["en", "es"] as const)("renders %s with the agreed-key numbers and the significance line", (lang) => {
    setLang(lang);
    const html = renderToStaticMarkup(WholeV2Table({ file }));
    const agreed = file.keys.find((k) => k.key === "agreed")!;
    expect(html).toContain(`${agreed.byTheBook.recall.right}`);
    expect(html).toContain(formatP(agreed.mcnemar.handbooks.p));
    const verdict = text(html);
    if (agreed.mcnemar.handbooks.p >= file.alpha) expect(verdict).toMatch(lang === "en" ? /not significant/ : /no es significativa/);
    for (const b of BANNED) expect(verdict).not.toMatch(b);
  });

  it.each(["en", "es"] as const)("says in %s why it misses some and points to a miss list that exists", (lang) => {
    setLang(lang);
    const html = renderToStaticMarkup(WholeV2Table({ file }));
    expect(html).toContain('data-testid="whole-v2-misses"');
    expect(html).toContain("docs/eval/MISSES-081b.md");
    expect(existsSync("docs/eval/MISSES-081b.md")).toBe(true);
  });

  it.each(["en", "es"] as const)("first-screen line in %s gives both sides and the p value, and hides if the data flips", (lang) => {
    setLang(lang);
    const agreed = file.keys.find((k) => k.key === "agreed")!;
    const { byTheBook: b, plainAi: p } = agreed;
    const html = text(renderToStaticMarkup(WholeV2Headline({ file })));
    const of = lang === "en" ? "of" : "de";
    for (const s of [b.precision, p.precision, p.recall]) expect(html).toContain(`${s.right} ${of} ${s.of}`);
    expect(html).toContain(`By the Book ${lang === "en" ? "s " : ""}${b.recall.right}`);
    expect(html).toContain(formatP(agreed.mcnemar.handbooks.p));
    // every rate in the sentence carries its 95% range, and no placeholder is left unfilled
    for (const s of [b.precision, p.precision, b.recall, p.recall]) expect(html).toContain(shortRange(s.right, s.of));
    expect(html).toMatch(lang === "en" ? /95% range/ : /rango del 95%/);
    expect(html).not.toMatch(/[{}]/);
    for (const s of [file.quotesOnPage.byTheBook.of, file.quotesOnPage.plainAi.of, file.handbooks.known, file.handbooks.clean]) expect(html).toContain(` ${s} `);
    for (const x of BANNED) expect(html).not.toMatch(x);
    const flipped = { ...agreed, byTheBook: p, plainAi: b };
    expect(WholeV2Headline({ file: { ...file, keys: [flipped] } })).toBeNull();
  });

  it("formats tiny p values", () => {
    expect(formatP(0.00001)).toBe("p < 0.001");
    expect(formatP(0.0639)).toBe("p = 0.064");
  });

  it("only says 'careful, not complete' when the data points that way", () => {
    const agreed = file.keys.find((k) => k.key === "agreed")!;
    const flipped = { ...agreed, byTheBook: agreed.plainAi, plainAi: agreed.byTheBook };
    expect(plainCatchesMoreButFlagsWorse(flipped)).toBe(false);
    setLang("en");
    const html = text(renderToStaticMarkup(WholeV2Table({ file: { ...file, keys: [flipped] } })));
    expect(html).not.toContain("careful, not complete");
  });
});
