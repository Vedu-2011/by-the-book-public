import type { CitationSection, HandbookDetail } from "./build";

type WatchInput = { sections: CitationSection[]; details: Record<string, HandbookDetail[]>; table: string };

// LAW_SECTION_TBL is tab-delimited: code=2, section=3, year=4,
// effective date=7 and history line=14 using one-based column numbers.
const LAW_CODE_COLUMN = 1;
const LAW_SECTION_COLUMN = 2;
const LAW_YEAR_COLUMN = 3;
const LAW_EFFECTIVE_DATE_COLUMN = 6;
const LAW_HISTORY_COLUMN = 13;

function normalizeLawCode(code: string): string {
  return code.trim().toLowerCase();
}

export function changedHistoryReport({ sections, details, table }: WatchInput): string {
  const byKey = new Map<string, { history: string; effective: string; year: string }>();
  for (const line of table.split(/\r?\n/)) {
    const cols = line.split("\t").map((s) => s.replace(/^`|`$/g, "").replace(/^NULL$/, ""));
    if (cols.length < 14) continue;
    const key = `${normalizeLawCode(cols[LAW_CODE_COLUMN] ?? "")}|${cols[LAW_SECTION_COLUMN]?.replace(/\.$/, "").toLowerCase()}`;
    const row = {
      history: cols[LAW_HISTORY_COLUMN] ?? "",
      effective: cols[LAW_EFFECTIVE_DATE_COLUMN] ?? "",
      year: cols[LAW_YEAR_COLUMN] ?? "",
    };
    const previous = byKey.get(key);
    if (!previous || row.effective > previous.effective || (row.effective === previous.effective && row.year > previous.year)) byKey.set(key, row);
  }
  const changes = sections.flatMap((section) => {
    const current = byKey.get(`${normalizeLawCode(section.code)}|${section.section.replace(/\.$/, "").toLowerCase()}`)?.history;
    if (!current || current === section.historyLine) return [];
    const cited = details[section.citationId] ?? [];
    return [{ section, current, cited }];
  });
  if (!changes.length) return "";
  const lines = ["# Official California law history changes", "", "These history-line changes need a person to review the official section before updating the public alarm. They are leads, not findings.", ""];
  for (const { section, current, cited } of changes) {
    lines.push(`## ${section.code.toUpperCase()} ${section.section}`, "", `- Official page: ${section.officialLink ?? "(link unavailable)"}`, `- Saved history: ${section.historyLine ?? "(none)"}`, `- Downloaded history: ${current}`, `- Citing handbook families: ${cited.length}`, "");
    for (const handbook of cited) lines.push(`  - ${handbook.title} (${handbook.familyId}), school year ${handbook.schoolYear ?? "unknown"}, pages ${handbook.pages.join(", ") || "unknown"}`);
    lines.push("");
  }
  return lines.join("\n");
}
