// /explore: filter every published finding and download exactly those rows. Rows come from lib/ui/explore.ts (the same
// files the school pages read); the chart counts are recomputed from those rows (tests/ui/explore.test.ts checks them
// against the data files). Wording: "appears to conflict", never a verdict about a school.
import type { Metadata } from "next";
import { Explorer, type ExplorerText } from "@/components/explorer";
import { lawTitle } from "@/components/laws";
import { chartBars, type ExploreState } from "@/lib/ui/explore-core";
import { exploreRules, loadExplore } from "@/lib/ui/explore";
import { formatNumber as n, getLang, t } from "@/lib/ui/i18n";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

export function generateMetadata(): Metadata {
  return { title: t("explore.title"), description: t("explore.metaDescription") };
}

const STATE_ORDER: ExploreState[] = ["CA", "IL", "MN", "OK"];

export default function ExplorePage() {
  const lang = getLang();
  const { rows } = loadExplore();
  const cards = exploreRules(rows);
  const rules = cards.map((c) => ({ id: c.id, label: lawTitle(c).text }));
  const ruleLabel = new Map(rules.map((r) => [r.id, r.label]));
  const stateNames = Object.fromEntries(STATE_ORDER.map((s) => [s, t(`states.${s}`)])) as Record<ExploreState, string>;
  const text = (lang === "es" ? es : en).explore as unknown as ExplorerText;

  const bars = chartBars(rows).sort(
    (a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state) || b.clear + b.possible - (a.clear + a.possible),
  );
  const widest = Math.max(1, ...bars.map((b) => b.clear + b.possible));

  return (
    <article className="flex flex-col gap-12">
      <header>
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("explore.title")}</h1>
        <p className="mt-4 max-w-[48ch] text-[1.35rem] leading-snug font-semibold">{t("explore.intro")}</p>
      </header>

      <section aria-labelledby="chart" className="max-w-3xl">
        <h2 id="chart" className="display text-[1.75rem] leading-tight">
          {t("explore.chartTitle")}
        </h2>
        <p className="mt-2 max-w-[62ch] text-ink-soft">{t("explore.chartIntro")}</p>
        <ul className="mt-5 flex flex-col gap-4" data-testid="explore-chart">
          {bars.map((b) => {
            const total = b.clear + b.possible;
            return (
              <li key={`${b.state}:${b.ruleId}`} data-testid="explore-bar" data-state={b.state} data-rule={b.ruleId}>
                <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-bold">
                    {stateNames[b.state]} · {ruleLabel.get(b.ruleId) ?? b.ruleId}
                  </span>
                  <span className="tnum text-[0.95rem] text-ink-soft">
                    {n(total)} — {t("explore.chartCount", { clear: n(b.clear), possible: n(b.possible) })}
                  </span>
                </p>
                <div
                  className="mt-1 flex h-4 overflow-hidden rounded-[3px] bg-chalk-deep"
                  style={{ width: `${(total / widest) * 100}%`, minWidth: "0.5rem" }}
                  aria-hidden="true"
                >
                  <span className="bg-ink" style={{ width: `${(b.clear / total) * 100}%` }} />
                  <span className="bg-ink/30" style={{ width: `${(b.possible / total) * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <Explorer rows={rows} rules={rules} stateNames={stateNames} text={text} lang={lang} />

      <p className="max-w-[62ch] text-ink-soft">{t("explore.notLegalAdvice")}</p>
    </article>
  );
}
