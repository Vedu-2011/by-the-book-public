// "By state" under the home headline: a small US map (components/us-map.tsx) with one label per state the site
// covers: its own counts (from its index.json), or "Coming soon" while its law card is still a draft. The labels are
// the real list (links, screen readers): they sit beside their state on the map from the sm breakpoint, and in a row
// under the map on a phone, where the map is too small to hold them. The headline above is totalHeadline.
import Link from "next/link";
import { UsMap } from "@/components/us-map";
import { href, t, tCount } from "@/lib/ui/i18n";
import type { StateSummary } from "@/lib/ui/state-data";
import { stateInfo, type StateCode } from "@/lib/ui/states";

/** Where each label sits from sm up: beside its state, never on top of it (map is Albers USA, 975×610). */
const LABEL_PLACE: Record<StateCode, string> = {
  CA: "sm:absolute sm:left-0 sm:top-[72%]",
  IL: "sm:absolute sm:right-0 sm:top-[4%]",
  MN: "sm:absolute sm:left-[30%] sm:top-0",
  OK: "sm:absolute sm:left-[30%] sm:top-[86%]",
};

export function StateCounts({ states, className = "" }: { states: readonly StateSummary[]; className?: string }) {
  return (
    <section aria-labelledby="by-state" className={className}>
      <h2 id="by-state" className="font-semibold text-ink-soft">
        {t("states.byStateTitle")}
      </h2>
      <div className="relative mt-3 max-w-[34rem]">
        <UsMap states={states} />
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:mt-0 sm:block">
          {states.map((s) => {
            const info = stateInfo(s.code);
            return (
              <li
                key={s.code}
                data-testid={`state-${s.code}`}
                className={`paper px-3 py-2 text-[0.85rem] leading-snug sm:text-[0.9rem] ${LABEL_PLACE[s.code]}`}
              >
                <Link href={href(info.base || "/map")} className="block font-bold text-ink underline">
                  {t(info.nameKey)}
                </Link>
                {s.live && s.counts ? (
                  <span className="tnum block text-ink-soft">
                    {tCount("states.read", s.counts.handbooksRead)}
                    <br />
                    {tCount("states.mapConflict", s.counts.handbooksWithConflict)}
                  </span>
                ) : (
                  <span className="block text-ink-soft">{t("laws.state.soon")}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
