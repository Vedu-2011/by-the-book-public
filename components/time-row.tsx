// A small row of dated marks under a finding: one per saved copy of the handbook (Internet Archive), each a link to
// that copy, each saying in words whether the sentence was there. Shape and word, never colour alone. No motion.
import type { TimeMark, TimeRowData } from "@/lib/ui/history";
import { formatDate, t } from "@/lib/ui/i18n";

const SHAPE: Record<TimeMark, string> = {
  there: "bg-current",
  "not-there": "shadow-[inset_0_0_0_2px_currentColor]",
  unreadable: "outline-2 outline-dashed outline-current -outline-offset-2 opacity-70",
};

function Mark({ mark }: { mark: TimeMark }) {
  return <span aria-hidden className={`inline-block size-2.5 shrink-0 rounded-full ${SHAPE[mark]}`} />;
}

interface TimeRowProps {
  row: TimeRowData;
  /** "dark" on the /story deck's dark steps. */
  tone?: "light" | "dark";
}

export function TimeRow({ row, tone = "light" }: TimeRowProps) {
  const soft = tone === "dark" ? "text-paper/80" : "text-ink-soft";
  const strong = tone === "dark" ? "text-paper" : "text-ink";
  return (
    <div className={`text-[0.95rem] ${soft}`} data-testid="time-row">
      <p className={`font-semibold ${strong}`}>{t("timeRow.title")}</p>
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">
        {row.marks.map((m, i) => (
          <li key={`${m.date}-${i}`}>
            <a
              href={m.url}
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 underline decoration-current/40 underline-offset-4 tnum ${strong}`}
            >
              <Mark mark={m.mark} />
              {t("timeRow.mark", { date: formatDate(m.date), what: t(`timeRow.${m.mark}`) })}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-1.5">
        {t("timeRow.earliest", { date: formatDate(row.earliest) })}
        {row.beforeLaw && <> {t("timeRow.beforeLaw", { date: formatDate(row.lawStart) })}</>}
        {row.otherLink && <> {t("timeRow.otherLink")}</>} {t("timeRow.credit")}
      </p>
    </div>
  );
}
