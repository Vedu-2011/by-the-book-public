// /story — made to be screen-recorded for the video (docs/VIDEO-SCRIPT.md), one full-screen step per shot:
// 1 the home page's example sentence · 2 the law · 3 the saved copies · 4 California's numbers + map · 5 Illinois (its numbers,
// one quote and its law; "coming soon" until its card is on) · 6 how it works · 7 how often it's right (California's
// test beside Illinois's) · 8 the laws next. Every number and sentence comes from public-data or the rule cards.
// Not in the nav; linked from /method only. A step whose data is missing is left out rather than faked.
import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import type { SchoolResult } from "@/lib/schema";
import { lawExcerptFor } from "@/app/_lib/law";
import { DEFIANCE_LAW, FEATURED_DEFIANCE_CDS, pickLawProof, pickProof } from "@/app/_lib/proof";
import { labelledBenchRows } from "@/components/accuracy-test";
import { HOME_EXAMPLE_CDS } from "@/lib/ui/home-example";
import { HandbookPage, LawSlip, ProofPair } from "@/components/handbook-page";
import { CheckNext, lawName } from "@/components/laws";
import { SavedCopies } from "@/components/saved-copies";
import { TimeRow } from "@/components/time-row";
import { HowChecked } from "@/components/how-checked";
import { howChecked } from "@/lib/ui/logic";
import { timeRow } from "@/lib/ui/history";
import { Mark } from "@/components/site-chrome";
import { StoryDeck } from "@/components/story-deck";
import { StoryMap } from "@/components/story-map";
import { lawStartOf } from "@/engine/archive/timeline";
import geo from "@/lib/ui/geo/ca-counties.json";
import {
  loadAllResults,
  loadBench,
  loadDeadlaw,
  loadDraftCards,
  loadIndex,
  loadRule,
  loadRules,
  loadHistoryRow,
  loadLogicChecks,
  loadSavedHistory,
  loadSchool,
  loadSchools,
} from "@/lib/ui/data";
import { dataText } from "@/lib/ui/data-es";
import { cardText, formatDate, formatNumber, getLang, t, tCount } from "@/lib/ui/i18n";
import { BUCKET_FILL, countyKey, countyStats } from "@/lib/ui/map";
import { type LawCount, lawCounts, onLaws, upcomingLaws } from "@/lib/ui/laws";
import { isIlLive, loadIlBench, loadIlIndex, loadIlResults, loadIlSchool, loadStateLawText } from "@/lib/ui/state-data";
import { pipelineSteps, storyLaws } from "@/lib/ui/story";
import { CA_REPEAL_ID, caRepealTotal, repealedHandbooks } from "@/lib/ui/deadlaw";
import { displayTitle } from "@/lib/ui/doc-title";

export function generateMetadata(): Metadata {
  return {
    title: t("story.title"),
    description: t("story.description"),
    robots: { index: false },
  };
}

// Same colors and words as the /map legend.
const MAP_LEGEND = [
  { key: "map.legendNotRead", fill: null },
  ...BUCKET_FILL.map((fill, i) => ({ key: `map.legend${i}`, fill })),
];

const SLIDE = "flex min-h-[100svh] snap-start flex-col justify-center px-6 pt-16 pb-28 sm:px-12 lg:px-20 lg:pb-16";
const BIG = "display text-[clamp(2.2rem,4.6vw,5.2rem)] leading-[1.02]";

/** "1,381 handbooks read." with the highlighter on the number. */
function Marked({ text, n }: { text: string; n: number }) {
  const shown = formatNumber(n);
  const [before, after] = text.split(shown, 2);
  return (
    <>
      {before}
      <span className="marker tnum">{shown}</span>
      {after}
    </>
  );
}

interface Slide {
  key: string;
  /** id of the slide's heading */
  labelId: string;
  dark?: boolean;
  /** The node is already a labelled <section> (saved copies), so the slide wrapper is a plain div: one landmark, not two. */
  ownLandmark?: boolean;
  node: ReactNode;
}

