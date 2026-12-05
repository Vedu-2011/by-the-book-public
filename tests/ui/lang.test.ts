// The language plumbing behind the EN / ES switch (lib/ui/i18n.ts): paths, the per-language translator,
// rule-card lines, and the /check helpers answering in Spanish.
import { describe, expect, it } from "vitest";
import { cardText, getLang, langOfPath, pathIn, setLang, t, translator } from "@/lib/ui/i18n";
import { resultTitle, shareText } from "@/lib/ui/check-view";
import { displayTitle } from "@/lib/ui/doc-title";
import type { Finding } from "@/lib/schema";

describe("pathIn: the same page in the other language", () => {
  it.each([
    ["es", "/", "/es"],
    ["es", "/map", "/es/map"],
    ["es", "/school/123", "/es/school/123"],
    ["es", "/method#test", "/es/method#test"],
    ["es", "/check?url=https%3A%2F%2Fx.org", "/es/check?url=https%3A%2F%2Fx.org"],
    ["es", "/es/map", "/es/map"],
    ["en", "/es", "/"],
    ["en", "/es/map", "/map"],
    ["en", "/es/method#test", "/method#test"],
    ["en", "/es?x=1", "/?x=1"],
    ["en", "/map", "/map"],
    ["es", "/?x=1", "/es?x=1"],
  ] as const)("%s %s → %s", (lang, from, to) => {
    expect(pathIn(lang, from)).toBe(to);
  });

  it("leaves files, APIs, outside links and #anchors alone", () => {
    for (const path of ["/data/findings.csv", "/data/results.json", "/search-index.json", "/api/check", "#main"]) {
      expect(pathIn("es", path)).toBe(path);
    }
    expect(pathIn("es", "https://leginfo.legislature.ca.gov/x")).toBe("https://leginfo.legislature.ca.gov/x");
    expect(pathIn("es", "//cdn.example.org/a")).toBe("//cdn.example.org/a");
  });

  it("doesn't mistake a path that only starts with the letters es", () => {
    expect(langOfPath("/estimates")).toBe("en");
    expect(pathIn("en", "/estimates")).toBe("/estimates");
    expect(langOfPath("/es")).toBe("es");
    expect(langOfPath("/es/school/1")).toBe("es");
  });
});

describe("translator", () => {
  it("answers in Spanish, with Spanish dates and US-style numbers", () => {
    const es = translator("es");
    expect(es.t("rule.lawTextLabel")).toBe("Texto de la ley (en inglés)");
    expect(es.formatDate("2026-11-20")).toBe("20 nov 2026");
    expect(es.formatNumber(1387)).toBe("1,387");
    expect(es.href("/map")).toBe("/es/map");
    expect(translator("en").formatDate("2026-11-20")).toBe("Nov 20, 2026");
  });

  it("uses the Spanish plural forms", () => {
    const es = translator("es");
    expect(es.tCount("rule.countClear", 1)).toBe("1 resultado claro");
    expect(es.tCount("rule.countClear", 2)).toBe("2 resultados claros");
  });

  it("still throws on a key that exists in neither file", () => {
    expect(() => translator("es").t("no.such.key")).toThrow("Missing message: no.such.key");
  });

  it("outside a page render the language is English (setLang only lasts for one request)", () => {
    setLang("es");
    expect(getLang()).toBe("en");
    expect(t("site.skip")).toBe("Skip to main content");
  });

  it("says the wording rule in Spanish", () => {
    expect(translator("es").t("school.conflictLine", { cite: "Ed. Code § 49056" })).toMatch(
      /parece estar en conflicto con Ed\. Code § 49056/,
    );
  });
});

describe("cardText: a rule card's own lines", () => {
  it("uses the Spanish line when the card has one", () => {
    expect(
      cardText(
        {
          en: "Recess can't be taken away.",
          es: "No se puede quitar el recreo.",
        },
        "es",
      ),
    ).toEqual({
      text: "No se puede quitar el recreo.",
      lang: "es",
    });
  });

  it("falls back to English, marked as English, when the Spanish line is still blank", () => {
    expect(cardText({ en: "Recess can't be taken away.", es: "  " }, "es")).toEqual({
      text: "Recess can't be taken away.",
      lang: "en",
    });
    expect(cardText({ en: "Recess can't be taken away.", es: "x" }, "en").lang).toBe("en");
  });
});

describe("the /check helpers in Spanish", () => {
  const finding = (level: Finding["level"]) => ({ level, status: "open" }) as Finding;

  it("titles the result in Spanish", () => {
    const title = resultTitle([finding("clear"), finding("possible")], translator("es"));
    expect(title?.title).toBe(translator("es").tCount("check.found", 1));
    expect(title?.more).toBe(translator("es").tCount("check.alsoMaybe", 1));
  });

  it("writes the copyable summary in Spanish, never with a banned word", () => {
    const text = shareText(
      {
        link: null,
        findings: [],
        rules: {},
        laws: [],
        pagesRead: 3,
        checkedOn: "20 nov 2026",
        siteUrl: "/es/check",
      },
      translator("es"),
    );
    expect(text).toContain(translator("es").tCount("check.share.pages", 3));
    expect(text).not.toMatch(/\bilegal|\bviol(a|ó)\b|infring/i);
  });

  it("names an untitled handbook in the page's language", () => {
    expect(displayTitle({ title: "" }, "es")).toBe(translator("es").t("note.untitled"));
    expect(displayTitle({ title: "" }, "en")).toBe("student handbook");
  });
});
