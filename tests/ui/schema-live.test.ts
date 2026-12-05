import { describe, expect, it } from "vitest";
import { CoverageSchema, PublicIndexSchema } from "@/lib/schema";

const index = {
  dataDate: "2026-12-01",
  generatedAt: "2026-12-01T10:00:00.000Z",
  benchmarked: false,
  aiSpendUsd: 0.42,
  counts: { schools: 10, handbooksRead: 4, handbooksWithConflict: 1, handbooksFixed: 0 },
};

const coverage = {
  generatedAt: "2026-12-01T10:00:00.000Z",
  counties: [
    { county: "Sample", tried: 9, withCandidate: 6, readableSchool: 3, readableDistrict: 2, scanned: 1, none: 3, blocked: 0 },
  ],
};

describe("contracts for files other lanes publish", () => {
  it("accepts a well-formed index.json", () => {
    expect(PublicIndexSchema.parse(index).benchmarked).toBe(false);
  });

  it("rejects an index.json with a misspelled or missing field", () => {
    expect(() => PublicIndexSchema.parse({ ...index, benchmarkd: true })).toThrow();
    const missing = Object.fromEntries(Object.entries(index).filter(([k]) => k !== "aiSpendUsd"));
    expect(() => PublicIndexSchema.parse(missing)).toThrow();
    expect(() => PublicIndexSchema.parse({ ...index, counts: { ...index.counts, schools: 1.5 } })).toThrow();
    expect(() => PublicIndexSchema.parse({ ...index, dataDate: "Dec 1" })).toThrow();
    expect(() => PublicIndexSchema.parse({ ...index, dataDate: "2026-02-31" })).toThrow();
    expect(PublicIndexSchema.parse({ ...index, dataDate: "2028-02-29" }).dataDate).toBe("2028-02-29");
  });

  it("accepts a well-formed coverage.json and rejects negative or unknown fields", () => {
    expect(CoverageSchema.parse(coverage).counties).toHaveLength(1);
    const row = coverage.counties[0];
    expect(() => CoverageSchema.parse({ ...coverage, counties: [{ ...row, tried: -1 }] })).toThrow();
    expect(() => CoverageSchema.parse({ ...coverage, counties: [{ ...row, extra: 1 }] })).toThrow();
  });
});
