// /judges, first screen: one result next to its baseline (round 3, public-data/live/whole-v2.json), with what plain AI
// did better in the same breath. Shows nothing if the data stops saying that. The full table is at #whole-v2.
import { t } from "@/lib/ui/i18n";
import { headlineCounts, type WholeV2File } from "@/lib/ui/whole-v2";

export function WholeV2Headline({ file }: { file: WholeV2File }) {
  const h = headlineCounts(file);
  if (!h) return null;
  return (
    <div className="max-w-[68ch]" data-testid="whole-v2-headline">
      <p className="tnum text-[1.05rem] leading-snug">{t("rigor.v2.headline", h.line)}</p>
      <p className="tnum mt-1.5 text-[0.95rem] text-ink-soft">
        {t("rigor.v2.headlineNote", { ...h.note, verdict: t(h.verdictKey) })}{" "}
        <a href="#whole-v2" className="font-semibold underline underline-offset-4">{t("rigor.v2.headlineLink")}</a>
      </p>
    </div>
  );
}
