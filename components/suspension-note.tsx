// "Written vs. real": under a school's clear defiance-suspension finding, the state's own count of defiance-only
// suspensions at that school for 2025–26. Raw count + per-100 rate + source link and download date; no label for the
// school and no claim that the handbook caused anything. No state number → says so plainly.
import { per100Rounded, schoolYearLabel, type SchoolSuspension } from "@/lib/ui/suspension";
import { formatDate, formatNumber, t, tCount } from "@/lib/ui/i18n";

interface SuspensionNoteProps {
  data: SchoolSuspension;
  /** Id of the longer two-year block lower on the page, when it is shown. */
  moreId?: string;
}

function countSentence(data: Extract<SchoolSuspension, { kind: "count" }>): string {
  const year = schoolYearLabel(data.year);
  // A rate of "0 per 100" says nothing the count doesn't; only a real count gets a rate.
  if (data.per100 === null || data.count === 0) return tCount("suspensionNote.reported", data.count, { year });
  const rounded = per100Rounded(data.per100);
  const rate = rounded === null ? t("suspensionNote.rateUnder") : formatNumber(rounded);
  return tCount("suspensionNote.reportedRate", data.count, { year, rate });
}

export function SuspensionNote({ data, moreId }: SuspensionNoteProps) {
  const sentence =
    data.kind === "count"
      ? countSentence(data)
      : t(data.year ? "suspensionNote.noneYear" : "suspensionNote.none", {
          year: data.year ? schoolYearLabel(data.year) : "",
        });
  return (
    <aside aria-label={t("suspensionNote.label")} className="rounded-md bg-chalk-deep p-5 sm:p-6" data-suspension-note>
      <p className="text-[0.95rem] font-bold tracking-wide text-ink-soft uppercase">{t("suspensionNote.label")}</p>
      <p className="mt-2 max-w-[62ch] text-[1.1rem] leading-snug">
        {t("suspensionNote.lead")} <strong className="tnum">{sentence}</strong>
      </p>
      {data.kind === "count" && data.disabilityCount !== null && (
        <p className="mt-2 max-w-[62ch] text-[1.1rem] leading-snug" data-disability-line>
          {t("suspensionNote.disabilityLead")}{" "}
          <strong className="tnum">{tCount("suspensionNote.disability", data.disabilityCount)}</strong>
        </p>
      )}
      {data.kind === "count" && (
        <p className="mt-2 max-w-[62ch] text-[0.95rem] text-ink-soft">{t("suspensionNote.caveat")}</p>
      )}
      <p className="mt-2 text-[0.95rem] text-ink-soft">
          {t("suspensionNote.source", { date: formatDate(data.source.downloadedOn) })}{" "}
          <a href={data.source.url} className="font-semibold text-ink underline" rel="noopener noreferrer">
            {t("suspensionNote.sourceLink")}
          </a>
          {moreId && (
            <>
              {" · "}
              <a href={`#${moreId}`} className="font-semibold text-ink underline">
                {t("suspensionNote.more")}
              </a>
            </>
          )}
      </p>
    </aside>
  );
}
