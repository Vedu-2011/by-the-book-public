import { describe, expect, it } from "vitest";
import { membershipTotalFromRow, parseLocaleRows, setUniqueMembershipTotal } from "@/pipeline/national/import";

describe("NCES EDGE district locale rows", () => {
  it("reads the headerless pipe-delimited LEA id and locale columns", () => {
    const fields = Array.from({ length: 22 }, () => "field");
    fields[0] = "1234567";
    fields[21] = "41";
    expect(parseLocaleRows(`${fields.join("|")}\r\n`)).toEqual([{ LEAID: "1234567", LOCALE: "41" }]);
  });

  it("rejects malformed records instead of silently dropping the locale", () => {
    expect(() => parseLocaleRows("only|two|fields")).toThrow("missing LEAID or LOCALE");
  });
});

describe("NCES LEA membership totals", () => {
  it("uses the total excluding adult education, not a disaggregated category", () => {
    expect(membershipTotalFromRow({
      STUDENT_COUNT: "5910",
      TOTAL_INDICATOR: "Derived - Education Unit Total minus Adult Education Count",
    })).toEqual({ value: 5910, source: "derived" });
    expect(membershipTotalFromRow({
      STUDENT_COUNT: "42",
      TOTAL_INDICATOR: "Category Set A - By Race/Ethnicity; Sex; Grade",
    })).toBeNull();
  });

  it("uses the education unit total only when no derived total exists and skips suppressed values", () => {
    expect(membershipTotalFromRow({ STUDENT_COUNT: "100", TOTAL_INDICATOR: "Education Unit Total" }))
      .toEqual({ value: 100, source: "fallback" });
    expect(membershipTotalFromRow({ STUDENT_COUNT: "", TOTAL_INDICATOR: "Education Unit Total" })).toBeNull();
  });

  it("rejects conflicting duplicate totals instead of silently replacing one", () => {
    const totals = new Map([["1234567", 100]]);
    expect(() => setUniqueMembershipTotal(totals, "1234567", 101, "derived"))
      .toThrow("Conflicting NCES derived enrollment totals for LEA 1234567");
    expect(totals.get("1234567")).toBe(100);
  });
});
