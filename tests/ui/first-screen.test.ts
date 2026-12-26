// The new first screen (prompts/first-screen-claude-b.md): numbers read from the data files, the page picture built
// against Codex's evidence index shape (one made-up fixture), the grade note, and the /method key makers.
import path from "node:path";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pickProof } from "@/app/_lib/proof";
import { EvidencePicture } from "@/components/evidence-picture";
import { ChatbotStrip, FirstProof, RulesTable } from "@/components/home-first-screen";
import { chatbotStrip, formatUsdSmall } from "@/lib/ui/baseline";
import { keyMakers } from "@/lib/ui/bench";
import { loadAllResults, loadBaseline, loadBench, loadEvidence, loadRule, loadSchool, loadWholeV2 } from "@/lib/ui/data";
import { EvidenceIndexSchema, evidenceFor, pdfAtPage } from "@/lib/ui/evidence";
import { partialGrades } from "@/lib/ui/laws";
import { newerTest } from "@/lib/ui/whole-v2";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

const FIXTURE_DIR = path.join(__dirname, "fixtures", "evidence");
const fixture = EvidenceIndexSchema.parse(JSON.parse(readFileSync(path.join(FIXTURE_DIR, "index.json"), "utf8")));
const BANNED = /illegal|violat|broke the law|breaks the law|ilegal|viola\b|infring|\bproof\b/i;

describe("baseline.json → the chatbot strip and the quotes tile", () => {
  const file = loadBaseline();
  const strip = chatbotStrip(file);
  const newer = newerTest(loadWholeV2()!)!;

  it("reads both systems from the same 20-handbook test, no number typed", () => {
    expect(strip).not.toBeNull();
    const btb = file!.handbooks.rows.find((r) => r.system === "by-the-book")!;
    const bot = file!.handbooks.rows.find((r) => r.system === "plain-ai-with-law")!;
    expect(strip!.btb).toMatchObject({ foundKnown: btb.foundKnown, flagsOnClean: btb.flagsOnClean, quoteOnPage: btb.quoteOnPage });
    expect(strip!.chatbot).toMatchObject({ foundKnown: bot.foundKnown, flagsOnClean: bot.flagsOnClean, quotesGiven: bot.quotesGiven });
    expect(strip!.handbooks).toBe(file!.handbooks.n);
  });

  it("is null when a row or a cost is missing", () => {
    expect(chatbotStrip(null)).toBeNull();
    expect(chatbotStrip({ ...file!, scale: undefined })).toBeNull();
    expect(chatbotStrip({ ...file!, handbooks: { ...file!.handbooks, rows: [] } })).toBeNull();
  });

  it("shows both numbers on every row, the chatbot's own found count included", () => {
    const html = renderToStaticMarkup(createElement(ChatbotStrip, { strip: strip!, newer }));
    expect(html).toContain(`${strip!.chatbot.foundKnown} of ${strip!.chatbot.ofKnown}`);
    expect(html).toContain(`${strip!.btb.flagsOnClean} of ${strip!.btb.ofClean}`);
    expect(html).toContain(`${strip!.chatbot.flagsOnClean} of ${strip!.chatbot.ofClean}`);
    expect(html).toContain(formatUsdSmall(strip!.btb.usdPerHandbook));
    expect(html).toContain('href="/method#baseline"');
  });

  // setLang only works inside a server render, so the Spanish page is checked in e2e/honesty-115.spec.ts.
  it("puts the newer 100-handbook test first, with plain AI's higher count and why right flags are built in", () => {
    const html = renderToStaticMarkup(createElement(ChatbotStrip, { strip: strip!, newer }));
    const agreed = loadWholeV2()!.keys.find((k) => k.key === "agreed")!;
    // Each row's cells in order: plain AI first, then By the Book, so swapped columns fail here.
    const cells = (label: string) => {
      const row = html.split("<tr").find((r) => r.includes(`>${label}</th>`))!;
      return [...row.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1]);
    };
    const pair = (m: "recall" | "precision") => [agreed.plainAi, agreed.byTheBook].map((s) => `${s[m].right} of ${s[m].of}`);
    expect(cells(en.home.stripCaught)).toEqual(pair("recall"));
    expect(cells(en.home.stripRight)).toEqual(pair("precision"));
    expect(cells(en.home.stripCost)).toEqual([loadWholeV2()!.plainUsdPerHandbook, strip!.btb.usdPerHandbook].map(formatUsdSmall));
    expect(html.indexOf('data-testid="strip-newer"')).toBeLessThan(html.indexOf('data-testid="strip-older"'));
    expect(html).toContain("partly built in");
    expect(html).toContain('href="/judges#whole-v2"');
  });

  it("writes a small cost with two significant digits", () => {
    expect(formatUsdSmall(0.0015954)).toBe("$0.0016");
    expect(formatUsdSmall(0.0155528)).toBe("$0.016");
    expect(formatUsdSmall(0)).toBe("$0");
  });
});