/**
 * Step 5: Illinois, right after California's numbers. Only once its card is "on" (isIlLive) does it show Illinois's
 * own counts (its index.json), one real clear Illinois finding and the 105 ILCS 5/27-715 slip ("not legal advice" stays
 * once in the deck, on step 2); until then it says
 * "Illinois: coming soon" and shows no Illinois quote or number.
 */
function illinoisSlide(): Slide {
  const rule = isIlLive() ? onLaws(loadRules(), "IL")[0] : undefined;
  const index = rule ? loadIlIndex() : null;
  const proof = rule ? pickProof(loadIlResults(), "") : null;
  const school = proof ? loadIlSchool(proof.finding.cds) : null;
  if (!rule || !index || !proof || !school) {
    return {
      key: "illinois",
      labelId: "story-illinois",
      node: (
        <div className="mx-auto w-full max-w-[1400px]">
          <h2 id="story-illinois" className={BIG}>
            {t("story.ilSoon")}
          </h2>
          <p className="mt-8 max-w-[48ch] text-[clamp(1.2rem,1.7vw,1.9rem)] leading-snug font-semibold">
            {t("il.intro")}
          </p>
          <p className="mt-4 max-w-[56ch] text-[clamp(1rem,1.3vw,1.4rem)] text-ink-soft">{t("il.soonBody")}</p>
        </div>
      ),
    };
  }
  const { finding, doc } = proof;
  const pageLabel =
    doc?.kind === "pdf" && doc.pages > 0
      ? t("home.proofPageOf", { page: finding.page, pages: doc.pages })
      : t("school.page", { page: finding.page });
  return {
    key: "illinois",
    labelId: "story-illinois",
    node: (
      <div className="mx-auto w-full max-w-[1500px]">
        <h2 id="story-illinois" className="text-[clamp(1.1rem,1.5vw,1.6rem)] font-semibold text-ink-soft">
          {t("story.ilTitle")}
        </h2>
        <p className="display mt-4 max-w-[30ch] text-[clamp(1.9rem,3.4vw,3.9rem)] leading-[1.05]">
          <Marked text={tCount("il.read", index.counts.handbooksRead)} n={index.counts.handbooksRead} />{" "}
          <Marked
            text={tCount("il.conflict", index.counts.handbooksWithConflict)}
            n={index.counts.handbooksWithConflict}
          />
        </p>
        <div className="mt-8">
          <ProofPair
            layout="side"
            label={t("school.compareLaw")}
            sheet={
              <HandbookPage
                className="!bg-paper"
                title={displayTitle(doc)}
                pageLabel={pageLabel}
                quote={finding.quote}
                quoteLabel={t("school.quoteLabel")}
              >
                <p className="font-semibold text-ink">
                  {t("story.s1Caption", { school: school.name, district: school.district, page: pageLabel })}
                </p>
              </HandbookPage>
            }
            slip={
              <LawSlip
                heading={t("il.slipHeading", { cite: rule.law.cite })}
                excerpt={loadStateLawText(rule)}
                plain={cardText(rule.plain, getLang())}
              />
            }
          />
        </div>
      </div>
    ),
  };
}

/**
 * The second California law, right after the numbers: one real sentence (reread by an AI assistant, see FEATURED_DEFIANCE_CDS) next
 * to § 48900(k), with how many handbooks have a clear match. Only while that card is on and has a clear result.
 */
