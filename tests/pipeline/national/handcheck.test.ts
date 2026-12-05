import { describe, expect, it } from "vitest";
import { selectHandcheck } from "@/pipeline/national/handcheck";

describe("national handcheck sample", () => {
  it("selects a reproducible fixed-size sample from yes and no districts", () => {
    const sample = Array.from({ length: 80 }, (_, index) => ({ leaid: String(index).padStart(7, "0"), stratum: "West-rural", reserve: false }));
    const crawl = sample.map((row) => ({ ...row, status: "read", documents: [{ title: "Handbook", url: "https://example.invalid/handbook.pdf", pages: [{ page: 1, text: "Recess" }] }] }));
    const readings = sample.map((row, index) => ({ key: row.leaid, leaid: row.leaid, verdict: index < 40 ? "yes" as const : "no" as const }));
    const candidates = readings.map((row) => ({ key: row.key, leaid: row.leaid }));
    const first = selectHandcheck(sample, crawl, candidates, readings, 10, "fixed-seed");
    expect(selectHandcheck(sample, crawl, candidates, readings, 10, "fixed-seed")).toEqual(first);
    expect(first.filter((row) => row.expected === "yes")).toHaveLength(10);
    expect(first.filter((row) => row.expected === "no")).toHaveLength(10);
    expect(new Set(first.map((row) => row.leaid)).size).toBe(20);
  });

  it("does not count a readable district with no reader answers as a no", () => {
    const sample = [{ leaid: "0000001", stratum: "West-rural", reserve: false }];
    const crawl = [{ leaid: "0000001", status: "read", documents: [] }];
    const candidates = [{ leaid: "0000001", key: "k1" }];
    expect(selectHandcheck(sample, crawl, candidates, [])).toEqual([]);
  });

  it("does not sample a no until every passage has been read", () => {
    const sample = [{ leaid: "0000001", stratum: "West-rural", reserve: false }];
    const crawl = [{ leaid: "0000001", status: "read", documents: [] }];
    const candidates = [{ leaid: "0000001", key: "k1" }, { leaid: "0000001", key: "k2" }];
    const readings = [{ key: "k1", leaid: "0000001", verdict: "no" as const }];
    expect(selectHandcheck(sample, crawl, candidates, readings)).toEqual([]);
  });

  it("ignores stale results from an older passage version", () => {
    const sample = [{ leaid: "0000001", stratum: "West-rural", reserve: false }];
    const crawl = [{ leaid: "0000001", status: "read", documents: [] }];
    const candidates = [{ leaid: "0000001", key: "current" }];
    const readings = [
      { key: "current", leaid: "0000001", verdict: "no" as const },
      { key: "stale", leaid: "0000001", verdict: "yes" as const },
    ];
    expect(selectHandcheck(sample, crawl, candidates, readings, 1)).toMatchObject([{ expected: "no" }]);
  });

  it("does not put a yes/unclear district in a definite yes handcheck group", () => {
    const sample = [{ leaid: "0000001", stratum: "West-rural", reserve: false }];
    const crawl = [{ leaid: "0000001", status: "read", documents: [] }];
    const candidates = [{ leaid: "0000001", key: "yes" }, { leaid: "0000001", key: "unclear" }];
    const readings = [
      { key: "yes", leaid: "0000001", verdict: "yes" as const },
      { key: "unclear", leaid: "0000001", verdict: "unclear" as const },
    ];
    expect(selectHandcheck(sample, crawl, candidates, readings)).toEqual([]);
  });

  it("does not reuse a reader row attached to a different district", () => {
    const sample = [{ leaid: "0000001", stratum: "West-rural", reserve: false }];
    const crawl = [{ leaid: "0000001", status: "read", documents: [] }];
    const candidates = [{ leaid: "0000001", key: "same-key" }];
    const readings = [{ key: "same-key", leaid: "0000002", verdict: "yes" as const }];
    expect(selectHandcheck(sample, crawl, candidates, readings)).toEqual([]);
  });
});
