import { describe, expect, it } from "vitest";
import { buildHandbookFamilies, fiveGramHashes } from "@/pipeline/reuse/handbooks";
import type { ReuseDocumentMeta, ReusePage } from "@/pipeline/reuse/sentences";

describe("whole-handbook reuse families", () => {
  it("hashes identical five-word runs the same at different positions", () => {
    const hashes = fiveGramHashes(["a", "b", "c", "d", "e", "unrelated", "a", "b", "c", "d", "e"]);
    expect(hashes[0]).toBe(hashes[6]);
  });

  it("finds long exact stretches with a scalable five-word MinHash shortlist", () => {
    const shared = Array.from({ length: 170 }, (_, index) => `commonword${index}`).join(" ");
    const docs = new Map<string, ReuseDocumentMeta>([
      ["a", { docId: "a", title: "A", schoolYear: "2023-24", districtCds: "D1", district: "One", schools: [{ cds: "S1", name: "School 1", districtCds: "D1", district: "One" }] }],
      ["b", { docId: "b", title: "B", schoolYear: "2024-25", districtCds: "D2", district: "Two", schools: [{ cds: "S2", name: "School 2", districtCds: "D2", district: "Two" }] }],
    ]);
    const pages: Record<string, ReusePage[]> = { a: [{ docId: "a", page: 4, text: `Beginning. ${shared}. Ending.` }], b: [{ docId: "b", page: 8, text: `Intro. An unrelated preface contains different words and shifts the shared text offset. ${shared}. Outro.` }] };
    const result = buildHandbookFamilies({ documents: docs, docIds: ["a", "b"], readPages: (id) => pages[id] });
    expect(result.families).toHaveLength(1);
    expect(result.families[0].kind).toBe("cross-district");
    expect(result.families[0].sharedStretches[0].longestWords).toBeGreaterThanOrEqual(140);
    expect(result.families[0].sharedStretches[0].sharedText).toContain("commonword0");
  });
});
