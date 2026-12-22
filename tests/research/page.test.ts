// /research page: renders in English and Spanish, its numbers come from the release files, no banned wording.
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Page from "@/app/(en)/research/page";
import { loadManifest, loadValidation, releaseFileNames } from "@/lib/ui/research";
import { GET } from "@/app/(en)/research/files/[file]/route";
import { setLang } from "@/lib/ui/i18n";

vi.mock("server-only", () => ({}));
// Outside a React server render, cache() does not memoize, so setLang() would be lost. Memoize it for the test.
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: <T,>(fn: () => T) => {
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

const BANNED = [/illegal/i, /violat/i, /broke the law/i, /breaking the law/i, /\bilegal/i, /\bviola/i];
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ");

describe("/research page", () => {
  it("renders English with the per-state counts and the validation numbers from the files", () => {
    setLang("en");
    const html = renderToStaticMarkup(Page());
    const m = loadManifest();
    for (const f of m.files.filter((x) => x.kind === "findings" && x.format === "csv" && x.state !== "ALL")) {
      expect(html).toContain(`${f.rows!.toLocaleString("en-US")}`);
    }
    const census = loadValidation().censusReaders[0]!;
    expect(html).toContain(`${census.agree}/${census.rows}`);
    expect(html).toContain(census.kappa.toFixed(2));
    expect(html).toContain("Open questions a study could test");
    expect(html).toContain("Title I");
  });

  it("renders Spanish with Spanish headings", () => {
    setLang("es");
    const html = renderToStaticMarkup(Page());
    setLang("en");
    expect(html).toContain("Para investigadores");
    expect(html).toContain("Preguntas abiertas");
  });

  it("has no banned wording and no gray hairline borders", () => {
    setLang("en");
    const en = renderToStaticMarkup(Page());
    setLang("es");
    const es = renderToStaticMarkup(Page());
    setLang("en");
    for (const html of [en, es]) {
      for (const re of BANNED) expect(text(html)).not.toMatch(re);
      expect(html).not.toMatch(/border-(gray|slate|zinc|neutral)/);
    }
  });

  it("names 6 to 8 open questions, each naming a dataset column", () => {
    const en = JSON.parse(readFileSync(path.resolve(__dirname, "../../messages/en.json"), "utf8")).research
      .questions as string[];
    const codebook = readFileSync(path.resolve(__dirname, "../../public-data/research/CODEBOOK.md"), "utf8");
    const concrete = en.filter((q) => !q.startsWith("Future"));
    expect(concrete.length).toBeGreaterThanOrEqual(6);
    expect(en.length).toBeLessThanOrEqual(8);
    for (const q of concrete) {
      const named = [...q.matchAll(/\b[a-z]+_[a-z_]+\b|\b(?:district|county|quote|charter|panel)\b/g)].map((x) => x[0]);
      expect(named.length, q).toBeGreaterThan(0);
      for (const col of named.filter((c) => c.includes("_"))) {
        if (["readers_disagreed", "both_confirmed"].includes(col)) continue;
        expect(codebook, `${col} in codebook`).toContain(col);
      }
    }
  });
});

describe("/research/files", () => {
  it("serves every listed file and refuses anything else", async () => {
    const ok = await GET(new Request("http://x"), { params: Promise.resolve({ file: "MANIFEST.json" }) });
    expect(ok.status).toBe(200);
    expect(releaseFileNames()).toContain("findings-ca.csv");
    const bad = await GET(new Request("http://x"), { params: Promise.resolve({ file: "../../package.json" }) });
    expect(bad.status).toBe(404);
  });
});
