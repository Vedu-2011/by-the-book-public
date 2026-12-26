// The 11 copies of one possible finding taken down on Dec 25, 2026 (docs/law-audit/hidden-findings-135.json):
// gone from every published file, still on the record, and each school page now says it isn't the handbook.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { SchoolResult } from "@/lib/schema";
import { schoolClaim } from "@/lib/ui/document-kind";
import { DATA_CHANGELOG } from "@/research/dataset/changelog";
import { DATASET_VERSION } from "@/research/dataset/rows";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const record = JSON.parse(read("docs/law-audit/hidden-findings-135.json")) as { hidden: { id: string; reason: string; quote: string }[] };
const ids = record.hidden.map((h) => h.id);
const schools = ids.map((id) => id.split(":")[0]);

describe("the child-care booklet finding that was taken down", () => {
  it("keeps a record of all 11 copies with the reason", () => {
    expect(new Set(schools).size).toBe(11);
    for (const h of record.hidden) {
      expect(h.reason.length).toBeGreaterThan(20);
      expect(h.quote.length).toBeGreaterThan(20);
    }
  });

  it.each(["public-data/live/finding-ids.json", "public-data/research/findings.csv", "public-data/research/findings-ca.json", "public/evidence/index.json"])(
    "is not in %s", (file) => {
      const text = read(file);
      expect(ids.filter((id) => text.includes(id))).toEqual([]);
    });

  it.each(schools)("school %s shows no finding and is not said to have a handbook we read", (cds) => {
    const result = JSON.parse(read(`public-data/live/results/${cds}.json`)) as SchoolResult;
    expect(result.findings).toEqual([]);
    expect(result.state).toBe("none_found");
    expect(schoolClaim(result)).toBe("other_document");
  });

  it("is in the public changelog, in both languages", () => {
    const entry = DATA_CHANGELOG.find((e) => e.version === "1.2.3");
    expect(DATASET_VERSION).toBe(DATA_CHANGELOG[0].version);
    expect(entry?.en.join(" ")).toContain("child-care program");
    expect(entry?.es.join(" ")).toContain("cuidado infantil");
  });
});
