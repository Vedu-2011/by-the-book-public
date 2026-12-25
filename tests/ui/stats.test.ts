import { mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadAllResults } from "@/lib/ui/data";
import { countHeadline, headlineFor, unlinkedHandbooks } from "@/lib/ui/stats";
import { formatDate, t, tCount } from "@/lib/ui/i18n";

const originalPublicData = process.env.BTB_PUBLIC_DATA;
let sampleRoot: string;

beforeAll(async () => {
  sampleRoot = await mkdtemp(join(tmpdir(), "bythebook-stats-"));
  await symlink(join(process.cwd(), "public-data/sample"), join(sampleRoot, "sample"), "dir");
  process.env.BTB_PUBLIC_DATA = sampleRoot;
});

afterAll(async () => {
  if (originalPublicData === undefined) delete process.env.BTB_PUBLIC_DATA;
  else process.env.BTB_PUBLIC_DATA = originalPublicData;
  await rm(sampleRoot, { recursive: true, force: true });
});

describe("headline counts", () => {
  it("counts the sample handbooks by code", () => {
    // Sample: 4 readable handbooks (one is scanned, one school has none);
    // 1 open clear finding; 1 fixed; the "possible" one is not counted.
    expect(countHeadline(loadAllResults())).toEqual({
      handbooksRead: 4,
      handbooksWithConflict: 1,
      handbooksFixed: 1,
    });
  });

  it("counts a district handbook once, even if many schools share it", () => {
    const [one] = loadAllResults().filter((r) => r.state === "findings" && r.findings[0]?.level === "clear");
    const copies = [one, { ...one, cds: "99999999999999" }];
    expect(countHeadline(copies).handbooksWithConflict).toBe(1);
  });
});

describe("messages", () => {
  it("fills values and picks plural forms", () => {
    expect(tCount("home.read", 1)).toBe("I pulled the text from 1 school document.");
    expect(tCount("home.read", 6)).toBe("I pulled the text from 6 school documents.");
    expect(t("school.page", { page: 9 })).toBe("Page 9");
  });

  it("throws on a missing key", () => {
    expect(() => t("nope.missing")).toThrow();
  });

  it("formats bare dates without shifting the day", () => {
    expect(formatDate("2026-09-02")).toBe("Sep 2, 2026");
    expect(formatDate("2026-11-20T17:00:00Z")).toBe("Nov 20, 2026");
  });
});

describe("one set of headline numbers", () => {
  const index = {
    dataDate: "2026-11-25",
    generatedAt: "2026-11-25T23:27:45.540Z",
    benchmarked: false,
    aiSpendUsd: 0.19,
    counts: { schools: 1331, handbooksRead: 280, handbooksWithConflict: 26, handbooksFixed: 0 },
  };

  it("uses index.json's counts when it exists (even if the results files count fewer)", () => {
    const results = loadAllResults();
    expect(headlineFor(index, results)).toEqual({ handbooksRead: 280, handbooksWithConflict: 26, handbooksFixed: 0 });
  });

  it("counts from the results files when there is no index.json (sample data)", () => {
    const results = loadAllResults();
    expect(headlineFor(null, results)).toEqual(countHeadline(results));
  });

  it("says how many counted handbooks no school links to (the map can't show those)", () => {
    const results = loadAllResults();
    const fromResults = countHeadline(results).handbooksRead;
    expect(unlinkedHandbooks({ ...index.counts, handbooksRead: fromResults + 3 }, results)).toBe(3);
    expect(unlinkedHandbooks(countHeadline(results), results)).toBe(0);
  });
});
