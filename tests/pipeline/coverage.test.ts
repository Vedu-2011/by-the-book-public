import { describe, expect, it } from "vitest";
import type { Doc, School } from "@/lib/schema";
import { computeCoverage, coverageTable, totals, type CoverageInput } from "@/pipeline/coverage";
import type { SiteRecord } from "@/pipeline/find/run";

// Made-up county 99. Each school is built to land in one bucket.
const D = "99000010000000";
const school = (n: number, over: Partial<School> = {}): School => ({
  cds: `9900001000000${n}`, name: `Test School ${n}`, district: "Madeup Unified", districtCds: D, county: "Madeup",
  city: "Faketown", gradeLow: "K", gradeHigh: "5", charter: false, website: `https://s${n}.example.org/`, lat: null, lng: null,
  ...over,
});
const doc = (id: string, status: Doc["textStatus"]): Doc => ({
  id, cds: null, districtCds: D, scope: "school", url: `https://x.example.org/${id}.pdf`, title: "Handbook",
  schoolYear: null, fetchedAt: "2026-11-25T00:00:00Z", kind: "pdf", pages: 3, textStatus: status, lang: "en",
});
const site = (scope: "school" | "district", url: string, cds: string[], status: SiteRecord["result"]["status"]): SiteRecord => ({
  url, scope, cds, districtCds: D, siteKey: url,
  result: { startUrl: url, finalUrl: url, siteKey: url, status, detail: null, pagesVisited: 0, sitemapUrls: 0, candidates: [], crawledAt: "2026-11-25T00:00:00Z" },
});

const schools = [
  school(1), // own handbook readable
  school(2), // only the district's readable
  school(3, { charter: true }), // charter: no district file; own site blocked → blocked
  school(4, { website: null, charter: true }), // charter, no website → none
  school(5, { county: "Otherplace" }), // own file scanned, district readable → district wins over scanned
  school(6, { charter: true }), // own file scanned → scanned
];

const input: CoverageInput = {
  schools,
  sites: [
    site("district", "https://d.example.org/", [], "ok"),
    site("school", "https://s1.example.org/", [schools[0].cds], "ok"),
    site("school", "https://s3.example.org/", [schools[2].cds], "blocked"),
  ],
  candidates: [
    { scope: "school", cds: [schools[0].cds], districtCds: D, site: "https://s1.example.org/", rank: 1, url: "u-own", text: "", kind: "pdf", score: 9, reasons: [], foundOn: "" },
    { scope: "district", cds: [], districtCds: D, site: "https://d.example.org/", rank: 1, url: "u-dist", text: "", kind: "pdf", score: 9, reasons: [], foundOn: "" },
    { scope: "school", cds: [schools[4].cds, schools[5].cds], districtCds: D, site: "https://s5.example.org/", rank: 1, url: "u-scan", text: "", kind: "pdf", score: 9, reasons: [], foundOn: "" },
  ],
  ledger: [],
  docs: [doc("aaaaaaaaaaaaaaaa", "ok"), doc("bbbbbbbbbbbbbbbb", "ok"), doc("cccccccccccccccc", "scanned")],
  links: [
    { docId: "aaaaaaaaaaaaaaaa", scope: "school", cds: [schools[0].cds], districtCds: D, site: "s1", url: "u-own" },
    { docId: "bbbbbbbbbbbbbbbb", scope: "district", cds: [], districtCds: D, site: "d", url: "u-dist" },
    { docId: "cccccccccccccccc", scope: "school", cds: [schools[4].cds, schools[5].cds], districtCds: D, site: "s5", url: "u-scan" },
  ],
};

describe("coverage", () => {
  const { coverage, buckets } = computeCoverage(input, new Date("2026-11-25T12:00:00Z"));

  it("puts each school in exactly one bucket", () => {
    expect(schools.map((s) => buckets.get(s.cds))).toEqual([
      "readableSchool", "readableDistrict", "blocked", "none", "readableDistrict", "scanned",
    ]);
  });

  it("counts per county, and the buckets add up to tried", () => {
    const madeup = coverage.counties.find((c) => c.county === "Madeup")!;
    expect(madeup).toEqual({
      county: "Madeup", tried: 5, withCandidate: 3, readableSchool: 1, readableDistrict: 1, scanned: 1, none: 1, blocked: 1,
    });
    for (const c of coverage.counties) {
      expect(c.readableSchool + c.readableDistrict + c.scanned + c.blocked + c.none).toBe(c.tried);
    }
    expect(totals(coverage).tried).toBe(6);
  });

  it("renders a table with a total row", () => {
    const t = coverageTable(coverage);
    expect(t).toContain("| Madeup | 5 | 3 | 1 | 1 | 1 | 1 | 1 |");
    expect(t).toContain("| **Total** | **6** |");
  });
});
