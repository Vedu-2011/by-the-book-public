// "What the state's own data shows": a handbook's defiance sentence and the state's own defiance-only suspension count
// for that school (or its district), side by side only, never as a cause. Renders nothing when there is no data file
// or every count is hidden by the state (the caller passes the rows already filtered by lib/ui/practice).
import { HandbookPage } from "@/components/handbook-page";
import { type PracticeFile, type ShownPracticeRow, sourceLinks } from "@/lib/ui/practice";
import { formatDate, formatNumber as n, t, tCount } from "@/lib/ui/i18n";

interface StatePracticeProps {
  file: PracticeFile | null;
  rows: readonly ShownPracticeRow[];
  quote: { text: string; pageLabel: string; docTitle: string };
  id?: string;
}

function CountCard({ row }: { row: ShownPracticeRow }) {
  return (
    <li className="rule-top">
      <p className="text-[0.95rem] font-semibold text-ink-soft">
        {t("practice.year", { year: row.year })} ·{" "}
        {t(row.level === "school" ? "practice.schoolLevel" : "practice.districtLevel", { name: row.name })}
      </p>
      <p className="display mt-2 text-[2.4rem] leading-none tnum">{n(row.defianceOnlySuspensions)}</p>
      <p className="mt-1 font-semibold">{tCount("practice.count", row.defianceOnlySuspensions)}</p>
      <ul className="mt-2 text-[0.95rem] text-ink-soft tnum">
        {row.studentsDefianceOnly !== null && <li>{tCount("practice.students", row.studentsDefianceOnly)}</li>}
        {row.cumulativeEnrollment !== null && <li>{t("practice.enrolled", { n: n(row.cumulativeEnrollment) })}</li>}
      </ul>
    </li>
  );
}

export function StatePractice({ file, rows, quote, id = "state-data" }: StatePracticeProps) {
  if (!file || rows.length === 0) return null;
  const links = sourceLinks(file);
  return (
    <section aria-labelledby={id} className="rule-top" data-practice>
      <h2 id={id} className="display text-[1.75rem] leading-tight">
        {t("practice.title")}
      </h2>
      <p className="mt-2 max-w-[62ch] font-semibold">{t("practice.caption")}</p>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2 lg:items-start">
        <div>
          <h3 className="mb-3 font-bold">{t("practice.handbookSays")}</h3>
          <HandbookPage
            title={quote.docTitle}
            pageLabel={quote.pageLabel}
            quote={quote.text}
            quoteLabel={t("school.quoteLabel")}
          />
        </div>
        <div>
          <h3 className="mb-3 font-bold">{t("practice.stateCounted")}</h3>
          <ul className="flex flex-col gap-3">
            {rows.map((row) => (
              <CountCard key={`${row.cds}-${row.year}`} row={row} />
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-6 max-w-[62ch] text-[0.95rem]">{t("practice.definition", { text: file.definition })}</p>
      <p className="mt-2 text-[0.95rem] text-ink-soft">
        {t("practice.source", {
          name: file.source.name,
          date: formatDate(file.source.dateRead),
        })}{" "}
        {links.map((url, i) => (
          <a key={url} href={url} className="mr-3 font-semibold text-ink underline" rel="noopener noreferrer">
            {t("practice.sourceLink", { i: i + 1 })}
          </a>
        ))}
      </p>
    </section>
  );
}
