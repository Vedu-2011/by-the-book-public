import { describe, expect, it } from "vitest";
import { buildSentenceFamilies, type ReuseDocumentMeta, type ReuseSource } from "@/pipeline/reuse/sentences";

const doc = (docId: string, districtCds: string): ReuseDocumentMeta => ({ docId, title: `Handbook ${docId}`, schoolYear: "2025-26", districtCds, district: `District ${districtCds}`, schools: [] });
const source = (docId: string, quote: string, id = `f-${docId}`): ReuseSource => ({ id, kind: "finding", docId, page: 1, ruleId: "recess-punishment", level: "clear", schoolYear: "2025-26", quote });

describe("buildSentenceFamilies", () => {
  it("finds exact and close variants in saved page text and keeps each member's wording", () => {
    const quote = "Teachers may restrict recess when a student is an immediate threat to their own or another pupil's safety.";
    const variant = "Staff may restrict recess when a student is an immediate threat to their own or another student's safety.";
    const families = buildSentenceFamilies({
      sources: [source("doc-a", quote)],
      documents: new Map([["doc-a", doc("doc-a", "district-a")], ["doc-b", doc("doc-b", "district-b")]]),
      pages: [
        { docId: "doc-a", page: 1, text: quote },
        { docId: "doc-b", page: 7, text: `Opening paragraph. ${variant} Additional sentence.` },
      ],
    });
    expect(families).toHaveLength(1);
    expect(families[0].handbookCount).toBe(2);
    expect(families[0].members.map((member) => member.text)).toContain(variant);
    expect(families[0].members.find((member) => member.docId === "doc-b")?.page).toBe(7);
    expect(families[0].earliestInOurData).toBe("2025-26");
    expect(families[0].members.some((member) => member.differencesFromWording.length > 0)).toBe(true);
  });

  it("keeps each finding attached only to its source page", () => {
    const quote = "A student may be disciplined only after a written notice and an opportunity to respond.";
    const families = buildSentenceFamilies({
      sources: [source("doc-a", quote, "finding-a"), source("doc-b", quote, "finding-b")],
      documents: new Map([["doc-a", doc("doc-a", "district-a")], ["doc-b", doc("doc-b", "district-b")]]),
      pages: [{ docId: "doc-a", page: 1, text: quote }, { docId: "doc-b", page: 1, text: quote }],
    });
    expect(families[0].members.find((member) => member.docId === "doc-a")?.sourceIds).toEqual(["finding-a"]);
    expect(families[0].members.find((member) => member.docId === "doc-b")?.sourceIds).toEqual(["finding-b"]);
  });

  it("does not group sentences with only a short common fragment", () => {
    const families = buildSentenceFamilies({
      sources: [source("doc-a", "A student may not be excluded from participating in classroom activities for minor behavior.")],
      documents: new Map([["doc-a", doc("doc-a", "district-a")], ["doc-b", doc("doc-b", "district-b")]]),
      pages: [{ docId: "doc-b", page: 1, text: "A student may not be excluded from participating in an assembly because of unrelated attendance concerns." }],
    });
    expect(families).toHaveLength(1);
    expect(families[0].handbookCount).toBe(1);
  });
});
