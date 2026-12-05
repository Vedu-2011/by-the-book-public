import { describe, expect, it } from "vitest";
import { readLimited } from "@/scripts/archive/fetch";
import { cdxQueryUrl, parseCdx, rawCopyUrl, sameLinkKey, timestampToDate, viewCopyUrl } from "@/engine/archive/cdx";
import { matchForm, mentionsTopic, quoteInPages } from "@/engine/archive/match";
import {
  CopyCheckSchema,
  lawStartOf,
  storyScore,
  summarize,
  timelineFileName,
  type CopyCheck,
} from "@/engine/archive/timeline";

const HEADER = ["timestamp", "original", "mimetype", "statuscode", "digest", "length"];

describe("cdx", () => {
  it("asks for one exact link, status 200 only, collapsed by digest", () => {
    const url = new URL(cdxQueryUrl("https://example-district.org/docs/handbook"));
    expect(url.origin + url.pathname).toBe("https://web.archive.org/cdx/search/cdx");
    expect(url.searchParams.get("url")).toBe("https://example-district.org/docs/handbook");
    expect(url.searchParams.get("filter")).toBe("statuscode:200");
    expect(url.searchParams.get("collapse")).toBe("digest");
    expect(url.searchParams.get("output")).toBe("json");
    expect(url.searchParams.get("matchType")).toBeNull();
  });

  it("returns no copies for an empty answer or a header-only answer", () => {
    expect(parseCdx("")).toEqual([]);
    expect(parseCdx("[]")).toEqual([]);
    expect(parseCdx(JSON.stringify([HEADER]))).toEqual([]);
  });

  it("drops repeats that are not next to each other, bad rows and non-200 rows; sorts by time", () => {
    const body = JSON.stringify([
      HEADER,
      ["20230101000000", "https://x.org/h", "text/html", "200", "BBB", "10"],
      ["20210101000000", "https://x.org/h", "text/html", "200", "AAA", "10"],
      ["20220101000000", "https://x.org/h/", "text/html", "200", "AAA", "10"],
      ["20220601000000", "https://x.org/h", "text/html", "404", "CCC", "10"],
      ["2022", "https://x.org/h", "text/html", "200", "DDD", "10"],
      ["20240101000000", "https://x.org/h", "application/pdf", "200", "EEE", "-"],
    ]);
    const snaps = parseCdx(body);
    expect(snaps.map((s) => s.digest)).toEqual(["AAA", "BBB", "EEE"]);
    expect(snaps[0].timestamp).toBe("20210101000000");
    expect(snaps[2].length).toBeNull();
  });

  it("throws on an answer without the needed columns", () => {
    expect(() => parseCdx(JSON.stringify([["foo"], ["bar"]]))).toThrow(/missing/);
  });

  it("builds raw (id_) and viewable copy links and dates", () => {
    const s = { timestamp: "20240912095831", original: "https://x.org/h" };
    expect(rawCopyUrl(s)).toBe("https://web.archive.org/web/20240912095831id_/https://x.org/h");
    expect(viewCopyUrl(s)).toBe("https://web.archive.org/web/20240912095831/https://x.org/h");
    expect(timestampToDate(s.timestamp)).toBe("2024-09-12");
    expect(() => timestampToDate("2024")).toThrow();
  });
});

describe("match", () => {
  const quote = "A teacher may hold a student back from recess for discipline if the student&rsquo;s needs are met.";

  it("ignores case, spacing, line breaks, curly quotes and entities", () => {
    const text = "Rules\nA TEACHER may hold a student\n back from recess for discipline if the student’s   needs are met. More.";
    expect(quoteInPages(quote, [{ text }])).toBe(true);
    expect(matchForm("student&rsquo;s")).toBe(matchForm("student's"));
  });

  it("finds a quote that crosses a page break and a word split by a hyphen", () => {
    const pages = [{ text: "A teacher may hold a student back from re-" }, { text: "cess for discipline if the student's needs are met." }];
    expect(quoteInPages(quote, pages)).toBe(true);
  });

  it("says false when a word changed or is missing", () => {
    expect(quoteInPages(quote, [{ text: "A teacher may not hold a student back from recess for discipline if the student's needs are met." }])).toBe(false);
    expect(quoteInPages(quote, [{ text: "" }])).toBe(false);
  });

  it("does not match a word inside a longer word", () => {
    const q = "students may lose recess for fighting at school";
    expect(quoteInPages(q, [{ text: "nonstudents may lose recess for fighting at schools" }])).toBe(false);
  });

  it("knows whether a copy talks about the topic at all", () => {
    expect(mentionsTopic([{ text: "Home · Calendar · Download the handbook (PDF)" }], ["recess"])).toBe(false);
    expect(mentionsTopic([{ text: "Students may lose RECESSES for fighting." }], ["recess"])).toBe(true);
    expect(mentionsTopic([{ text: "No recessional music." }], ["recess"])).toBe(false);
    expect(() => mentionsTopic([{ text: "x" }], [])).toThrow();
  });

  it("refuses quotes too short to prove anything", () => {
    expect(() => quoteInPages("no recess", [{ text: "no recess" }])).toThrow(/too short/);
  });
});

