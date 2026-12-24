// /judges "What experts told me, and what I changed" (job btbx1 010): exact quotes, permission rules, both languages.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExpertShowcase, quoteListed, withEmphasis } from "@/components/expert-showcase";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const ROOT = path.resolve(__dirname, "../..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");
const DEVPOSTS = ["arbiter", "frontier", "genhacks", "forgehacks", "teens-in-ai"].map((e) => `docs/DEVPOST-${e}.md`);
// People who have not said yes in writing: never named in the app, the messages or the write-ups. Stored only as the
// SHA-256 of each lower-case surname, so this test never writes their names either.
const UNNAMED = new Set([
  "422a2d365f17039a28fc1b39933279f510bf1f1d8baa48215533dc0cd7bc1513",
]);
const sha = (word: string) => createHash("sha256").update(word.toLowerCase()).digest("hex");
const namesUnnamed = (text: string) => (text.match(/[A-Za-z]+/g) ?? []).some((word) => UNNAMED.has(sha(word)));
const QUOTES = {
  blackQuote: "Derek Black",
  blackWarnQuote: "Derek Black",
  thompsonQuote: "Hannah R. Thompson",
  londonQuote: "Rebecca London",
  londonQuote2: "Rebecca London",
} as const;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

afterEach(() => {
  vi.doUnmock("@/lib/ui/i18n");
  vi.resetModules();
});

describe("expert quotes are exact and allowed", () => {
  it("every quote is the same English words in both languages", () => {
    for (const key of Object.keys(QUOTES) as (keyof typeof QUOTES)[]) expect(es.judges.experts[key]).toBe(en.judges.experts[key]);
    expect(es.judges.advocateQuote).toBe(en.judges.advocateQuote);
  });

  it("every quote is listed in that person's entry in docs/SOURCES.md (written permission)", () => {
    const doc = read("docs/SOURCES.md");
    for (const [key, name] of Object.entries(QUOTES)) {
      expect(quoteListed(doc, name, en.judges.experts[key as keyof typeof QUOTES]), key).toBe(true);
    }
    expect(quoteListed(doc, "Cassie Creswell", en.judges.advocateQuote)).toBe(true);
    // A name that isn't listed never passes.
    expect(quoteListed(doc, "Nobody Listed", en.judges.experts.londonQuote)).toBe(false);
  });

  it("the site and every write-up quote the same words", () => {
    for (const file of DEVPOSTS) {
      const text = read(file).replace(/\s+/g, " ");
      expect(text.match(/What experts told me, and what I changed/g), file).toHaveLength(1);
      for (const key of Object.keys(QUOTES) as (keyof typeof QUOTES)[]) expect(text, `${file} ${key}`).toContain(en.judges.experts[key]);
      expect(text, file).toContain(en.judges.advocateQuote);
    }
  });

  it("Dr. Rianda's line is word for word, permitted, and never shown as a check of the results", () => {
    const quote = "It is very impressive that you initiated and developed such an extensive project.";
    expect(en.judges.experts.riandaQuote).toBe(quote);
    expect(es.judges.experts.riandaQuote).toBe(quote);
    expect(quoteListed(read("docs/SOURCES.md"), "Davrina Rianda", quote)).toBe(true);
    expect(read("docs/FEEDBACK.md")).toContain(quote);
    for (const file of ["docs/DEVPOST-frontier.md", "docs/DEVPOST-genhacks.md", "docs/frontier-paste.txt", "docs/genhacks-paste.txt", "docs/FRONTIER-UPLOAD-PACKET.md"]) {
      expect(read(file), file).toContain(`${en.judges.experts.riandaIntro}\n\n> “${quote}”\n> — ${en.judges.experts.riandaCredit}`);
    }
    expect(en.judges.experts.riandaIntro).toContain("She was not checking my results");
    expect(es.judges.experts.riandaIntro).toContain("No estaba revisando mis resultados");
  });

  it("never names the person who hasn't said yes", () => {
    const scanned = [
      ...files(path.join(ROOT, "app")),
      ...files(path.join(ROOT, "components")),
      ...readdirSync(path.join(ROOT, "messages")).map((f) => path.join(ROOT, "messages", f)),
      ...DEVPOSTS.map((f) => path.join(ROOT, f)),
      path.join(ROOT, "docs/FEEDBACK.md"),
      path.join(ROOT, "docs/SOURCES.md"),
    ].filter((f) => /\.(tsx?|json|md)$/.test(f));
    expect(scanned.length).toBeGreaterThan(20);
    const hits = scanned.filter((f) => namesUnnamed(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});

describe("the /judges section renders", () => {
  it("shows the heading, every quote, and every 'What I changed' in English", () => {
    const html = renderToStaticMarkup(createElement(ExpertShowcase));
    expect(html).toContain('id="experts"');
    expect(html).toContain("What experts told me, and what I changed");
    expect(html).toContain("Six researchers and advocates looked at examples of my findings.");
    expect(html.match(/What I changed:/g)).toHaveLength(3);
    for (const q of ["I am both flattered and very impressed", "What amazing work... this could be incredibly useful.", "This is really great work.", "It is very impressive that you initiated and developed such an extensive project.", "This seems like a helpful tool for Illinois families."]) {
      expect(html).toContain(q);
    }
    expect(html).toContain("<em>Ending Zero Tolerance</em>");
    expect(html).toContain('<blockquote lang="en"');
  });

  it("shows Spanish prose with the English quotes marked as original English", async () => {
    // setLang only lasts inside a real page render, so this render uses the Spanish translator directly.
    vi.resetModules();
    vi.doMock("@/lib/ui/i18n", async (importOriginal) => {
      const real = await importOriginal<typeof import("@/lib/ui/i18n")>();
      const spanish = real.translator("es");
      return { ...real, t: (key: string, vars?: Record<string, string | number>) => spanish.t(key, vars) };
    });
    const { ExpertShowcase: SpanishShowcase } = await import("@/components/expert-showcase");
    const html = renderToStaticMarkup(createElement(SpanishShowcase));
    expect(html).toContain("Lo que me dijeron los expertos, y lo que cambié");
    expect(html).toContain("Lo que cambié:");
    expect(html).toContain("(cita original en inglés)");
    expect(html).toContain("It is very impressive that you initiated and developed such an extensive project.");
    expect(html).toContain("Traducción al español: «");
    expect(html).toContain("What amazing work... this could be incredibly useful.");
  });

  it("/method's credits link to the section", () => {
    const method = read("app/(en)/method/page.tsx");
    expect(method).toContain('#${EXPERTS_ANCHOR}');
    expect(method).toContain('t("judges.experts.title")');
  });

  it("turns *words* into emphasis and leaves the rest alone", () => {
    const html = renderToStaticMarkup(createElement("p", null, ...withEmphasis("a *b* c")));
    expect(html).toBe("<p>a <em>b</em> c</p>");
  });
});
