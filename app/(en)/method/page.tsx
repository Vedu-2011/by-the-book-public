import Link from "next/link";
import { PageHead } from "@/components/page-head";
import type { Metadata } from "next";
import { ThreeCounts } from "@/components/three-counts";
import { loadThreeCounts } from "@/lib/ui/three-counts";
import { loadDifferentHandbooks } from "@/lib/ui/different-handbooks";
import type { Coverage, CountyCoverage } from "@/lib/schema";
import { parseCredits } from "@/lib/ui/credits";
import { CREDITS_ES } from "@/lib/ui/credits-es";
import { AccuracyTest } from "@/components/accuracy-test";
import { BaselineCompare } from "@/components/baseline-compare";
import { TwoWays } from "@/components/two-ways";
import { consensusIsCurrent, twoWaysTable, whereWorse } from "@/lib/ui/logic";
import { CheckNext } from "@/components/laws";
import {
  dataSource,
  loadBaseline,
  loadBench,
  loadCoverage,
  loadCredits,
  loadDraftCards,
  loadHeadline,
  loadIndex,
  loadRules,
  loadConsensus,
  loadDefianceBench,
  loadLogicDocs,
  loadAllResults,
} from "@/lib/ui/data";
import { headlineDoubleConfirmed } from "@/lib/ui/self-checks";
import { upcomingLaws } from "@/lib/ui/laws";
import { ilLaws, isStateLive, loadIlBench, loadIlIndex, loadOtherStateResults, loadStateIndex } from "@/lib/ui/state-data";
import { formatDate, formatNumber, getLang, href, t, tCount, tList, translator } from "@/lib/ui/i18n";
import { loadDisabilitySummary, loadSuspensionSummary, schoolYearLabel } from "@/lib/ui/suspension";
import { EXPERTS_ANCHOR } from "@/components/expert-showcase";

export function generateMetadata(): Metadata {
  return { title: t("method.title"), description: t("meta.method") };
}

const AI_BUDGET_USD = 20;

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-8">
      <h2 id={id} className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

const SECTIONS = ["steps", "decide", "limits", "coverage", "test", "cost", "privacy", "credits"] as const;
const SECTION_TITLE: Record<(typeof SECTIONS)[number], string> = {
  steps: "method.stepsTitle",
  decide: "method.decideTitle",
  limits: "method.limitsTitle",
  coverage: "method.coverageTitle",
  test: "method.testTitle",
  cost: "method.costTitle",
  privacy: "method.privacyTitle",
  credits: "method.creditsTitle",
};
const n = formatNumber;
/** Below this many defiance-only suspensions, the /method disability sentence says the numbers are small. */
const SMALL_COUNT = 100;

const COVERAGE_COLUMNS: (keyof Omit<CountyCoverage, "county">)[] = [
  "tried",
  "withCandidate",
  "readableSchool",
  "readableDistrict",
  "scanned",
  "none",
  "blocked",
];

type CoverageCounts = Record<(typeof COVERAGE_COLUMNS)[number], number>;

