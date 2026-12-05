import { describe, expect, it } from "vitest";
import { buildCtBlindRows, type CtCensusCandidate } from "@/pipeline/states/ct/census";

const candidate = (passageId: string, docId: string, page: number, prediction: CtCensusCandidate["prediction"], text = `Passage ${passageId}`): CtCensusCandidate => ({
  passageId, docId, page, prediction, text, handbookLink: `https://example.test/${docId}.pdf`,
});

describe("Connecticut blind census sampling", () => {
  it("keeps every clear passage and samples three other pages with fixed shuffled IDs", () => {
    const input = [
      candidate("clear-a", "doc-a", 3, "clear"),
      candidate("possible-same-page", "doc-a", 3, "possible"),
      candidate("none-a", "doc-b", 4, "none"),
      candidate("possible-b", "doc-c", 2, "possible"),
      candidate("none-b", "doc-d", 8, "none"),
      candidate("none-c", "doc-e", 12, "none"),
      candidate("none-d", "doc-f", 1, "none"),
    ];
    const first = buildCtBlindRows(input, 190731);
    const second = buildCtBlindRows(input, 190731);
    expect(first).toEqual(second);
    expect(first).toHaveLength(4);
    expect(first.map((row) => row.text)).toContain("Passage clear-a");
    expect(first.map((row) => row.text)).not.toContain("Passage possible-same-page");
    expect(first.every((row) => !("prediction" in row) && !("passageId" in row))).toBe(true);
  });

  it("omits passages with contact details and requires a clear passage", () => {
    expect(() => buildCtBlindRows([candidate("contact", "doc-a", 1, "none", "Call (203) 555-0184")])).toThrow(/requires at least one clear/);
    const rows = buildCtBlindRows([
      candidate("clear", "doc-a", 1, "clear"),
      candidate("email", "doc-b", 2, "none", "Contact principal@example.test for more information."),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].text).not.toContain("principal@example.test");
  });
});
