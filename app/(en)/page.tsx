import Link from "next/link";
import type { CSSProperties } from "react";
import { noteAnchorId } from "@/lib/ui/note-mailto";
import { loadThreeCounts } from "@/lib/ui/three-counts";
import { datesText } from "@/lib/ui/data-dates";
import { loadManifest } from "@/lib/ui/research";
import { reuseIsCurrent, shareInWords } from "@/lib/ui/reuse";
import { lawExcerptFor } from "@/app/_lib/law";
import { pickProof } from "@/app/_lib/proof";
import { ChatbotStrip, FirstProof, LiveCheckBox, RulesTable, type RuleRow } from "@/components/home-first-screen";
import { SchoolSearch } from "@/components/school-search";
import { chatbotStrip } from "@/lib/ui/baseline";
import {
  loadAllResults,
  loadBaseline,
  loadDeadlaw,
  loadDraftCards,
  loadEvidence,
  loadIndex,
  loadReuse,
  loadRule,
  loadRules,
  loadSchool,
  loadWholeV2,
} from "@/lib/ui/data";
import { caRepealTotal } from "@/lib/ui/deadlaw";
import { evidenceFor } from "@/lib/ui/evidence";
import { lawCounts } from "@/lib/ui/laws";
import { liveIndexDates, loadStateResults, stateSummaries, totalHeadline } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";
import { formatNumber, getLang, href, t, tCount } from "@/lib/ui/i18n";
import { Motion } from "@/components/motion/motion";
import { HeroMotion } from "@/components/home/hero-motion";
import { HowScene } from "@/components/home/how-scene";
import { HomeScroll } from "@/components/home/home-scroll";
import { pickReel, ProofReel } from "@/components/home/proof-reel";
import "@/app/home.css";
import { HeroPage } from "@/components/home/hero-page";
import type { SignaturePage } from "@/components/home/signature-page-3d";
import { displayTitle } from "@/lib/ui/doc-title";
import { prefetchFor } from "@/lib/ui/prefetch";
import { newerTest } from "@/lib/ui/whole-v2";
import { HOME_EXAMPLE_CDS } from "@/lib/ui/home-example";

/** Each word in its own mask, so the headline can rise word by word from the first frame (pure CSS, app/home.css
 *  `.bh-w`; 768 px and up, motion allowed). The text and its spaces are unchanged for readers and search. */
function RiseWords({ text, from = 0 }: { text: string; from?: number }) {
  const words = text.trim().split(/\s+/);
  const lead = /^\s/.test(text) ? " " : "";
  return (
    <>
      {lead}
      {words.map((word, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span className="bh-w">
            <span style={{ "--i": from + i } as CSSProperties}>{word}</span>
          </span>
        </span>
      ))}
    </>
  );
}

/** "120 school handbooks": the count in red pen, the words after it in ink. Both rise out of a mask on load. */
function BigCount({ text, n }: { text: string; n: number }) {
  const shown = formatNumber(n);
  const [before, after] = text.split(shown, 2);
  return (
    <>
      {before}
      <span className="bh-w">
        <span className="tnum text-pen" style={{ "--i": 0 } as CSSProperties} data-hero-num data-value={n}>
          {shown}
        </span>
      </span>
      <span data-hero-words>
        <RiseWords text={after} from={1} />
      </span>
    </>
  );
}

/** "four states: California, Illinois, Minnesota and Oklahoma" (or the one state's name), in the page's language. */
function statesPhrase(names: readonly string[]): string {
  if (names.length < 2) return names[0] ?? "";
  const list = new Intl.ListFormat(getLang(), { type: "conjunction" }).format(names);
  // Spelled out for two to six states (messages home.numberWord), digits after that.
  const word = names.length <= 6 ? t(`home.numberWord.${names.length}`) : formatNumber(names.length);
  return tCount("home.fromStates", names.length, { word, list });
}

/** Every switched-on law with its handbook count, then the drafts by name and citation (never a count). */
function ruleRows(byLaw: ReturnType<typeof lawCounts>): RuleRow[] {
  const on = new Set(byLaw.map((c) => c.rule.id));
  const live: RuleRow[] = byLaw.map(({ rule, handbooks }) => ({
    id: rule.id,
    title: rule.title,
    jurisdiction: rule.jurisdiction,
    cite: rule.law.cite,
    url: rule.law.url,
    on: true,
    handbooks,
  }));
  const drafts: RuleRow[] = loadDraftCards()
    .filter((c) => !on.has(c.id))
    .map((c) => ({
      id: c.id,
      title: c.title,
      jurisdiction: c.jurisdiction,
      cite: c.law.cite,
      url: c.law.url ?? null,
      on: false,
      handbooks: null,
    }));
  return [...live, ...drafts];
}