describe("the page picture (made-up fixture in Codex's index shape)", () => {
  beforeAll(() => {
    process.env.BTB_EVIDENCE_DIR = FIXTURE_DIR;
  });
  afterAll(() => {
    delete process.env.BTB_EVIDENCE_DIR;
  });

  it("loads the index through the same loader the pages use", () => {
    expect(loadEvidence()?.rows).toHaveLength(fixture.rows.length);
  });

  it("puts a sentence that runs over two pages in page order", () => {
    expect(evidenceFor(fixture, "made-up:two-pages").map((r) => r.page)).toEqual([8, 9]);
    expect(evidenceFor(null, "x")).toEqual([]);
  });

  it("rejects a box outside the picture and a picture outside /evidence", () => {
    const row = fixture.rows[0];
    expect(EvidenceIndexSchema.safeParse({ ...fixture, rows: [{ ...row, boxes: [{ x: 0, y: 0, w: 1.2, h: 0.1 }] }] }).success).toBe(false);
    expect(EvidenceIndexSchema.safeParse({ ...fixture, rows: [{ ...row, image: "https://x.org/a.webp" }] }).success).toBe(false);
  });

  it("opens the school's PDF at the page", () => {
    expect(pdfAtPage("https://a.org/h.pdf", 31)).toBe("https://a.org/h.pdf#page=31");
    expect(pdfAtPage("https://a.org/h.pdf#page=2", 31)).toBe("https://a.org/h.pdf#page=31");
  });

  it("marks the sentence with an outline box, not colour alone, and puts the sentence in the alt text", () => {
    const row = fixture.rows[0];
    const html = renderToStaticMarkup(
      createElement(EvidencePicture, { row, alt: "Page 31, marked: A teacher may restrict", zoomLabel: "(opens)" }),
    );
    expect(html).toContain('alt="Page 31, marked: A teacher may restrict"');
    // One accent outline box per marked sentence (design polish: the highlight is the accent, not yellow).
    expect(html.match(/border-2 border-pen/g)).toHaveLength(row.boxes.length);
    expect(html).toContain("left:4%");
    expect(html).toContain(`href="${row.image}"`);
  });

  it("the first screen shows the picture instead of the typed quote when the index has one", () => {
    const proof = pickProof(loadAllResults())!;
    const rule = loadRule(proof.finding.ruleId);
    const props = { finding: proof.finding, doc: proof.doc, school: loadSchool(proof.finding.cds), rule, excerpt: null };
    const picture = evidenceFor(fixture, proof.finding.id)[0];
    expect(picture).toBeDefined();
    const withPicture = renderToStaticMarkup(createElement(FirstProof, { ...props, picture }));
    const withoutPicture = renderToStaticMarkup(createElement(FirstProof, { ...props, picture: undefined }));
    expect(withPicture).toContain('data-testid="evidence-picture"');
    // The quote is typed out under the picture too (codex review): selectable and searchable.
    expect(withPicture).toContain('data-testid="picture-transcript"');
    expect(withPicture).toContain(proof.finding.quote.replace(/'/g, "&#x27;"));
    expect(withoutPicture).not.toContain('data-testid="evidence-picture"');
    expect(withoutPicture).toContain("<blockquote");
    // The picture keeps the quote's screen-reader label (Codex review, Nov 28).
    expect(withPicture).toContain(`${en.school.quoteLabel}:`);
    for (const html of [withPicture, withoutPicture]) {
      // Which year and whose handbook (Codex review: never only "posted").
      expect(html).toContain('data-testid="first-proof-year"');
      expect(html).toMatch(/handbook/i);
      expect(html).toContain(en.home.proofPosted);
      expect(html).toContain(`#page=${proof.finding.page}`);
      expect(html).toContain("Capri Elementary");
      expect(html).toContain("Campbell Union");
    }
  });
});

describe("the rules table", () => {
  it("counts live laws and never counts a draft", () => {
    const html = renderToStaticMarkup(
      createElement(RulesTable, {
        rows: [
          { id: "recess-punishment", title: "Recess", cite: "Ed Code § 49056", url: "https://leginfo.legislature.ca.gov/x", on: true, handbooks: 12 },
          { id: "pupil-fees", title: "Fees", cite: "Ed Code §§ 49010–49011", url: null, on: false, handbooks: null },
        ],
      }),
    );
    expect(html).toContain(">12<");
    expect(html).toContain(en.home.rulesDraftCount);
    expect(html).toContain('href="https://leginfo.legislature.ca.gov/x"');
  });
});

describe("grade note when a law covers only some of a school's grades", () => {
  const k5 = { scope: { gradeLow: "K", gradeHigh: "5", charters: true } };
  it("Parkside, grades 5–8, under a K–5 law: grade 5", () => {
    expect(partialGrades(k5, { gradeLow: "5", gradeHigh: "8" })).toEqual({ lawFrom: "K", lawTo: "5", from: "5", to: "5", schoolTo: "8" });
  });
  it("a PK–8 school shares K–5", () => {
    expect(partialGrades(k5, { gradeLow: "PK", gradeHigh: "8" })).toEqual({ lawFrom: "K", lawTo: "5", from: "K", to: "5", schoolTo: "8" });
  });
  it("no note when the school is wholly inside, wholly outside, or a grade can't be read", () => {
    expect(partialGrades(k5, { gradeLow: "K", gradeHigh: "5" })).toBeNull();
    expect(partialGrades(k5, { gradeLow: "6", gradeHigh: "8" })).toBeNull();
    expect(partialGrades(k5, { gradeLow: "Adult", gradeHigh: "8" })).toBeNull();
  });
});

describe("/method: who made each answer key", () => {
  it("names every AI key's makers from bench.json, as written there", () => {
    const bench = loadBench()!;
    for (const key of bench.keys.filter((k) => k.kind === "ai")) {
      const makers = keyMakers(bench, key.id);
      expect(makers.length).toBeGreaterThan(0);
      const written = key.labelers ? Object.keys(key.labelers) : [key.labeler];
      for (const m of makers) expect(written).toContain(m.who);
    }
  });
});

describe("new words, English and Spanish", () => {
  it("every new English string has a Spanish one", () => {
    for (const k of Object.keys(en.home)) expect(es.home, k).toHaveProperty(k);
    for (const k of ["keyPersonBlind", "keyMadeBy", "costCa", "costIl", "testDefianceTitle"]) expect(es.method).toHaveProperty(k);
    for (const k of ["gradeNoteOne", "gradeNoteMany"]) expect(es.laws).toHaveProperty(k);
  });
  it("uses the wording rule and usted", () => {
    const text = JSON.stringify([en.home, es.home, en.laws.gradeNoteOne, es.laws.gradeNoteOne]);
    expect(text).not.toMatch(BANNED);
    expect(es.home.headline.other).toContain("parece");
    expect(es.home.proofCheckYourself).toBe("Compruébelo usted mismo");
  });
  it("the headline states a result, not a question", () => {
    expect(en.home.headline.other).not.toContain("?");
    expect(es.home.headline.other).not.toContain("?");
  });
});
