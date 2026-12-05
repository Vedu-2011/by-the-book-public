import { describe, expect, it } from "vitest";
import { scanCitationPage } from "@/pipeline/citations/scan";

describe("handbook statute citation scanning", () => {
  it("reads real California code references, lists, and abbreviated ranges with their page", () => {
    const page = "Ed Code 46300, 48915 - 4; 5 CCR 4600–4";
    const mentions = scanCitationPage("CA", 14, page);
    expect(mentions.map((row) => [row.code, row.section, row.page])).toEqual([
      ["edc", "46300", 14], ["edc", "48915", 14], ["edc", "48916", 14], ["edc", "48917", 14], ["edc", "48918", 14], ["edc", "48919", 14], ["edc", "48920", 14], ["edc", "48921", 14], ["edc", "48922", 14], ["edc", "48923", 14], ["edc", "48924", 14],
      ["ccr", "4600", 14], ["ccr", "4601", 14], ["ccr", "4602", 14], ["ccr", "4603", 14], ["ccr", "4604", 14],
    ]);
  });

  it("recognizes an Education Code shorthand label and an either/or list", () => {
    const mentions = scanCitationPage("CA", 2, "Education Code 200 or 220");
    expect(mentions.map((row) => row.section)).toEqual(["200", "220"]);
    expect(mentions.every((row) => row.citationId.startsWith("ca-edc-") && row.quote.split(/\s+/).length <= 60)).toBe(true);
  });

  it("keeps a final decimal digit instead of truncating .55 to .5", () => {
    const mentions = scanCitationPage("CA", 7, "See Education Code 49055.5 for the current rule.");
    expect(mentions.map((row) => row.section)).toEqual(["49055.5"]);
  });

  it("keeps the Illinois act and section together", () => {
    const mentions = scanCitationPage("IL", 9, "105 ILCS 5/27-23.5");
    expect(mentions).toHaveLength(1);
    expect(mentions[0]).toMatchObject({ jurisdiction: "IL", code: "ilcs", section: "105 ILCS 5/27-23.5", page: 9 });
  });

  it("keeps California subsections and distinct Illinois acts as separate references", () => {
    const ca = scanCitationPage("CA", 1, "Education Code 49056(a), 49056(b)");
    expect(ca.map((row) => row.citationId)).toEqual(["ca-edc-49056-sub-a", "ca-edc-49056-sub-b"]);
    const il = scanCitationPage("IL", 1, "105 ILCS 5/27-23; 105 ILCS 10/27-23");
    expect(il.map((row) => row.citationId)).toEqual(["il-105-ilcs-5-27-23", "il-105-ilcs-10-27-23"]);
  });

  it("removes contact details from quote excerpts", () => {
    const mentions = scanCitationPage("CA", 1, "Contact contact@example.invalid or (000) 000-0000, +44 20 0000 0000, and +4400000000000-123. See Education Code 49056.");
    expect(mentions[0].quote).toContain("[email omitted]");
    expect(mentions[0].quote).toContain("[phone omitted]");
    expect(mentions[0].quote).not.toMatch(/contact@example\.invalid|000\) 000-0000|\+44 20 0000 0000|\+4400000000000-123/);
  });

  it("expands a cited range after an Education Code alias", () => {
    const mentions = scanCitationPage("CA", 31, "Education Code [EC] Sections 48320–4");
    expect(mentions.map((row) => row.section)).toEqual(["48320", "48321", "48322", "48323", "48324"]);
  });
});
