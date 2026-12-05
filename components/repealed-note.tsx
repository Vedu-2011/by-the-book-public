// The note on a school or district page whose handbook still prints a repealed rule (data: public-data/live/deadlaw.json).
// Links to that handbook's card on /repealed. Wording rule: "still prints a repealed rule", never anything stronger.
import Link from "next/link";
import type { DeadlawRow } from "@/engine/deadlaw/schema";
import { repealedAnchor, type DeadlawTotal } from "@/lib/ui/deadlaw";
import { formatDate, href, t, tCount } from "@/lib/ui/i18n";

interface RepealedNoteProps {
  rows: readonly DeadlawRow[];
  totals: readonly DeadlawTotal[];
  scope: "school" | "district";
}

export function RepealedNote({ rows, totals, scope }: RepealedNoteProps) {
  const first = rows[0];
  const total = first && totals.find((x) => x.citationId === first.citationId);
  if (!first || !total) return null;
  return (
    <aside
      aria-labelledby="repealed-note"
      data-testid="repealed-note"
      className="rounded-md bg-chalk-deep p-5 sm:p-7"
    >
      <h2 id="repealed-note" className="display text-[1.5rem] leading-tight">
        {t("repealed.noteTitle")}
      </h2>
      <p className="mt-2">
        {tCount(scope === "school" ? "repealed.noteSchool" : "repealed.noteDistrict", rows.length, {
          old: total.oldSection,
          date: formatDate(total.effectiveDate),
        })}
      </p>
      <p className="mt-1 text-[0.95rem]">{t("repealed.mayUpdated")}</p>
      <p className="mt-3">
        <Link href={href(`/repealed#${repealedAnchor(first.handbookId)}`)} className="font-semibold text-ink underline">
          {t("repealed.noteLink")}
        </Link>
      </p>
    </aside>
  );
}
