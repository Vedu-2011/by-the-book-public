import { describe, expect, it } from "vitest";
import { buildAlarm, operativeDateFromHistory, schoolYearStart } from "@/pipeline/alarm/build";
import { changedHistoryReport } from "@/pipeline/alarm/watch";
import { readFileSync } from "node:fs";

describe("law change alarm", () => {
  it("uses the school-year start and leaves missing years unknown", () => {
    expect(schoolYearStart("2023-24")).toBe("2023-07-01");
    expect(schoolYearStart(null)).toBeNull();
    expect(operativeDateFromHistory("Amended; effective September 27, 2026; operative January 1, 2027.")).toBe("2027-01-01");
  });

  it("splits handbooks by year and totals changed sections and families", () => {
    const result = buildAlarm([{
      citationId: "ca-edc-49056", jurisdiction: "CA", code: "edc", section: "49056", mentions: 5,
      handbooks: 3, status: "in_force", historyLine: "Amended. Effective June 29, 2024.",
      changeDate: "2024-06-29", officialLink: "https://example.test/49056",
    }], {
      "ca-edc-49056": [
        { handbookId: "older", familyId: "family-older", title: "Older", schoolYear: "2022-23", schoolCds: [], pages: [0] },
        { handbookId: "old", familyId: "family-old", title: "Old", schoolYear: "2023-24", schoolCds: [], pages: [1] },
        { handbookId: "new", familyId: "family-new", title: "New", schoolYear: "2024-25", schoolCds: [], pages: [2] },
        { handbookId: "unknown", familyId: "family-unknown", title: "Unknown", schoolYear: null, schoolCds: [], pages: [3] },
      ],
    });
    expect(result.sections[0].counts).toEqual({ before: 1, after: 1, unknown: 2 });
    expect(result.sectionDetails["ca-edc-49056"]).toHaveLength(4);
    expect(result.totals).toEqual({ citedSectionsChangedSince: 1, handbooksChangedAfterSchoolYearStarted: 1 });
    expect(result.notice).toMatch(/never a finding/);
  });

  it("leaves handbook timing unknown within the school year containing a change", () => {
    const result = buildAlarm([{
      citationId: "ca-edc-49056", jurisdiction: "CA", code: "edc", section: "49056", mentions: 1,
      handbooks: 1, status: "in_force", historyLine: "Amended. Effective June 29, 2024.",
      changeDate: "2024-06-29", officialLink: null,
    }], {
      "ca-edc-49056": [
        { handbookId: "same-year", familyId: "same-year", title: "Same year", schoolYear: "2023-24", schoolCds: [], pages: [1] },
      ],
    });
    expect(result.sections[0].counts).toEqual({ before: 0, after: 0, unknown: 1 });
    expect(result.totals.handbooksChangedAfterSchoolYearStarted).toBe(0);
  });

  it("keeps a future operative change pending and does not count handbooks as before it", () => {
    const result = buildAlarm([{
      citationId: "ca-edc-51101", jurisdiction: "CA", code: "edc", section: "51101", mentions: 3,
      handbooks: 2, status: "in_force", historyLine: "Amended September 27, 2026; operative January 1, 2027.",
      changeDate: "2026-09-27", officialLink: "https://example.test/51101",
    }], {
      "ca-edc-51101": [
        { handbookId: "old", familyId: "family-old", title: "Old", schoolYear: "2025-26", schoolCds: [], pages: [1] },
        { handbookId: "unknown", familyId: "family-unknown", title: "Unknown", schoolYear: null, schoolCds: [], pages: [2] },
      ],
    }, "2023-07-01", "2026-11-29");

    expect(result.sections[0]).toMatchObject({
      changeDate: "2026-09-27", operativeDate: "2027-01-01", alarmDate: "2027-01-01",
      status: "pending", statusLabel: "changes on 2027-01-01", counts: { before: 0, after: 0, unknown: 2 },
    });
    expect(result.totals).toEqual({ citedSectionsChangedSince: 0, handbooksChangedAfterSchoolYearStarted: 0 });
  });

  it("reports 49056 and its citing handbooks when the official fixture is reset to its 2023 line", () => {
    const table = readFileSync("tests/pipeline/alarm/fixtures/49056-old-history.tsv", "utf8");
    const report = changedHistoryReport({
      sections: [{ citationId: "ca-edc-49056", jurisdiction: "CA", code: "edc", section: "49056", mentions: 2, handbooks: 2, status: "in_force", historyLine: "Amended by Stats. 2024, Ch. 38. Effective June 29, 2024.", changeDate: "2024-06-29", officialLink: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=49056" }],
      details: { "ca-edc-49056": [{ handbookId: "h1", familyId: "f1", title: "Handbook One", schoolYear: "2023-24", schoolCds: [], pages: [4] }] },
      table,
    });
    expect(report).toContain("EDC 49056");
    expect(report).toContain("Added by Stats. 2023");
    expect(report).toContain("Handbook One");
  });

  it("normalizes official code names and picks the latest history by the table's effective-date column", () => {
    const makeRow = (effective: string, history: string) => {
      const columns = Array(18).fill("`NULL`");
      columns[1] = "`EDC`";
      columns[2] = "`49056`";
      columns[3] = "`2024`";
      columns[6] = `\`${effective}\``;
      columns[13] = `\`${history}\``;
      return columns.join("\t");
    };
    const report = changedHistoryReport({
      sections: [{
        citationId: "ca-edc-49056", jurisdiction: "CA", code: "edc", section: "49056", mentions: 2,
        handbooks: 1, status: "in_force", historyLine: "Added by Stats. 2023, Ch. 52.", changeDate: "2024-01-01",
        officialLink: "https://example.test/49056",
      }],
      details: { "ca-edc-49056": [{ handbookId: "h1", familyId: "f1", title: "Handbook One", schoolYear: "2023-24", schoolCds: [], pages: [4] }] },
      table: [
        makeRow("2024-01-01", "Amended in 2024"),
        makeRow("2025-01-01", "Amended in 2025"),
      ].join("\n"),
    });

    expect(report).toContain("Amended in 2025");
    expect(report).not.toContain("Amended in 2024");
  });
});
