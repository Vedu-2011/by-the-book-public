import { describe, expect, it } from "vitest";
import type { Doc } from "@/lib/schema";
import type { DocLink } from "@/pipeline/fetch/run";
import { countPickedFiles, estimateCost } from "@/pipeline/states/il/report";

const doc = (id: string, textStatus: Doc["textStatus"]): Doc => ({
  id,
  cds: null,
  districtCds: "01001001026",
  scope: "district",
  url: `https://example.test/${id}.pdf`,
  title: "Handbook",
  schoolYear: null,
  fetchedAt: "2026-11-26",
  kind: "pdf",
  pages: 3,
  textStatus,
  lang: "en",
});
const link = (docId: string): DocLink => ({ docId, scope: "district", cds: [], districtCds: "01001001026", site: "https://example.test/", url: `https://example.test/${docId}.pdf` });

describe("countPickedFiles", () => {
  it("counts only picked files, once each, using the newest line per id", () => {
    const docs = [doc("aaaaaaaaaaaaaaaa", "failed"), doc("aaaaaaaaaaaaaaaa", "ok"), doc("bbbbbbbbbbbbbbbb", "scanned"), doc("cccccccccccccccc", "ok")];
    const links = [link("aaaaaaaaaaaaaaaa"), link("aaaaaaaaaaaaaaaa"), link("bbbbbbbbbbbbbbbb")];
    expect(countPickedFiles(docs, links)).toEqual({ picked: 2, ok: 1, scanned: 1, failed: 0 });
  });
});

describe("estimateCost", () => {
  it("uses $0.0011 per readable file", () => {
    expect(estimateCost(0)).toBe(0);
    expect(estimateCost(1000)).toBe(1.1);
    expect(estimateCost(3)).toBe(0.0033);
  });
});