function defianceSlide(results: readonly SchoolResult[], counts: readonly LawCount[]): Slide | null {
  const law = counts.find((c) => c.rule.id === DEFIANCE_LAW);
  const proof = law ? pickLawProof(results, DEFIANCE_LAW, FEATURED_DEFIANCE_CDS) : null;
  const school = proof ? loadSchool(proof.finding.cds) : null;
  if (!law || !proof || !school) return null;
  const name = lawName(law.rule);
  const pageLabel =
    proof.doc?.kind === "pdf" && proof.doc.pages > 0
      ? t("home.proofPageOf", { page: proof.finding.page, pages: proof.doc.pages })
      : t("school.page", { page: proof.finding.page });
  return {
    key: "defiance",
    labelId: "story-defiance",
    node: (
      <div className="mx-auto w-full max-w-[1500px]">
        <h2 id="story-defiance" className="text-[clamp(1.1rem,1.5vw,1.6rem)] font-semibold text-ink-soft">
          {t("states.CA")}
        </h2>
        <p className={`${BIG} mt-4 max-w-[24ch]`} lang={name.lang}>
          {name.text}
        </p>
        <p className="mt-4 mb-8 text-[clamp(1.1rem,1.5vw,1.6rem)] font-semibold tnum">
          <Marked text={tCount("laws.byLawCount", law.handbooks)} n={law.handbooks} />
        </p>
        <ProofPair
            layout="side"
          label={t("school.compareLaw")}
          sheet={
            <HandbookPage
                className="!bg-paper"
              title={displayTitle(proof.doc)}
              pageLabel={pageLabel}
              quote={proof.finding.quote}
              quoteLabel={t("school.quoteLabel")}
            >
              <p className="text-ink-soft">
                {t("story.s1Caption", { school: school.name, district: school.district, page: pageLabel })}
              </p>
            </HandbookPage>
          }
          slip={
            <LawSlip
              heading={t("school.conflictLine", { cite: law.rule.law.cite })}
              excerpt={lawExcerptFor(law.rule)}
            />
          }
        />
      </div>
    ),
  };
}

/**
 * Handbooks that still print the recess rule SB 291 repealed (public-data/live/deadlaw.json): the count, and the first
 * one that states the old rule itself, quoted from its page. Only when the finder found at least one.
 */
function repealedSlide(results: readonly SchoolResult[]): Slide | null {
  const file = loadDeadlaw();
  const total = caRepealTotal(file);
  const first = total ? repealedHandbooks(file, CA_REPEAL_ID, results, loadSchool)[0] : undefined;
  if (!total || !first) return null;
  const who = first.district?.name ?? first.schools[0]?.name ?? "";
  return {
    key: "repealed",
    labelId: "story-repealed",
    node: (
      <div className="mx-auto grid w-full max-w-[1500px] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <h2 id="story-repealed" className="text-[clamp(1.1rem,1.5vw,1.6rem)] font-semibold text-ink-soft">
            {t("repealed.title")}
          </h2>
          <p className={`${BIG} mt-4 max-w-[22ch]`}>
            <Marked
              text={tCount("repealed.headline", total.handbooks, {
                schools: tCount("repealed.schools", total.schools),
              })}
              n={total.handbooks}
            />
          </p>
          <p className="mt-6 text-[clamp(1.1rem,1.4vw,1.5rem)] font-semibold">
            {t("repealed.since", { date: formatDate(total.effectiveDate) })}
          </p>
        </div>
        <HandbookPage
                className="!bg-paper"
          title={first.doc ? displayTitle(first.doc) : first.row.title}
          pageLabel={t("school.page", { page: first.row.page })}
          quote={first.row.quote}
          quoteLang={first.doc?.lang === "es" ? "es" : "en"}
          quoteLabel={t("school.quoteLabel")}
        >
          <p className="text-ink-soft">
            {who} · {t("school.readOn", { date: formatDate(first.row.dateRead) })}
          </p>
          <p className="text-ink-soft">{t("repealed.mayUpdated")}</p>
        </HandbookPage>
      </div>
    ),
  };
}

