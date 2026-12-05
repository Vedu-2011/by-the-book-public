// Design pass 2: optional engine fields, the accuracy-test numbers, map colors and share-image quotes.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { shortQuote } from "@/app/_og/card";
import { AccuracyTest } from "@/components/accuracy-test";
import { FindingCard } from "@/components/finding-card";
import { BenchFileSchema, benchRows, formatPercent } from "@/lib/ui/bench";
import { findingExtras } from "@/lib/ui/finding-extras";
import { t, tCount } from "@/lib/ui/i18n";
import { BUCKET_FILL } from "@/lib/ui/map";

describe("findingExtras (fields the engine lane is adding)", () => {
  it("is empty when the fields are missing", () => {
    expect(findingExtras({ quote: "x" })).toEqual({
      handbookYear: null,
      newerVersionUnread: false,
      alsoOnPage: [],
      note: null,
    });
  });

  it("reads year, newer-unread and other sentences (strings or objects)", () => {
    const extras = findingExtras({
      handbookYear: "2025-26",
      newerVersionUnread: true,
      alsoOnPage: [
        "Students may lose recess.",
        { quote: "Recess may be taken away.", level: "possible", note: "Meal time is separate." },
        { page: 3 },
        "",
      ],
    });
    expect(extras).toEqual({
      handbookYear: "2025-26",
      newerVersionUnread: true,
      alsoOnPage: [
        { quote: "Students may lose recess.", maybe: false, note: null },
        { quote: "Recess may be taken away.", maybe: true, note: "Meal time is separate." },
      ],
      note: null,
    });
    expect(t("school.newestRead", { year: extras.handbookYear! })).toBe(
      "From the 2025-26 handbook — the newest one we could read.",
    );
    expect(tCount("school.alsoOnPage", 2)).toBe("+2 more sentences on this page");
  });
});

describe("accuracy test numbers come from bench.json", () => {
  const bench = BenchFileSchema.parse(
    JSON.parse(readFileSync(path.resolve(__dirname, "../../public-data/live/bench.json"), "utf8")),
  );

  it("uses the hidden set when a key labelled it, else the practice set", () => {
    const rows = benchRows(bench);
    for (const row of rows) {
      const score = (bench.scores[row.keyId] as Record<string, { decided: number }>)[row.group];
      expect(row.decided).toBe(score.decided);
    }
    const person = rows.find((r) => r.kind === "person");
    if (person) expect(person.group).toBe(bench.scores[person.keyId].frozen?.decided ? "frozen" : "dev");
  });

  it("formats percents", () => {
    expect(formatPercent(0.95)).toBe("95%");
    expect(formatPercent(1)).toBe("100%");
    expect(formatPercent(0.9655)).toBe("96.6%");
  });
});

describe("map colors", () => {
  it('"read, nothing found" is not a pale color next to "up to 10%"', () => {
    const lightness = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    expect(lightness(BUCKET_FILL[1]) - lightness(BUCKET_FILL[0])).toBeGreaterThan(0.25);
  });
});

describe("share image quotes", () => {
  it("keeps short quotes and cuts long ones at a word", () => {
    expect(shortQuote("Short.")).toBe("Short.");
    const long = "word ".repeat(80).trim();
    const cut = shortQuote(long, 50);
    expect(cut.endsWith("word…")).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(51);
  });
});

describe("AccuracyTest on /method", () => {
  const base = BenchFileSchema.parse(
    JSON.parse(readFileSync(path.resolve(__dirname, "../../public-data/live/bench.json"), "utf8")),
  );

  it("keeps the 'not passed yet' wording until the test passes", () => {
    const html = renderToStaticMarkup(createElement(AccuracyTest, { bench: base, benchmarked: false }));
    expect(html).toContain("hasn&#x27;t passed yet");
    expect(html).not.toContain("<table");
  });

  it("shows the report's own wording and its numbers once it passes", () => {
    const bench = { ...base, benchmarked: true, publicWording: "Tested on 100 hidden passages (sample wording)." };
    const html = renderToStaticMarkup(createElement(AccuracyTest, { bench, benchmarked: true }));
    expect(html).toContain("Tested on 100 hidden passages (sample wording).");
    for (const row of benchRows(bench)) {
      if (row.precision !== null)
        expect(html).toContain(`${formatPercent(row.precision)} (${row.clearRight} of ${row.clearPredicted})`);
    }
    expect(html).toContain("AI answer key 1");
  });
});

describe("FindingCard with the engine's new fields", () => {
  const finding = {
    id: "f",
    cds: "99000010100001",
    docId: "0123456789abcdef",
    ruleId: "recess-punishment",
    level: "clear",
    quote: "Students may lose recess.",
    page: 3,
    sourceUrl: "https://example.org/handbook.pdf",
    schoolYear: "2025-26",
    checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true },
    humanChecked: false,
    firstSeen: "2026-11-25T00:00:00.000Z",
    lastSeen: "2026-11-25T00:00:00.000Z",
    status: "open",
  } as const;

  it("shows nothing extra before the fields exist", () => {
    const html = renderToStaticMarkup(
      createElement(FindingCard, { finding, doc: undefined, rule: null, schoolName: "Quillmere Elementary" }),
    );
    expect(html).toContain("School year 2025-26");
    expect(html).not.toContain("more sentence");
    expect(html).toContain("Compare with the law");
  });

  it("shows the handbook year and other sentences when present", () => {
    const withExtras = {
      ...finding,
      handbookYear: "2025-26",
      newerVersionUnread: true,
      alsoOnPage: [
        { quote: "A", level: "clear" as const },
        { quote: "B", level: "possible" as const, note: "Meal time is separate." },
      ],
      note: "A plain reason.",
    };
    const html = renderToStaticMarkup(
      createElement(FindingCard, {
        finding: withExtras,
        doc: undefined,
        rule: null,
        schoolName: "Quillmere Elementary",
      }),
    );
    expect(html).toContain("From the 2025-26 handbook — the newest one we could read.");
    expect(html).toContain("+2 more sentences on this page");
    expect(html).toContain("Meal time is separate.");
    expect(html).toContain("A plain reason.");
  });
});

describe("honest ranges for small tests on /method (95% Wilson)", () => {
  it("gives the planner's three examples", async () => {
    const { wilsonRange, roundPercent } = await import("@/lib/ui/bench");
    expect(roundPercent(wilsonRange(22, 22)!.low)).toBe("85%");
    expect(roundPercent(wilsonRange(20, 21)!.low)).toBe("77%");
    expect(roundPercent(wilsonRange(0, 10)!.high)).toBe("28%");
    expect(wilsonRange(1, 0)).toBeNull();
  });
});
