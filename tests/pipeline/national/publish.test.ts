import { describe, expect, it } from "vitest";
import { assertCompleteCrawl, assertCompleteReadings, buildNationalReport } from "@/pipeline/national/publish";

describe("national public estimate", () => {
  it("refuses to publish until every selected district has one crawl result", () => {
    const sample = [
      { leaid: "a", stratum: "West-town", weight: 1, reserve: false },
      { leaid: "r", stratum: "West-town", weight: 1, reserve: true },
    ];
    expect(() => assertCompleteCrawl(sample, [])).toThrow(/1 selected districts/);
    expect(() => assertCompleteCrawl(sample, [{ leaid: "a", status: "read" }, { leaid: "a", status: "read" }])).toThrow(/Duplicate/);
    expect(() => assertCompleteCrawl(sample, [{ leaid: "a", status: "read" }])).not.toThrow();
  });

  it("requires an answer for each exact shortlisted passage key", () => {
    const candidates = [{ leaid: "a", key: "k1" }, { leaid: "b", key: "k2" }];
    expect(() => assertCompleteReadings(candidates, [{ key: "k1", leaid: "a", verdict: "yes" }])).toThrow(/1 shortlisted passages/);
    expect(() => assertCompleteReadings(candidates, [{ key: "k1", leaid: "a", verdict: "yes" }, { key: "k2", leaid: "b", verdict: "no" }])).not.toThrow();
    expect(() => assertCompleteReadings(candidates, [{ key: "k1", leaid: "b", verdict: "yes" }, { key: "k2", leaid: "b", verdict: "no" }])).toThrow(/belongs to b, not current district a/);
    expect(() => assertCompleteReadings(candidates, [{ key: "k1", leaid: "a", verdict: "yes" }, { key: "k1", leaid: "a", verdict: "yes" }])).toThrow(/Duplicate national reader/);
    expect(() => assertCompleteReadings(candidates, [{ key: "k1", leaid: "a", verdict: "yes" }, { key: "k2", leaid: "b", verdict: "no" }, { key: "stale", leaid: "b", verdict: "no" }])).not.toThrow();
  });

  it("reports weighted estimate and readable coverage by region and locale", () => {
    const sample = [
      { leaid: "a", stratum: "Northeast-city", weight: 2, reserve: false },
      { leaid: "b", stratum: "South-rural", weight: 8, reserve: false },
      { leaid: "r", stratum: "South-rural", weight: 8, reserve: true },
    ];
    const frame = [
      ...Array.from({ length: 2 }, (_, i) => ({ leaid: `n${i}`, stratum: "Northeast-city", weight: 1, reserve: false })),
      ...Array.from({ length: 8 }, (_, i) => ({ leaid: `s${i}`, stratum: "South-rural", weight: 1, reserve: false })),
    ];
    const report = buildNationalReport(
      sample, frame,
      [{ leaid: "a", status: "read", documents: [{ url: "a.pdf" }] }, { leaid: "b", status: "read", documents: [{ url: "b.pdf" }, { url: "b2.pdf" }] }],
      [{ leaid: "a", key: "ka" }, { leaid: "b", key: "kb" }],
      [{ key: "ka", leaid: "a", verdict: "yes" }, { key: "kb", leaid: "b", verdict: "no" }],
    );
    expect(report.overall).toMatchObject({ percent: 20, readable: 2, labeled: 2, unlabeled: 0 });
    expect(report.byRegion.Northeast).toMatchObject({ percent: 100, readable: 1 });
    expect(report.byRegion.South).toMatchObject({ percent: 0, readable: 1 });
    expect(report.byLocale.city.readable).toBe(1);
    expect(report.byLocale.rural.readable).toBe(1);
    expect(report.readableDocuments).toBe(3);
  });

  it("keeps an unreadable model result out of the estimate instead of guessing no", () => {
    const report = buildNationalReport(
      [{ leaid: "a", stratum: "West-town", weight: 1, reserve: false }],
      [{ leaid: "a", stratum: "West-town", weight: 1, reserve: false }],
      [{ leaid: "a", status: "read" }],
      [{ leaid: "a", key: "ka" }],
      [{ key: "ka", leaid: "a", verdict: "unclear" }],
    );
    expect(report.overall).toMatchObject({ percent: null, readable: 1, unlabeled: 1, labeled: 0, readerUnclear: 1, screenMiss: 0 });
  });

  it("keeps a district yes when one passage is yes and another is unclear", () => {
    const report = buildNationalReport(
      [{ leaid: "a", stratum: "West-town", weight: 1, reserve: false }],
      [{ leaid: "a", stratum: "West-town", weight: 1, reserve: false }],
      [{ leaid: "a", status: "read" }],
      [{ leaid: "a", key: "ka" }, { leaid: "a", key: "kb" }],
      [{ key: "ka", leaid: "a", verdict: "yes" }, { key: "kb", leaid: "a", verdict: "unclear" }],
    );
    expect(report.overall).toMatchObject({ percent: 100, readable: 1, unlabeled: 0 });
  });

  it("does not apply a current passage answer to a different district", () => {
    const report = buildNationalReport(
      [{ leaid: "a", stratum: "West-town", weight: 1, reserve: false }],
      [{ leaid: "a", stratum: "West-town", weight: 1, reserve: false }],
      [{ leaid: "a", status: "read" }],
      [{ leaid: "a", key: "ka" }],
      [{ key: "ka", leaid: "other", verdict: "yes" }],
    );
    expect(report.overall).toMatchObject({ percent: null, unlabeled: 1, labeled: 0 });
  });

  it("keeps a district unlabeled when no and unclear passage readings are mixed", () => {
    const report = buildNationalReport(
      [{ leaid: "a", stratum: "West-town", weight: 1, reserve: false }],
      [{ leaid: "a", stratum: "West-town", weight: 1, reserve: false }],
      [{ leaid: "a", status: "read" }],
      [{ leaid: "a", key: "ka" }, { leaid: "a", key: "kb" }],
      [{ key: "ka", leaid: "a", verdict: "no" }, { key: "kb", leaid: "a", verdict: "unclear" }],
    );
    expect(report.overall).toMatchObject({ percent: null, readable: 1, unlabeled: 1 });
  });

  it("keeps readable handbooks with no shortlisted passage unlabeled and shows their full range", () => {
    const report = buildNationalReport(
      [
        { leaid: "a", stratum: "West-town", weight: 1, reserve: false },
        { leaid: "b", stratum: "West-town", weight: 1, reserve: false },
      ],
      [{ leaid: "a", stratum: "West-town", weight: 1, reserve: false }, { leaid: "b", stratum: "West-town", weight: 1, reserve: false }],
      [{ leaid: "a", status: "read" }, { leaid: "b", status: "read" }],
      [{ leaid: "a", key: "ka" }],
      [{ key: "ka", leaid: "a", verdict: "yes" }],
    );
    expect(report.overall).toMatchObject({ labeled: 1, readable: 2, unlabeled: 1, screenMiss: 1, readerUnclear: 0, allReadableNoPercent: 50, allReadableYesPercent: 100 });
  });
});