const copy = (date: string, quotePresent: CopyCheck["quotePresent"]): CopyCheck =>
  CopyCheckSchema.parse({
    date,
    timestamp: `${date.replaceAll("-", "")}120000`,
    quotePresent,
    archiveUrl: `https://web.archive.org/web/${date.replaceAll("-", "")}120000/https://x.org/h`,
  });

describe("timeline", () => {
  const LAW = "2024-07-01";

  it("derives the law start from the card", () => {
    expect(lawStartOf({ effectiveDate: null, appliesFrom: "2024-25" })).toBe(LAW);
    expect(lawStartOf({ effectiveDate: "2025-01-01", appliesFrom: "2024-25" })).toBe("2025-01-01");
    expect(() => lawStartOf({ effectiveDate: null, appliesFrom: null })).toThrow();
  });

  it("still-there: in a copy before the law and in the newest copy", () => {
    const s = summarize([copy("2026-08-13", true), copy("2021-01-22", true), copy("2024-09-12", true), copy("2023-01-01", "unreadable")], LAW);
    expect(s.story).toBe("still-there");
    expect(s.copies).toBe(4);
    expect(s.readable).toBe(3);
    expect(s.beforeLaw).toEqual({ readable: 1, withQuote: 1 });
    expect(s.afterLaw).toEqual({ readable: 2, withQuote: 2 });
    expect(s.firstWithQuote).toBe("2021-01-22");
    expect(s.lastWithQuote).toBe("2026-08-13");
    expect(s.daysAfterLawStillThere).toBe(773);
  });

  it("removed: gone from the newest readable copy", () => {
    const s = summarize([copy("2022-01-01", true), copy("2025-01-01", false), copy("2026-01-01", "unreadable")], LAW);
    expect(s.story).toBe("removed");
    expect(s.daysAfterLawStillThere).toBeNull();
  });

  it("after-only, never-found and too-few", () => {
    expect(summarize([copy("2024-08-01", true), copy("2025-08-01", true)], LAW).story).toBe("after-only");
    expect(summarize([copy("2022-08-01", false), copy("2025-08-01", false)], LAW).story).toBe("never-found");
    expect(summarize([copy("2022-08-01", true), copy("2025-08-01", "unreadable")], LAW).story).toBe("too-few");
  });

  it("counts a copy saved on the law's first day as after the law", () => {
    const s = summarize([copy("2024-07-01", true), copy("2024-06-30", true)], LAW);
    expect(s.beforeLaw.readable).toBe(1);
    expect(s.afterLaw.readable).toBe(1);
  });

  it("ranks still-there above removed above after-only", () => {
    const a = storyScore(summarize([copy("2022-01-01", true), copy("2025-01-01", true)], LAW));
    const b = storyScore(summarize([copy("2022-01-01", true), copy("2023-01-01", true), copy("2025-01-01", false)], LAW));
    const c = storyScore(summarize([copy("2024-08-01", true), copy("2025-01-01", true)], LAW));
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
  });

  it("makes safe file names from finding ids", () => {
    expect(timelineFileName("123:abc:recess-punishment:p20")).toBe("123_abc_recess-punishment_p20.json");
  });
});

describe("sameLinkKey", () => {
  it("treats slash, ?, www and http/https spellings of one file as the same", () => {
    const k = sameLinkKey("https://www.example-district.org/docs/handbook");
    expect(sameLinkKey("https://www.example-district.org/docs/handbook/")).toBe(k);
    expect(sameLinkKey("http://example-district.org/docs/handbook/?")).toBe(k);
    expect(sameLinkKey("https://WWW.Example-District.org/docs/handbook")).toBe(k);
    expect(sameLinkKey("https://www.example-district.org/docs/handbook/pdf")).not.toBe(k);
    expect(sameLinkKey("https://www.example-district.org/docs/handbook?id=2")).not.toBe(k);
  });
});

describe("readLimited", () => {
  const streamOf = (sizes: number[]) =>
    new Response(new ReadableStream({ start(c) { for (const n of sizes) c.enqueue(new Uint8Array(n)); c.close(); } }));

  it("reads a body under the cap", async () => {
    expect((await readLimited(streamOf([10, 20]), 100))?.length).toBe(30);
  });

  it("stops at the cap even with no Content-Length", async () => {
    expect(await readLimited(streamOf([60, 60, 60]), 100)).toBeNull();
  });
});
