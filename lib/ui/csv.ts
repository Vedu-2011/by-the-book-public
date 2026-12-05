// The findings CSV on /data. Hidden findings are never included.
import type { School, SchoolResult } from "@/lib/schema";

export const FINDINGS_CSV_COLUMNS = [
  "school_cds",
  "school_name",
  "district",
  "city",
  "county",
  "rule",
  "level",
  "status",
  "quote",
  "page",
  "school_year",
  "from_district_handbook",
  "handbook_url",
  "first_seen",
  "last_seen",
  "checked_by_a_person",
] as const;

/** Quotes a cell, and stops spreadsheets from running text that starts like a formula. */
export function csvCell(value: string | number | boolean | null): string {
  let text = value === null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r']/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function findingsCsv(results: readonly SchoolResult[], schools: readonly School[]): string {
  const byCds = new Map(schools.map((s) => [s.cds, s]));
  const lines = [FINDINGS_CSV_COLUMNS.join(",")];
  for (const result of results) {
    const school = byCds.get(result.cds);
    for (const f of result.findings) {
      if (f.status === "hidden") continue;
      const doc = result.docs.find((d) => d.id === f.docId);
      const row = [
        f.cds,
        school?.name ?? null,
        school?.district ?? null,
        school?.city ?? null,
        school?.county ?? null,
        f.ruleId,
        f.level,
        f.status,
        f.quote,
        f.page,
        f.schoolYear,
        doc?.scope === "district",
        f.sourceUrl,
        f.firstSeen,
        f.lastSeen,
        f.humanChecked,
      ];
      lines.push(row.map(csvCell).join(","));
    }
  }
  return `${lines.join("\r\n")}\r\n`;
}

/** All results with hidden findings taken out, for the JSON download. */
export function publicResults(results: readonly SchoolResult[]): SchoolResult[] {
  return results.map((r) => ({ ...r, findings: r.findings.filter((f) => f.status !== "hidden") }));
}