export default function HomePage() {
  const results = loadAllResults();
  // The headline is every live state added up (each state's own index.json); a draft state is not counted.
  const states = stateSummaries();
  const headline = totalHeadline(states);
  const liveStates = states.filter((s) => s.live && s.counts);
  const stateNames = liveStates.map((s) => t(`states.${s.code}`));
  const repealed = caRepealTotal(loadDeadlaw());
  // The share of clear findings whose sentence appears in two or more districts (reuse.json totals), never typed.
  // Only when the file was built on today's findings (same date order, same count of clear findings), else no line.
  const reuse = loadReuse();
  const liveOthers = OTHER_STATES.filter((code) => liveStates.some((s) => s.code === code));
  const otherResults = liveOthers.map((code) => ({ code, results: loadStateResults(code) }));
  const siteClear = [...results, ...otherResults.flatMap((o) => o.results)].reduce(
    (sum, r) => sum + r.findings.filter((f) => f.level === "clear").length,
    0,
  );
  const share =
    reuse && reuseIsCurrent(reuse, [loadIndex()?.generatedAt, ...liveIndexDates()], siteClear)
      ? shareInWords(reuse.totals)
      : null;
  const baseline = loadBaseline();
  const strip = chatbotStrip(baseline);
  // The newer, harder test must sit beside the older one: without it the whole table stays off the page.
  const wholeV2 = loadWholeV2();
  const newer = wholeV2 && newerTest(wholeV2);
  // Home covers every state: California's laws counted on California results, then each state's on its own results.
  const rules = loadRules();
  const byLaw = [
    ...lawCounts(results, rules, "CA"),
    ...otherResults.flatMap(({ code, results: stateResults }) => lawCounts(stateResults, rules, code)),
  ];
  const index = loadIndex();
  const dates = datesText();

  // The home example (lib/ui/home-example.ts); the share picture uses the same one.
  const proof = pickProof(results, HOME_EXAMPLE_CDS);
  const proofRule = proof ? loadRule(proof.finding.ruleId) : null;
  const picture = proof ? evidenceFor(loadEvidence(), proof.finding.id)[0] : undefined;
  // The hero page is this same page: the real picture, the real quote, the real law.
  const signaturePage: SignaturePage | null =
    proof && picture && proofRule
      ? {
          image: picture.image,
          width: picture.width,
          height: picture.height,
          boxes: picture.boxes,
          quote: proof.finding.quote,
          title: displayTitle(proof.doc),
          pageLabel:
            proof.doc?.kind === "pdf" && proof.doc.pages > 0
              ? t("home.proofPageOf", { page: proof.finding.page, pages: proof.doc.pages })
              : t("school.page", { page: proof.finding.page }),
          cite: proofRule.law.cite,
        }
      : null;

  const read = formatNumber(headline.handbooksRead);
  const conflict = formatNumber(headline.handbooksWithConflict);
  // Two numbers a parent can use. The "quotes found word for word in our test" tile is gone (design polish): it
  // meant nothing to a parent, and the full test is on /method.
  const tiles = [
    { label: t("home.tileRead"), value: read },
    { label: t("home.tileConflict"), value: conflict },
  ];

  return (
    <Motion>
    <HomeScroll />
    <div className="flex flex-col gap-16 sm:gap-24">
      <div className="flex flex-col gap-10 sm:gap-12">
        {/* The first screen (round 5, DESIGN-GUIDE 4b): ONLY the headline, huge and edge to edge, and the one way in
            (the school search). The 3D handbook page sits beside it on wide screens. Everything else is one scroll down.
            Motion: components/home/hero-motion.tsx. Layout: app/home.css (bh-hero). */}
        <section aria-labelledby="headline" className="bh-hero" data-testid="home-hero">
          <HeroMotion>
            <div className="bh-hero-in">
              <h1 id="headline" className="bh-claim" data-hero-hide>
                <span className="bh-l1" data-testid="home-hero-big">
                  <BigCount text={tCount("home.heroBig", headline.handbooksWithConflict)} n={headline.handbooksWithConflict} />
                  {/* The red pen's stroke under the count: drawn once by the timeline, whole without JavaScript. */}
                  <svg aria-hidden viewBox="0 0 600 40" preserveAspectRatio="none" className="pen-stroke bh-stroke">
                    <path data-hero-stroke pathLength={1} d="M6 26 C120 12 260 30 380 18 S540 14 594 20" />
                  </svg>
                </span>{" "}
                <span className="bh-l2" data-hero-rest>
                  <RiseWords text={tCount("home.heroRest", headline.handbooksWithConflict)} from={3} />
                </span>
              </h1>
              {/* The school search, the one main action: right under the headline, first in the Tab order. */}
              <section aria-labelledby="find-school" className="hero-search bh-search" data-testid="home-search" data-hero-rise>
                <h2 id="find-school" className="sr-only">
                  {t("home.searchTitle")}
                </h2>
                {/* What the site does and for whom, in one plain sentence, before the search (job 097b variant). */}
                <p className="bh-explain" data-testid="home-hero-explain">
                  {t("home.heroExplain")}
                </p>
                <SchoolSearch
                  text={{
                    label: t("home.searchLabel"),
                    hint: t("home.searchHint"),
                    placeholder: t("home.searchPlaceholder"),
                    none: t("home.searchNone"),
                    countOne: t("home.searchCount.one"),
                    countOther: t("home.searchCount.other"),
                    loading: t("home.searchLoading"),
                    failed: t("home.searchFailed"),
                    linkHint: t("home.searchLinkHint"),
                    linkButton: t("home.searchLinkButton"),
                    states: { CA: t("states.CA"), IL: t("states.IL"), MN: t("states.MN"), OK: t("states.OK") },
                  }}
                />
                {/* A ready-made school, for anyone without a school in mind: its saved findings page (no live check). */}
                <p className="bh-sample">
                  <Link
                    href={href(`/school/${HOME_EXAMPLE_CDS}`)}
                    className="btn bh-sample-btn"
                    data-testid="home-hero-sample"
                  >
                    {t("home.heroSample")}
                  </Link>
                </p>
              </section>
              {/* The hero object (job 050): the real handbook page, big and tilted beside the headline on wide screens, under
                  the search on phones. HTML and CSS, so it is there from the first frame. */}
              {signaturePage && <HeroPage page={signaturePage} />}
            </div>
          </HeroMotion>
        </section>

        {/* (a) One scroll down: what the headline counts, the range behind it and the sample, in one statement that fills
            in as you scroll, then the two numbers, the date and "How I got this". */}
        <section className="bh-say" data-testid="home-say">
          <p className="bh-say-t" data-scrub-fill data-testid="home-subline">
            {t("home.subline", { read, states: statesPhrase(stateNames) })}
          </p>
          <div className="bh-say-facts">
            <p className="bh-for" data-testid="home-for">
              {t("home.forWhom")}
            </p>
            <dl className="bh-tiles" data-testid="home-tiles">
              {tiles.map((tile) => (
                <div key={tile.label} className="bh-tile">
                  <dt className="bh-tile-l">{tile.label}</dt>
                  <dd className="bh-tile-n tnum">{tile.value}</dd>
                </div>
              ))}
            </dl>
            <p className="bh-phone-line tnum" data-testid="home-phone-line">
              {t("home.phoneLine", { read, conflict })}
            </p>
            <p className="bh-small" data-testid="home-three-counts">
              {headline.handbooksFixed > 0 && <>{tCount("home.fixed", headline.handbooksFixed)} </>}
              {index && !index.benchmarked && <>{t("home.pendingTest")} </>}
              {t("threeCounts.homeLine", { handbooks: conflict, rows: formatNumber(loadThreeCounts().rows) })}{" "}
              <Link href={`${href("/method")}#three-counts`} prefetch={prefetchFor("/method")} className="font-semibold text-ink underline">
                {t("threeCounts.link")}
              </Link>
            </p>
            <p className="bh-small">
              {/* Every state's own data date (CA + IL Nov 26, MN + OK Nov 28) and the dataset release, not just California's. */}
              {dates && t("home.dataDate", { date: dates })}{" "}
              {t("home.datasetVersion", { version: loadManifest().version })}{" "}
              <Link
                href={href("/method")}
                prefetch={prefetchFor("/method")}
                className="font-semibold text-ink underline decoration-pen decoration-2 hover:decoration-ink"
                data-testid="home-how-got"
              >
                {t("home.howGotThis")}
              </Link>
            </p>
          </div>
        </section>

        {/* One real finding, step by step: the school's page, the marked sentence, the law, then you check it. */}
        {proof && (
          <HowScene
            title={t("home.proofEyebrow")}
            steps={[t("home.howStep1"), t("home.howStep2"), t("home.howStep3"), t("home.howStep4")]}
          >
            <FirstProof
              finding={proof.finding}
              doc={proof.doc}
              school={loadSchool(proof.finding.cds)}
              rule={proofRule}
              excerpt={lawExcerptFor(proofRule)}
              picture={picture}
            />
            <p className="mt-3 text-[0.95rem]" data-testid="home-note-link" data-part="act">
              <Link
                href={`${href(`/school/${proof.finding.cds}`)}#${noteAnchorId(proof.finding.id)}`}
                className="font-semibold text-ink underline decoration-ink-soft hover:decoration-pen"
              >
                {t("note.seeIt")}
              </Link>
            </p>
          </HowScene>
        )}

        <ProofReel
          items={pickReel(results, loadEvidence(), proof?.finding.id)}
          school={loadSchool}
          rule={loadRule}
        />
      </div>

      {/* The tail (job 050): one warm closing band from the paste-a-link box down to the name. Same content, bigger. */}
      <div className="bh-tail" data-testid="home-tail">
        <LiveCheckBox />
        {share && (
          <p className="max-w-[60ch] text-[1.08rem] font-semibold" data-testid="home-share">
            {t("home.shareLine", { oneIn: formatNumber(share.oneIn) })}{" "}
            <span className="font-normal text-ink-soft">
              {t("home.shareCount", { n: formatNumber(share.n), of: formatNumber(share.of) })}
            </span>
          </p>
        )}
        {repealed && (
          <p className="max-w-[60ch] text-[1.08rem] font-semibold" data-testid="home-repealed">
            {tCount("repealed.homeLine", repealed.handbooks, {
              schools: tCount("repealed.schools", repealed.schools),
            })}{" "}
            <Link href={href("/repealed")} prefetch={prefetchFor("/repealed")} className="text-ink underline">
              {t("repealed.homeLink")}
            </Link>
          </p>
        )}

      <RulesTable rows={ruleRows(byLaw)} />
      {/* Below the search and the laws: the 15-second readers called this table "for techies" (ui-4 step 2). */}
      {strip && newer && <ChatbotStrip strip={strip} newer={newer} />}

      <section aria-labelledby="how" className="rule-top">
        <h2 id="how" className="display section-title">
          {t("home.howTitle")}
        </h2>
        {/* One plain paragraph instead of a "1, 2, 3" step row; the page above already shows it working. */}
        <p className="mt-5 max-w-[62ch] text-[1.15rem] leading-relaxed text-ink" data-testid="home-how">
          {t("home.howPlain")}
        </p>
        <p className="mt-8">
          <Link
            href={href("/method")}
            prefetch={prefetchFor("/method")}
            className="btn"
          >
            {t("home.methodLink")}
          </Link>
        </p>
        <p className="mt-4">
          <Link href={href("/how-we-check")} className="font-semibold text-ink underline" data-testid="home-self-checks">
            {t("selfChecks.linkFromMethod")}
          </Link>
        </p>
        <p className="mt-4">
          <Link href={href("/research")} className="font-semibold text-ink underline" data-testid="home-research">
            {t("home.researchLink")}
          </Link>
        </p>
      </section>

      {/* (d) The close: one question, one way in (the paste-a-link check stays as a quiet second line), and the name
          drifting huge and pale behind it. */}
      <section aria-labelledby="close-title" className="bh-close" data-testid="home-close">
        <span aria-hidden className="bh-bgword" data-bgword>
          By the Book
        </span>
        <h2 id="close-title" className="bh-close-t">
          {t("home.title")}
        </h2>
        <p className="bh-close-acts">
          <a href="#find-school" className="btn">
            {t("home.searchTitle")}
          </a>
          <Link href={href("/check")} prefetch={prefetchFor("/check")} className="bh-close-link">
            {t("site.navCheck")}
          </Link>
        </p>
      </section>
      </div>
    </div>
    </Motion>
  );
}