export default function StoryPage() {
  const results = loadAllResults();
  const index = loadIndex();
  const proof = pickProof(results, HOME_EXAMPLE_CDS);
  const school = proof ? loadSchool(proof.finding.cds) : null;
  const rule = proof ? loadRule(proof.finding.ruleId) : null;
  const history = proof ? loadSavedHistory([proof.finding]) : null;
  // The small dated row (public-data/live/history) under the sentence; none when the Archive has no copy.
  // The short time row only when the fuller saved-copies step is missing: two archives with different dates confuse.
  const sentenceTimes = proof && !history ? timeRow(loadHistoryRow(proof.finding)) : null;
  const bench = loadBench();
  const rows = bench && index?.benchmarked ? labelledBenchRows(bench).filter((r) => r.precision !== null) : [];
  const ilBench = loadIlBench();
  const ilRows =
    ilBench && isIlLive() && loadIlIndex()?.benchmarked
      ? labelledBenchRows(ilBench).filter((r) => r.precision !== null)
      : [];
  const rules = loadRules();
  const drafts = loadDraftCards();
  // Each state's laws under its own name, California first; a state with no card at all is left out.
  // Laws checked now, under each state's name; everything not on yet goes in one calm "What I check next" strip.
  const lawGroups = (["CA", "IL"] as const)
    .map((code) => ({ code, laws: storyLaws(rules, drafts, code).filter((l) => l.stage === "now") }))
    .filter((g) => g.laws.length > 0);
  const upcoming = upcomingLaws(rules, drafts);
  // Per-law counts only when more than one California law is on (one law = the headline already says it).
  const caLawCounts = lawCounts(results, rules, "CA");

  const stats = countyStats(loadSchools(), results);
  const mapCounties = geo.counties.map((c) => ({
    fips: c.fips,
    d: c.d,
    bucket: stats.get(countyKey(c.name))?.bucket ?? null,
  }));

  const pageLabel =
    proof?.doc?.kind === "pdf" && proof.doc.pages > 0
      ? t("home.proofPageOf", { page: proof.finding.page, pages: proof.doc.pages })
      : proof
        ? t("school.page", { page: proof.finding.page })
        : "";

  const slides: Slide[] = [];

  if (proof && school) {
    slides.push({
      key: "sentence",
      labelId: "story-sentence",
      dark: true,
      node: (
        <div className="mx-auto w-full max-w-[1200px]">
          <h2 id="story-sentence" className="mb-8 text-[clamp(1rem,1.4vw,1.5rem)] font-semibold text-paper/85">
            {t("story.s1Title")}
          </h2>
          <div className="sheet !bg-paper px-7 py-9 sm:px-14 sm:py-14">
            <p className="mb-6 text-right text-[clamp(0.9rem,1vw,1.15rem)] font-semibold text-ink tnum">{pageLabel}</p>
            <blockquote className="font-law text-[clamp(1.7rem,3.2vw,3.5rem)] leading-[1.5] text-ink">
              <span className="marker marker-draw">{proof.finding.quote}</span>
            </blockquote>
          </div>
          <p className="mt-8 text-[clamp(1rem,1.3vw,1.4rem)] text-paper/85">
            {t("story.s1Caption", { school: school.name, district: school.district, page: pageLabel })}
          </p>
          {/* Which handbook, the day it was read, and the school's own file (the wording rule: always show the source). */}
          <p data-testid="story-source" className="mt-2 text-[clamp(0.95rem,1.1vw,1.2rem)] text-paper/85">
            {displayTitle(proof.doc)}
            {proof.doc?.fetchedAt && <> · {t("school.readOn", { date: formatDate(proof.doc.fetchedAt) })}</>}
            {" · "}
            <a href={proof.finding.sourceUrl} className="text-paper underline">
              {t("school.openFile")}
            </a>
          </p>
          {sentenceTimes && (
            <div className="mt-5 text-[clamp(0.95rem,1.1vw,1.2rem)]">
              <TimeRow row={sentenceTimes} tone="dark" />
            </div>
          )}
        </div>
      ),
    });
  }

  if (proof && rule) {
    slides.push({
      key: "law",
      labelId: "story-law",
      node: (
        <div className="mx-auto w-full max-w-[1500px]">
          <h2 id="story-law" className={`${BIG} mb-10 max-w-[22ch]`}>
            {t("story.s2Title", { date: formatDate(history?.lawStart ?? lawStartOf(rule)) })}
          </h2>
          <div className="lg:[zoom:1.2]">
            <ProofPair
            layout="side"
              label={t("school.compareLaw")}
              sheet={
                <HandbookPage
                className="!bg-paper"
                  title={displayTitle(proof.doc)}
                  pageLabel={pageLabel}
                  quote={proof.finding.quote}
                  quoteLabel={t("school.quoteLabel")}
                />
              }
              slip={
                <LawSlip
                  heading={t("school.conflictLine", { cite: rule.law.cite })}
                  excerpt={lawExcerptFor(rule)}
                  plain={cardText(rule.plain, getLang())}
                >
                  <p className="mt-4 font-bold text-ink">{t("school.notAdvice")}</p>
                </LawSlip>
              }
            />
          </div>
        </div>
      ),
    });
  }

  // How the sentence was checked (the logic check), only where both paths say clear: its own step.
  const checked = proof ? howChecked(loadLogicChecks(), proof.finding, school ?? undefined) : null;
  if (checked && rule) {
    slides.push({
      key: "checked",
      labelId: "story-checked",
      node: (
        <div className="mx-auto w-full max-w-[1300px] text-[clamp(1rem,1.2vw,1.35rem)]">
          <h2 id="story-checked" className={`${BIG} mb-6`}>
            {t("howChecked.title")}
          </h2>
          <div className="rule-top">
            <HowChecked data={checked} lawCite={rule.law.cite} lawUrl={rule.law.url} idSuffix="story" bare />
          </div>
        </div>
      ),
    });
  }

  if (history) {
    slides.push({
      key: "copies",
      labelId: "story-copies-title",
      ownLandmark: true,
      node: (
        <div className="mx-auto w-full max-w-[1400px] lg:[zoom:1.3]">
          <SavedCopies history={history} id="story-copies" />
        </div>
      ),
    });
  }

  if (index) {
    slides.push({
      key: "numbers",
      labelId: "story-numbers",
      node: (
        <div className="mx-auto grid w-full max-w-[1500px] items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div>
            <h2 id="story-numbers" className="text-[clamp(1.1rem,1.5vw,1.6rem)] font-semibold text-ink-soft">
              {t("story.s4Title")}
            </h2>
            <p className={`${BIG} mt-5`}>
              <Marked text={tCount("home.read", index.counts.handbooksRead)} n={index.counts.handbooksRead} />{" "}
              <Marked
                text={tCount("home.conflict", index.counts.handbooksWithConflict)}
                n={index.counts.handbooksWithConflict}
              />
            </p>
            {caLawCounts.length > 1 && (
              <div className="mt-8">
                <h3 className="text-[clamp(1rem,1.2vw,1.3rem)] font-semibold text-ink-soft">{t("laws.byLawTitle")}</h3>
                <ul className="mt-3 flex flex-col gap-3">
                  {caLawCounts.map(({ rule: law, handbooks }) => (
                    <li key={law.id} className="flex flex-col">
                      <span className="text-[clamp(1.1rem,1.5vw,1.6rem)] font-semibold" lang={lawName(law).lang}>
                        {lawName(law).text}
                      </span>
                      <span className="text-[clamp(1rem,1.2vw,1.3rem)] tnum">
                        {tCount("laws.byLawCount", handbooks)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[0.95rem] text-ink-soft">{t("laws.byLawNote")}</p>
              </div>
            )}
            <p className="mt-6 text-[clamp(1rem,1.2vw,1.3rem)] text-ink-soft">
              {t("home.dataDate", { date: formatDate(index.dataDate) })}
            </p>
          </div>
          <figure className="flex flex-col items-center gap-3">
            <StoryMap
              width={geo.width}
              height={geo.height}
              counties={mapCounties}
              label={t("story.s4Map")}
              className="h-auto max-h-[72svh] w-full max-w-[30rem]"
            />
            <figcaption>
              <ul className="flex max-w-[34rem] flex-wrap justify-center gap-x-4 gap-y-1.5 text-[0.95rem]">
                {MAP_LEGEND.map((l) => (
                  <li key={l.key} className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="inline-block h-4 w-6 rounded"
                      style={
                        l.fill === null
                          ? { backgroundImage: "repeating-linear-gradient(45deg, #f4f6f9 0 3px, #b7c3d1 3px 5px)" }
                          : { background: l.fill }
                      }
                    />
                    {t(l.key)}
                  </li>
                ))}
              </ul>
            </figcaption>
          </figure>
        </div>
      ),
    });

    const defiance = defianceSlide(results, caLawCounts);
    if (defiance) slides.push(defiance);
    const repealed = repealedSlide(results);
    if (repealed) slides.push(repealed);

    slides.push(illinoisSlide());

    slides.push({
      key: "how",
      labelId: "story-how",
      node: (
        <div className="mx-auto w-full max-w-[1600px]">
          <h2 id="story-how" className={BIG}>
            {t("story.s5Title")}
          </h2>
          <p className="mt-4 max-w-[60ch] text-[clamp(1.1rem,1.5vw,1.6rem)] leading-snug font-semibold">
            {t("story.s5Tagline")}
          </p>
          <ol className="mt-10 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {pipelineSteps(index).map((step, i) => (
              <li
                key={step.key}
                className={`flex flex-col gap-2 rounded-md p-5 ${
                  step.by === "ai" ? "bg-pen-wash" : "bg-paper"
                }`}
              >
                <span className="flex items-center justify-between text-[0.9rem] font-bold text-ink-soft">
                  <span className="tnum">{i + 1}</span>
                  <span
                    className={`tag ${step.by === "ai" ? "bg-ink text-pen-tint" : "bg-desk text-ink"}`}
                  >
                    {t(`story.by.${step.by}`)}
                  </span>
                </span>
                <h3 className="text-[clamp(1.15rem,1.4vw,1.5rem)] font-bold">{step.title}</h3>
                {step.figure && (
                  <p className="display text-[clamp(2rem,2.8vw,3.2rem)] leading-none tnum">{step.figure}</p>
                )}
                <p className="text-[clamp(0.95rem,1vw,1.1rem)] text-ink-soft">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      ),
    });
  }

  // California's test and Illinois's test side by side; each state's numbers come from its own bench file.
  const benchGroups = [
    {
      code: "CA" as const,
      wording: bench?.publicWording ?? null,
      rows,
      law: onLaws(rules, "CA")[0],
    },
    {
      code: "IL" as const,
      wording: ilBench?.publicWording ?? null,
      rows: ilRows,
      law: isIlLive() ? onLaws(rules, "IL")[0] : undefined,
    },
  ].filter((g) => g.rows.length > 0);

  if (benchGroups.length > 0) {
    slides.push({
      key: "accuracy",
      labelId: "story-accuracy",
      node: (
        <div className="mx-auto w-full max-w-[1600px]">
          <h2 id="story-accuracy" className={BIG}>
            {t("story.s6Title")}
          </h2>
          <div
            className="mt-8 grid gap-8 lg:[grid-template-columns:var(--bench-cols)]"
            style={
              {
                "--bench-cols": benchGroups.map((g) => `minmax(0,${g.rows.length}fr)`).join(" "),
              } as CSSProperties
            }
          >
            {benchGroups.map((group) => (
              <div key={group.code} data-bench-state={group.code}>
                <h3 className="text-[clamp(1.2rem,1.6vw,1.8rem)] font-bold">
                  {t(`states.${group.code}`)}
                  {group.law && (
                    <span
                      className="block text-[clamp(1rem,1.25vw,1.4rem)] font-semibold text-ink-soft"
                      lang={lawName(group.law).lang}
                    >
                      {lawName(group.law).text}
                    </span>
                  )}
                </h3>
                {group.wording && (
                  <p className="mt-2 max-w-[60ch] text-[clamp(1rem,1.15vw,1.25rem)] leading-snug" lang={dataText(group.wording).lang}>
                    {dataText(group.wording).text}
                  </p>
                )}
                <ul
                  className="mt-5 grid gap-4 sm:[grid-template-columns:var(--row-cols)]"
                  style={
                    {
                      "--row-cols": `repeat(${group.rows.length},minmax(0,1fr))`,
                    } as CSSProperties
                  }
                >
                  {group.rows.map((row) => (
                    <li
                      key={row.keyId}
                      className="rule-top"
                    >
                      <p className="display text-[clamp(2rem,3vw,3.6rem)] leading-none tnum">
                        {t("story.s6Right", {
                          right: formatNumber(row.clearRight),
                          of: formatNumber(row.clearPredicted),
                        })}
                      </p>
                      <p className="mt-2 text-[clamp(1rem,1.1vw,1.2rem)] font-semibold">{t("story.s6RightLabel")}</p>
                      <p className="mt-3 text-ink-soft">
                        {row.label}. {t(row.group === "frozen" ? "method.testGroupFrozen" : "method.testGroupDev")}:{" "}
                        {formatNumber(row.decided)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ),
    });
  }

  if (lawGroups.length > 0) {
    slides.push({
      key: "laws",
      labelId: "story-laws",
      node: (
        <div className="mx-auto w-full max-w-[1400px]">
          <h2 id="story-laws" className={BIG}>
            {t("story.s7Title")}
          </h2>
          <div className="mt-4 flex flex-col gap-2">
            {lawGroups.map((group) => (
              <div key={group.code} data-state={group.code}>
                {lawGroups.length > 1 && (
                  <h3 className="text-[clamp(1rem,1.2vw,1.3rem)] font-semibold text-ink-soft">
                    {t(`states.${group.code}`)}
                  </h3>
                )}
                <ul className="mt-2 flex flex-col gap-1.5">
                  {group.laws.map((law) => (
                    <li key={law.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <span className="tag bg-ink text-pen-tint">
                        {t(`story.stage.${law.stage}`)}
                      </span>
                      <span className="text-[clamp(1.05rem,1.3vw,1.45rem)] font-semibold" lang={lawName(law).lang}>
                        {lawName(law).text}
                      </span>
                      <span className="text-[clamp(0.95rem,1.1vw,1.2rem)] text-ink-soft">{law.cite}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <CheckNext laws={upcoming} headingId="story-next" size="story" className="mt-4" />
          <p className="mt-4 max-w-[30ch] text-[clamp(1.5rem,2.6vw,2.8rem)] lg:max-w-none lg:text-[2rem] leading-tight font-bold">
            {t("story.ending")}
          </p>
          <p className="mt-4 flex items-center gap-3">
            <Mark className="h-12 w-auto" />
            <span className="display text-[clamp(1.8rem,2.4vw,2.6rem)]">{t("site.name")}</span>
          </p>
        </div>
      ),
    });
  }

  return (
    <StoryDeck
      count={slides.length}
      text={{
        label: t("story.deckLabel"),
        prev: t("story.prev"),
        next: t("story.next"),
        counter: t("story.counter"),
        hint: t("story.hint"),
        exit: t("story.exit"),
      }}
    >
      <h1 className="sr-only">
        {t("site.name")}: {t("story.title")}
      </h1>
      {slides.map((s, i) => {
        const className = `${SLIDE} ${s.dark ? "bg-ink" : ""}`;
        return s.ownLandmark ? (
          <div key={s.key} data-slide={i} className={className}>
            {s.node}
          </div>
        ) : (
          <section key={s.key} data-slide={i} aria-labelledby={s.labelId} className={className}>
            {s.node}
          </section>
        );
      })}
    </StoryDeck>
  );
}
