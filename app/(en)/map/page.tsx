import type { Metadata } from "next";
import { LawCountList } from "@/components/laws";
import { mapCountyKeys, StateMap } from "@/components/state-map";
import { dataSource, loadAllResults, loadHeadline, loadRules, loadSchools } from "@/lib/ui/data";
import geo from "@/lib/ui/geo/ca-counties.json";
import { formatNumber, t, tCount } from "@/lib/ui/i18n";
import { lawCounts } from "@/lib/ui/laws";
import { unlinkedHandbooks } from "@/lib/ui/stats";

export function generateMetadata(): Metadata {
  return { title: t("map.title"), description: t("meta.map") };
}

export default function MapPage() {
  const schools = loadSchools();
  const results = loadAllResults();
  const { readCounties, offMap } = mapCountyKeys(geo, schools, results);
  const headline = loadHeadline();
  const unlinked = unlinkedHandbooks(headline, results);
  const byLaw = lawCounts(results, loadRules());

  return (
    <article className="flex flex-col gap-10">
      <header className="max-w-3xl">
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("map.title")}</h1>
        <p className="mt-4 max-w-[52ch] text-[1.2rem] leading-snug">{t("map.intro")}</p>
        <p className="mt-4 text-[1.15rem] font-semibold">
          {tCount("map.totals", headline.handbooksRead, { conflict: formatNumber(headline.handbooksWithConflict) })}
        </p>
        {unlinked > 0 && <p className="mt-1 text-ink-soft">{tCount("map.unlinked", unlinked)}</p>}
        <p className="mt-1 text-ink-soft">{tCount("map.countiesRead", readCounties)}</p>
        {dataSource() === "sample" && offMap.length > 0 && (
          <p className="mt-4 rounded-xl bg-marker-soft px-4 py-3 font-bold">{t("map.sampleNote")}</p>
        )}
      </header>

      <StateMap geo={geo} schools={schools} results={results} />

      <LawCountList counts={byLaw} className="max-w-3xl" />
    </article>
  );
}
