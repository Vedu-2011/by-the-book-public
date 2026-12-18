// The shading math for /map.
import { describe, expect, it } from "vitest";
import counties from "@/lib/ui/geo/ca-counties.json";
import type { Doc, Finding, School, SchoolResult } from "@/lib/schema";
import { bucketFor, countyKey, countyStats } from "@/lib/ui/map";
import { currentFamilyByDocId } from "@/lib/ui/families";
import { loadAllResults, loadIndex } from "@/lib/ui/data";

function school(cds: string, county: string): School {
  return { cds, name: `School ${cds} (sample)`, district: "D (sample)", districtCds: "9900001", county, city: "X", gradeLow: "K", gradeHigh: "5", charter: false, website: null, lat: null, lng: null };
}
function doc(id: string, textStatus: Doc["textStatus"] = "ok"): Doc {
  return { id, cds: null, districtCds: "9900001", scope: "district", url: "https://example.org/h.pdf", title: "H", schoolYear: "2025-26", fetchedAt: "2026-11-20", kind: "pdf", pages: 10, textStatus, lang: "en" };
}
function finding(cds: string, docId: string, level: Finding["level"], status: Finding["status"] = "open"): Finding {
  return {
    id: `${cds}-${docId}-${level}`, cds, docId, ruleId: "recess-punishment", level, quote: "q", page: 1,
    sourceUrl: "https://example.org/h.pdf", schoolYear: "2025-26",
    checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true },
    humanChecked: false, firstSeen: "2026-11-20", lastSeen: "2026-11-20", status,
  };
}
function result(cds: string, docs: Doc[], findings: Finding[]): SchoolResult {
  return { cds, state: findings.length ? "findings" : "none_found", findings, docs, checkedAt: "2026-11-20" };
}

describe("map shading", () => {
  it("buckets shares, and keeps 'not read' (null) apart from zero", () => {
    expect(bucketFor(null)).toBeNull();
    expect(bucketFor(0)).toBe(0);
    expect(bucketFor(0.05)).toBe(1);
    expect(bucketFor(0.1)).toBe(1);
    expect(bucketFor(0.2)).toBe(2);
    expect(bucketFor(0.5)).toBe(3);
    expect(bucketFor(0.51)).toBe(4);
    expect(bucketFor(1)).toBe(4);
  });

  it("counts handbooks, not schools: one district file shared by 3 schools counts once", () => {
    const schools = ["1", "2", "3"].map((n) => school(`9900001010000${n}`, "Alameda"));
    const shared = doc("aaaaaaaaaaaaaaaa");
    const results = schools.map((s) => result(s.cds, [shared], [finding(s.cds, shared.id, "clear")]));
    const a = countyStats(schools, results).get("alameda")!;
    expect(a).toMatchObject({ schools: 3, schoolsChecked: 3, handbooksRead: 1, handbooksWithClear: 1, share: 1, bucket: 4 });
  });

  it("only clear, open findings on readable handbooks count; possible, fixed and hidden do not", () => {
    const s = [school("99000010100001", "Kern"), school("99000010100002", "Kern"), school("99000010100003", "Kern"), school("99000010100004", "Kern")];
    const results = [
      result(s[0].cds, [doc("1111111111111111")], [finding(s[0].cds, "1111111111111111", "clear")]),
      result(s[1].cds, [doc("2222222222222222")], [finding(s[1].cds, "2222222222222222", "possible")]),
      result(s[2].cds, [doc("3333333333333333")], [finding(s[2].cds, "3333333333333333", "clear", "fixed"), finding(s[2].cds, "3333333333333333", "clear", "hidden")]),
      result(s[3].cds, [doc("4444444444444444", "scanned")], []),
    ];
    const kern = countyStats(s, results).get("kern")!;
    expect(kern.handbooksRead).toBe(3);
    expect(kern.handbooksWithClear).toBe(1);
    expect(kern.share).toBeCloseTo(1 / 3);
    expect(kern.bucket).toBe(3);
  });

  it("a county with schools but no readable handbook is 'not read yet', not zero", () => {
    const s = [school("99000010100001", "Inyo"), school("99000010100002", "Mono")];
    const stats = countyStats(s, [result(s[1].cds, [doc("5555555555555555", "scanned")], [])]);
    expect(stats.get("inyo")).toMatchObject({ schools: 1, schoolsChecked: 0, share: null, bucket: null });
    expect(stats.get("mono")).toMatchObject({ schoolsChecked: 1, handbooksRead: 0, share: null, bucket: null });
  });

  it("read with nothing clear is a real zero", () => {
    const s = [school("99000010100001", "Napa")];
    expect(countyStats(s, [result(s[0].cds, [doc("6666666666666666")], [])]).get("napa")).toMatchObject({ share: 0, bucket: 0 });
  });

  it("matches county names however the school file writes them, and every map county has a key", () => {
    expect(countyKey("Los Angeles County")).toBe("los angeles");
    expect(countyKey("  San  Luis Obispo ")).toBe("san luis obispo");
    expect(counties.counties).toHaveLength(58);
    expect(new Set(counties.counties.map((c) => countyKey(c.name))).size).toBe(58);
  });

  it("counts current handbook families like the home page: the clear total equals the home page's", () => {
    const results = loadAllResults();
    const family = currentFamilyByDocId(results);
    const on = new Set(["recess-punishment", "defiance-suspension"]);
    const clear = new Set(
      results.flatMap((r) =>
        r.findings
          .filter((f) => f.level === "clear" && f.status === "open" && on.has(f.ruleId) && family.has(f.docId))
          .map((f) => family.get(f.docId)!),
      ),
    );
    expect(clear.size).toBe(loadIndex()!.counts.handbooksWithConflict);
  });
});

describe("handbook families ignore the scope label (cfb-scope, Dec 5)", () => {
  it("an older 'district'-labelled edition and a newer 'school'-labelled one of the same handbook stay one family", () => {
    const cds = "99000010100001";
    const older = { ...doc("aaaa000000000001"), title: "Sample Student Handbook", url: "https://example.org/Sample-Handbook-2024-25.pdf", schoolYear: "2024-25" };
    const newer = { ...doc("aaaa000000000002"), title: "Sample Student Handbook", url: "https://example.org/Sample-Handbook-2025-26.pdf", schoolYear: "2025-26", scope: "school" as const, cds };
    const families = currentFamilyByDocId([result(cds, [older, newer], [])]);
    expect([...families.keys()]).toEqual([newer.id]); // only the newest edition counts
  });
});