function CoverageCard({ title, counts, strong }: { title: string; counts: CoverageCounts; strong?: boolean }) {
  return (
    <div className={`rounded-lg p-4 ${strong ? "bg-desk" : "paper"}`}>
      <h3 className="font-bold">{title}</h3>
      <dl className="tnum mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[0.95rem]">
        {COVERAGE_COLUMNS.map((col) => (
          <div key={col} className="contents">
            <dt className="text-ink-soft">{t(`method.coverageCols.${col}`)}</dt>
            <dd className="text-right font-semibold">{n(counts[col])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Phones: the same numbers as cards (the 8-column table needs sideways scrolling there). */
function CoverageCards({ coverage, total }: { coverage: Coverage; total: CoverageCounts }) {
  return (
    <div className="mt-4 flex flex-col gap-3 md:hidden">
      <CoverageCard title={t("method.coverageAllCounties")} counts={total} strong />
      <details className="group">
        <summary className="btn-quiet cursor-pointer">
          {tCount("method.coverageEachCounty", coverage.counties.length)}
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {coverage.counties.map((row) => (
            <CoverageCard key={row.county} title={row.county} counts={row} />
          ))}
        </div>
      </details>
    </div>
  );
}

// The date is the published snapshot's (index.json dataDate), the same date the home page and /data show.
function CoverageTable({ coverage, dataDate }: { coverage: Coverage; dataDate: string }) {
  const total = Object.fromEntries(
    COVERAGE_COLUMNS.map((col) => [col, coverage.counties.reduce((sum, c) => sum + c[col], 0)]),
  ) as CoverageCounts;
  return (
    <>
      <p>{t("method.coverageBody", { date: formatDate(dataDate) })}</p>
      <CoverageCards coverage={coverage} total={total} />
      <div
        className="paper mt-4 hidden overflow-x-auto md:block"
        tabIndex={0}
        aria-label={t("method.coverageTitle")}
      >
        <table className="tnum w-full min-w-[44rem] text-left text-[0.95rem]">
          <thead className="bg-desk">
            <tr>
              <th scope="col" className="px-3 py-2.5 align-bottom">
                {t("method.coverageCols.county")}
              </th>
              {COVERAGE_COLUMNS.map((col) => (
                <th key={col} scope="col" className="px-3 py-2.5 text-right align-bottom leading-tight">
                  {t(`method.coverageCols.${col}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {coverage.counties.map((row, i) => (
              <tr key={row.county} className={i % 2 ? "bg-page/60" : undefined}>
                <th scope="row" className="px-3 py-2 font-bold">
                  {row.county}
                </th>
                {COVERAGE_COLUMNS.map((col) => (
                  <td key={col} className="px-3 py-2 text-right">
                    {n(row[col])}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="bg-desk font-bold">
              <th scope="row" className="px-3 py-2">
                {t("method.coverageCols.total")}
              </th>
              {COVERAGE_COLUMNS.map((col) => (
                <td key={col} className="px-3 py-2 text-right">
                  {n(total[col])}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Credits come from docs/CREDITS.md (English). On /es each line uses its Spanish from CREDITS_ES; one with none stays English. */
function creditText(text: string): string {
  return getLang() === "es" ? (CREDITS_ES[text] ?? text) : text;
}
/** Credit names (products, datasets, laws) are English names: marked lang="en" on /es. */
const creditNameLang = (): "en" | undefined => (getLang() === "es" ? "en" : undefined);
function creditLang(text: string): "en" | undefined {
  return getLang() === "es" && !CREDITS_ES[text] ? "en" : undefined;
}

export default function MethodPage() {
  const index = loadIndex();
  const coverage = loadCoverage();
  const isSample = dataSource() === "sample";
  const credits = parseCredits(loadCredits() ?? "");
  const nameLang = creditNameLang();
  const headline = loadHeadline();
  const different = loadDifferentHandbooks();
  const bench = loadBench();
  // Illinois has its own accuracy test (its own sample and answer keys); shown under California's.
  const ilBench = loadIlBench();
  const ilLaw = ilLaws()[0];
  // Each state's index says what its own read cost; the lines name what they cover (mock judges, Nov 28).
  const spentCa = `$${(index?.aiSpendUsd ?? 0).toFixed(2)}`;
  const ilSpend = loadIlIndex()?.aiSpendUsd;
  // Minnesota and Oklahoma: each live state's own spend, from its own index.json.
  const laterSpends = (["MN", "OK"] as const)
    .filter(isStateLive)
    .map((code) => ({ code, spent: loadStateIndex(code)?.aiSpendUsd }))
    .filter((s): s is { code: "MN" | "OK"; spent: number } => s.spent !== undefined);
  // The defiance law's test is shown only once its own public file says it passed.
  const defianceBench = loadDefianceBench();
  const writtenVsReal = loadSuspensionSummary();
  const disabilityCounts = writtenVsReal ? loadDisabilitySummary() : null;
  // "Two ways to decide": the logic check's generated report and its doc (read at build).
  const logicDocs = loadLogicDocs();
  // Shown only when it was built after the findings it counts (claude-d, Nov 29: a stale file showed pre-law-fix counts).
  // The headline counts only findings both census readers confirmed, once that rule is in the data (ui-4 step 4).
  // Counted the same way as /how-we-check; the rule is read from the findings' own "two readers" notes.
  const allFindings = [...loadAllResults(), ...loadOtherStateResults()].flatMap((r) => r.findings);
  const siteClear = allFindings.filter((f) => f.level === "clear").length;
  const doubleConfirmed = headlineDoubleConfirmed(allFindings, translator("en").t("findingNote.twoReaders"));
  const consensus = loadConsensus();
  const currentConsensus =
    consensus && consensusIsCurrent(consensus.generatedAt, [loadIndex()?.generatedAt, loadIlIndex()?.generatedAt])
      ? consensus
      : null;

  return (
    <article className="grid gap-12 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16">
      <PageHead className="lg:col-span-2">
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("method.title")}</h1>
        <p className="mt-4 max-w-[48ch] text-[1.35rem] leading-snug font-semibold">{t("method.intro")}</p>
        <p className="mt-3 max-w-[48ch]">
          <Link href={href("/explore")} className="font-semibold text-ink underline">
            {t("explore.linkFromMethod")}
          </Link>
        </p>
      </PageHead>

      <nav aria-label={t("method.tocLabel")} className="hidden lg:block">
        <ul className="sticky top-8 flex flex-col gap-1 text-[0.98rem]">
          {SECTIONS.map((id) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="block rounded-lg px-3 py-1.5 text-ink-soft no-underline hover:bg-desk hover:text-ink"
              >
                {t(SECTION_TITLE[id])}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex min-w-0 flex-col gap-16">
        <Section id="steps" title={t("method.stepsTitle")}>
          <ol className="flex max-w-[62ch] flex-col gap-5">
            {tList("method.steps").map((step, i) => (
              <li key={step} className="flex gap-4">
                <span
                  aria-hidden
                  className="display w-9 shrink-0 text-[1.6rem] leading-none tnum text-ink-soft"
                >
                  {i + 1}
                </span>
                <span className="pt-1">{step}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="decide" title={t("method.decideTitle")}>
          <p className="max-w-[62ch]">{t("method.decideBody")}</p>
          {doubleConfirmed && (
            <p className="mt-3 max-w-[62ch] font-semibold" data-testid="method-double-confirmed">
              {t("method.doubleConfirmed", { n: formatNumber(siteClear) })}
            </p>
          )}
          <ThreeCounts counts={loadThreeCounts()} className="mt-3" />
          {different && (
            <p className="mt-3 max-w-[62ch]" data-testid="different-handbooks">
              {t("method.differentHandbooks", {
                documents: formatNumber(different.documents),
                handbooks: formatNumber(different.handbooks),
                repeats: formatNumber(different.repeats),
                same: formatNumber(different.sameEdition),
                older: formatNumber(different.olderYear),
              })}
            </p>
          )}
        </Section>

        <Section id="limits" title={t("method.limitsTitle")}>
          <ul className="flex max-w-[62ch] list-disc flex-col gap-2 pl-6 marker:text-ink-soft">
            {tList("method.limits").map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {writtenVsReal && (
            <div className="mt-6 max-w-[62ch] rounded-md bg-desk p-5 sm:p-6" data-testid="method-written-vs-real">
              <h3 className="text-[1.2rem] font-semibold">{t("method.writtenVsRealTitle")}</h3>
              <p className="mt-2">{t("method.writtenVsRealWhy")}</p>
              <p className="mt-2 font-semibold tnum">
                {t("method.writtenVsRealCounts", {
                  flagged: n(writtenVsReal.flaggedSchools),
                  any: n(writtenVsReal.reportedAny),
                  none: n(writtenVsReal.reportedNone),
                  missing: n(writtenVsReal.noStateNumber),
                  year: schoolYearLabel(writtenVsReal.year),
                })}
              </p>
              <p className="mt-2 text-[0.95rem] text-ink-soft">{t("method.writtenVsRealCaveat")}</p>
              {disabilityCounts && (
                <div className="mt-4" data-testid="method-disability">
                  <p>{t("method.writtenVsRealDisabilityWhy")}</p>
                  <p className="mt-2 font-semibold tnum">
                    {t("method.writtenVsRealDisabilityCounts", {
                      flagged: n(disabilityCounts.flaggedSchools),
                      any: n(disabilityCounts.reportedAny),
                      none: n(disabilityCounts.reportedNone),
                      missing: n(disabilityCounts.noStateNumber),
                      year: schoolYearLabel(disabilityCounts.year),
                    })}
                  </p>
                  {disabilityCounts.bothPublishedSchools > 0 && (
                    <p className="mt-2 font-semibold tnum">
                      {t("method.writtenVsRealDisabilityShare", {
                        both: n(disabilityCounts.bothPublishedSchools),
                        swdEnrolled: n(disabilityCounts.disabilityEnrollment),
                        allEnrolled: n(disabilityCounts.allStudentsEnrollment),
                        swdDefiance: n(disabilityCounts.disabilityDefianceOnly),
                        allDefiance: n(disabilityCounts.allStudentsDefianceOnly),
                      })}
                      {disabilityCounts.allStudentsDefianceOnly < SMALL_COUNT && <> {t("method.writtenVsRealDisabilitySmall")}</>}
                    </p>
                  )}
                  <p className="mt-2 text-[0.95rem] text-ink-soft">{t("method.writtenVsRealDisabilityCaveat")}</p>
                </div>
              )}
              <p className="mt-2 text-[0.95rem] text-ink-soft">
                {t("method.writtenVsRealSource", { date: formatDate(writtenVsReal.source.downloadedOn) })}{" "}
                <a href={writtenVsReal.source.url} className="font-semibold text-ink underline" rel="noopener noreferrer">
                  {t("suspensionNote.sourceLink")}
                </a>
              </p>
            </div>
          )}
        </Section>

        <Section id="coverage" title={t("method.coverageTitle")}>
          <p className="mb-3 max-w-[62ch] text-[1.15rem] font-semibold">
            {tCount("method.counts", headline.handbooksRead, {
              conflict: formatNumber(headline.handbooksWithConflict),
            })}
            {headline.handbooksFixed > 0 && <> {tCount("method.countsFixed", headline.handbooksFixed)}</>}
          </p>
          {coverage ? (
            <CoverageTable coverage={coverage} dataDate={index?.dataDate ?? coverage.generatedAt} />
          ) : (
            <p>{t(isSample ? "method.coverageSample" : "method.coveragePending")}</p>
          )}
        </Section>

        <CheckNext laws={upcomingLaws(loadRules(), loadDraftCards())} headingId="next" />

        <section id="accuracy" aria-labelledby="test" className="scroll-mt-8 rounded-md bg-desk p-5 sm:p-7 ">
          <h2 id="test" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
            {t("method.testTitle")}
          </h2>
          <AccuracyTest bench={bench} benchmarked={index?.benchmarked === true} />
          {ilBench && ilLaw && (
            <>
              <h3 className="mt-8 text-[1.2rem] font-semibold">{t("method.testIlTitle", { law: ilLaw.law.cite })}</h3>
              <AccuracyTest bench={ilBench} benchmarked={loadIlIndex()?.benchmarked === true} />
            </>
          )}
          {defianceBench?.gate?.passed && (
            <div data-testid="defiance-test">
              <h3 className="mt-8 text-[1.2rem] font-semibold">{t("method.testDefianceTitle")}</h3>
              <AccuracyTest bench={defianceBench} benchmarked />
            </div>
          )}
        </section>

        <BaselineCompare file={loadBaseline()} rules={loadRules()} />

        <TwoWays
          rows={twoWaysTable(logicDocs.report)}
          worse={whereWorse(logicDocs.doc)}
          consensus={currentConsensus}
        />

        <p className="-mt-4 text-[1.1rem]">
          <Link href={href("/how-we-check")} className="font-semibold text-ink underline" data-testid="method-self-checks">
            {t("selfChecks.linkFromMethod")}
          </Link>
        </p>

        <p className="-mt-4 text-[1.1rem]">
          <Link href={href("/research")} className="font-semibold text-ink underline" data-testid="method-research">
            {t("method.researchLink")}
          </Link>
        </p>

        <p className="-mt-4 text-[1.1rem]">
          <Link href={href("/data")} className="font-semibold text-ink underline" data-testid="method-data">
            {t("method.dataLink")}
          </Link>
        </p>

        <Section id="cost" title={t("method.costTitle")}>
          <p className="max-w-[62ch]">{t("method.costBody", { budget: `$${AI_BUDGET_USD}` })}</p>
          <p className="mt-1 max-w-[62ch]" data-testid="cost-ca">
            {t("method.costCa", { spent: spentCa })}
          </p>
          {ilSpend !== undefined && (
            <p className="mt-1 max-w-[62ch]" data-testid="cost-il">
              {t("method.costIl", { spent: `$${ilSpend.toFixed(2)}` })}
            </p>
          )}
          {laterSpends.map(({ code, spent }) => (
            <p key={code} className="mt-1 max-w-[62ch]" data-testid={`cost-${code.toLowerCase()}`}>
              {t("method.costState", { state: t(`states.${code}`), spent: `$${spent.toFixed(2)}` })}
            </p>
          ))}
          {index && <p className="mt-1 text-ink-soft">{t("method.costAsOf", { date: formatDate(index.dataDate) })}</p>}
        </Section>

        <Section id="privacy" title={t("method.privacyTitle")}>
          <p className="max-w-[62ch]">{t("method.privacyBody")}</p>
        </Section>

        <Section id="credits" title={t("method.creditsTitle")}>
          <p className="max-w-[62ch]">{t("method.creditsBody")}</p>
          <p className="mt-2 max-w-[62ch]" data-testid="method-experts-link">
            {t("method.expertsIntro")}{" "}
            <Link href={`${href("/judges")}#${EXPERTS_ANCHOR}`} className="font-semibold text-ink underline">
              {t("judges.experts.title")}
            </Link>
          </p>
          <div className="mt-6 flex flex-col gap-8">
            {credits.map((section) => (
              <div key={section.title}>
                <h3 className="text-[1.1rem] font-bold" lang={creditLang(section.title)}>
                  {creditText(section.title)}
                </h3>
                <ul className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                  {section.items.map((item) => (
                    <li key={item.name} className="text-[0.95rem]">
                      {item.url ? (
                        <a href={item.url} className="font-semibold text-ink underline" rel="noopener noreferrer" lang={nameLang}>
                          {item.name}
                        </a>
                      ) : (
                        <span className="font-semibold" lang={nameLang}>
                          {item.name}
                        </span>
                      )}
                      {item.usedFor && (
                        <span className="block text-ink-soft" lang={creditLang(item.usedFor)}>
                          {creditText(item.usedFor)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      </div>
      <footer className="mt-16">
        <Link href={href("/story")} className="font-semibold text-ink underline">
          {t("story.methodLink")}
        </Link>
      </footer>
    </article>
  );
}
