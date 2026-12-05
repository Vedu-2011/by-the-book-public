export type CitationSection = {
  citationId: string;
  jurisdiction: string;
  code: string;
  section: string;
  mentions: number;
  handbooks: number;
  status: string;
  historyLine: string | null;
  changeDate: string | null;
  officialLink: string | null;
};

export type HandbookDetail = {
  handbookId: string;
  familyId: string;
  title: string;
  schoolYear: string | null;
  schoolCds: string[];
  pages: number[];
};

export type AlarmRow = {
  citationId: string;
  code: string;
  section: string;
  historyLine: string;
  changeDate: string;
  operativeDate: string | null;
  alarmDate: string;
  status: "changed" | "pending";
  statusLabel: string;
  officialLink: string | null;
  counts: { before: number; after: number; unknown: number };
  detailPath: string;
};

export type AlarmHandbook = HandbookDetail & { timing: "before" | "after" | "unknown" };

export function operativeDateFromHistory(historyLine: string): string | null {
  const match = historyLine.match(/\boperative\s+([A-Za-z]+\s+\d{1,2},\s*\d{4})/i);
  if (!match) return null;
  const date = new Date(`${match[1]} UTC`);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString().slice(0, 10);
}

export function schoolYearStart(schoolYear: string | null): string | null {
  if (!schoolYear) return null;
  const match = schoolYear.match(/\b(19|20)\d{2}\s*[-–/]\s*(?:\d{2}|\d{4})\b/);
  if (match) return `${match[0].match(/\d{4}/)?.[0]}-07-01`;
  const year = schoolYear.match(/\b(19|20)\d{2}\b/)?.[0];
  return year ? `${year}-07-01` : null;
}

function isSameSchoolYear(schoolYear: string | null, date: string): boolean {
  const start = schoolYearStart(schoolYear);
  if (!start) return false;
  const end = `${Number(start.slice(0, 4)) + 1}-07-01`;
  return date >= start && date < end;
}

export function buildAlarm(
  sections: CitationSection[],
  details: Record<string, HandbookDetail[]>,
  since = "2023-07-01",
  today = new Date().toISOString().slice(0, 10),
) {
  const rows: AlarmRow[] = [];
  const sectionDetails: Record<string, AlarmHandbook[]> = {};
  for (const section of sections) {
    if (!section.changeDate || !section.historyLine) continue;
    const operativeDate = operativeDateFromHistory(section.historyLine);
    const alarmDate = operativeDate ?? section.changeDate;
    const pending = alarmDate > today;
    const handbooks = (details[section.citationId] ?? []).map((handbook): AlarmHandbook => {
      const start = schoolYearStart(handbook.schoolYear);
      const timing = pending || !start || isSameSchoolYear(handbook.schoolYear, alarmDate)
        ? "unknown"
        : start < alarmDate ? "before" : "after";
      return { ...handbook, timing };
    });
    sectionDetails[section.citationId] = handbooks;
    rows.push({
      citationId: section.citationId,
      code: section.code,
      section: section.section,
      historyLine: section.historyLine,
      changeDate: section.changeDate,
      operativeDate,
      alarmDate,
      status: pending ? "pending" : "changed",
      statusLabel: pending ? `changes on ${alarmDate}` : `changed ${alarmDate}`,
      officialLink: section.officialLink,
      counts: {
        before: handbooks.filter((h) => h.timing === "before").length,
        after: handbooks.filter((h) => h.timing === "after").length,
        unknown: handbooks.filter((h) => h.timing === "unknown").length,
      },
      detailPath: `alarm/${section.citationId}.json`,
    });
  }
  const changedSince = rows.filter((row) => row.status === "changed" && row.alarmDate > since && sectionDetails[row.citationId].length > 0);
  const families = new Set<string>();
  for (const row of rows) for (const handbook of sectionDetails[row.citationId]) {
    const start = schoolYearStart(handbook.schoolYear);
    if (row.status === "changed" && start && row.alarmDate > start && !isSameSchoolYear(handbook.schoolYear, row.alarmDate)) {
      families.add(handbook.familyId);
    }
  }
  return {
    generatedAt: new Date().toISOString().slice(0, 10),
    notice: "A handbook written before a section changed is a lead to read again, never a finding.",
    totals: { citedSectionsChangedSince: changedSince.length, handbooksChangedAfterSchoolYearStarted: families.size },
    sections: rows,
    sectionDetails,
  };
}
