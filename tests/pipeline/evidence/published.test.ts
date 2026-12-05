import { describe, expect, it } from "vitest";
import { currentPublishedFindings, type FindingForEvidence } from "@/pipeline/evidence/published";

const finding = (id: string, ruleId: string, level = "clear"): FindingForEvidence => ({
  id,
  cds: "012345678901234",
  docId: `doc-${id}`,
  ruleId,
  level,
  quote: "Made-up handbook wording.",
  page: 1,
  sourceUrl: "https://example.org/handbook.pdf",
});

describe("evidence source findings", () => {
  it("keeps only current clear or possible findings from published school results", () => {
    const selected = currentPublishedFindings([
      { findings: [finding("published-clear", "on-rule"), finding("published-possible", "on-rule", "possible")] },
      { findings: [finding("draft", "draft-rule"), finding("none", "on-rule", "none")] },
    ], new Set(["on-rule"]));
    expect(selected.map((item) => item.id)).toEqual(["published-clear", "published-possible"]);
  });

  it("deduplicates copied rows by their currently published finding id", () => {
    const copied = finding("same-id", "on-rule");
    expect(currentPublishedFindings([{ findings: [copied] }, { findings: [{ ...copied, formerIds: ["old-id"] }] }], new Set(["on-rule"]))).toHaveLength(1);
  });
});
