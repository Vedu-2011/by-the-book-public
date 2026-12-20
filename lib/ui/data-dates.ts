// One "Data from …" line for every published state. The states were read on different days (CA and IL on Nov 26, MN and
// OK on Nov 28), so a single California date undersold the newer files (round-5 judge B).
import { loadIndex } from "@/lib/ui/data";
import { formatDate, t } from "@/lib/ui/i18n";
import { loadStateIndex } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";

export interface StateDate {
  state: string;
  date: string;
}

/** Groups states by data date, keeping first-seen order: [{ date, states: [...] }]. */
export function groupByDate(rows: readonly StateDate[]): { date: string; states: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const row of rows) groups.set(row.date, [...(groups.get(row.date) ?? []), row.state]);
  return [...groups].map(([date, states]) => ({ date, states }));
}

/** "Data from Nov 26, 2026." when every state shares one date; otherwise each date with its states. */
export function dataDateLine(): string | null {
  const ca = loadIndex();
  if (!ca) return null;
  const rows: StateDate[] = [{ state: "CA", date: ca.dataDate.slice(0, 10) }];
  for (const code of OTHER_STATES) {
    const index = loadStateIndex(code);
    if (index) rows.push({ state: code, date: index.dataDate.slice(0, 10) });
  }
  const groups = groupByDate(rows);
  if (groups.length === 1) return t("judges.dataDate", { date: formatDate(ca.dataDate) });
  const parts = groups.map((g) =>
    t("judges.dataDatePart", { date: formatDate(g.date), states: g.states.map((s) => t(`states.${s}`)).join(", ") }),
  );
  return t("judges.dataDate", { date: parts.join(" · ") });
}
