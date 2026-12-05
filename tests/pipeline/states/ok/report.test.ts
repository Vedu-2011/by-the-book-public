import { describe, expect, it } from "vitest";
import type { Doc } from "@/lib/schema";
import type { DocLink } from "@/pipeline/fetch/run";
import { countOkPickedFiles } from "@/pipeline/states/ok/report";

const doc = (id: string, textStatus: Doc["textStatus"]): Doc => ({
  id, cds: null, districtCds: "01-C019", scope: "district", url: `https://example.test/${id}.pdf`, title: "Handbook",
  schoolYear: null, fetchedAt: "2026-11-27", kind: "pdf", pages: 1, textStatus, lang: "en",
});
const link = (docId: string): DocLink => ({ docId, scope: "district", cds: [], districtCds: "01-C019", site: "https://example.test/", url: `https://example.test/${docId}.pdf` });

describe("countOkPickedFiles", () => {
  it("counts unique linked documents, taking the newest status per id", () => {
    expect(countOkPickedFiles([doc("a", "failed"), doc("a", "ok"), doc("b", "scanned")], [link("a"), link("a"), link("b")]))
      .toEqual({ picked: 2, ok: 1, scanned: 1, failed: 0 });
  });
});
