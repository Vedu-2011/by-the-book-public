import Link from "next/link";
import { noteAnchorId } from "@/lib/ui/note-mailto";
import { loadThreeCounts } from "@/lib/ui/three-counts";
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
} from "@/lib/ui/data";
import { caRepealTotal } from "@/lib/ui/deadlaw";
import { evidenceFor } from "@/lib/ui/evidence";
import { lawCounts } from "@/lib/ui/laws";
import { liveIndexDates, loadStateResults, stateSummaries, totalHeadline } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";
import { formatDate, formatNumber, getLang, href, t, tCount } from "@/lib/ui/i18n";
import { prefetchFor } from "@/lib/ui/prefetch";
import { HOME_EXAMPLE_CDS } from "@/lib/ui/home-example";

/** "{n} handbooks read." with the number in the accent colour (polish 2: no tinted box behind it). */
function Count({ text, n }: { text: string; n: number }) {
  const shown = formatNumber(n);
  const [before, after] = text.split(shown, 2);
  return (
    <>
      {before}
      <span className="tnum text-brick">{shown}</span>
      {after}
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
  // Home covers every state: California's laws counted on California results, then each state's on its own results.
  const rules = loadRules();
  const byLaw = [
    ...lawCounts(results, rules, "CA"),
    ...otherResults.flatMap(({ code, results: stateResults }) => lawCounts(stateResults, rules, code)),
  ];
  const index = loadIndex();
  const latest =
    index?.dataDate ??
    results
      .map((r) => r.checkedAt)
      .sort()
      .at(-1);

  // The home example (lib/ui/home-example.ts); the share picture uses the same one.
  const proof = pickProof(results, HOME_EXAMPLE_CDS);
  const proofRule = proof ? loadRule(proof.finding.ruleId) : null;
  const picture = proof ? evidenceFor(loadEvidence(), proof.finding.id)[0] : undefined;

  const read = formatNumber(headline.handbooksRead);
  const conflict = formatNumber(headline.handbooksWithConflict);
  // Two numbers a parent can use. The "quotes found word for word in our test" tile is gone (design polish): it
  // meant nothing to a parent, and the full test is on /method.
  const tiles = [
    { label: t("home.tileRead"), value: read },
    { label: t("home.tileConflict"), value: conflict },
  ];

  const steps = [1, 2, 3].map((i) => ({
    title: t(`home.how${i}Title`),
    body: t(`home.how${i}Body`),
  }));

  return (
    <div className="flex flex-col gap-16 sm:gap-24">
      <div className="flex flex-col gap-10 sm:gap-12">
        <section
          aria-labelledby="headline"
          className="grid items-start gap-3 sm:gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-x-16 lg:gap-y-6"
        >
          {/* Laptop: this block's children join the grid (lg:contents) and line up as headline, search, who it is for,
              numbers, subline; a phone keeps today's order (headline, the finding, then the search). */}
          <div className="flex flex-col lg:contents">
            <h1 id="headline" className="display text-[1.45rem] leading-[1.15] sm:text-[2.4375rem] sm:leading-[1.15] lg:order-1 lg:col-start-1 lg:text-[3.1rem] lg:leading-[1.08]">
              {/* A shorter sentence on a phone so the headline stays within two lines. */}
              <span className="sm:hidden">
                <Count text={tCount("home.headlinePhone", headline.handbooksWithConflict)} n={headline.handbooksWithConflict} />
              </span>
              <span className="hidden sm:inline">
                <Count text={tCount("home.headline", headline.handbooksWithConflict)} n={headline.handbooksWithConflict} />
              </span>
            </h1>
            <p className="mt-3 text-[1.15rem] font-semibold text-ink sm:mt-4 sm:text-[1.3rem] lg:order-3 lg:col-start-1 lg:mt-0" data-testid="home-for">
              {t("home.forWhom")}
            </p>
            <p className="mt-2 text-[1.1rem] font-semibold sm:hidden" data-testid="home-phone-line">
              {t("home.phoneLine", { read, conflict })}
            </p>
            <p className="mt-5 hidden max-w-[48ch] text-[1.15rem] text-ink-soft sm:block lg:order-5 lg:col-start-1 lg:mt-0" data-testid="home-subline">
              {t("home.subline", { read, states: statesPhrase(stateNames) })}
            </p>
          </div>
          {/* The school search, the one main action: right under the headline on every screen, and first in the Tab order. */}
          <section aria-labelledby="find-school" className="max-w-2xl lg:order-2 lg:col-start-1" data-testid="home-search">
            <h2 id="find-school" className="sr-only">
              {t("home.searchTitle")}
            </h2>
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
          </section>
          {proof && (
            <div className="lg:order-first lg:col-start-2 lg:row-span-6 lg:row-start-1">
              <FirstProof
                finding={proof.finding}
                doc={proof.doc}
                school={loadSchool(proof.finding.cds)}
                rule={proofRule}
                excerpt={lawExcerptFor(proofRule)}
                picture={picture}
              />
              <p className="mt-3 text-[0.95rem]" data-testid="home-note-link">
                <Link href={`${href(`/school/${proof.finding.cds}`)}#${noteAnchorId(proof.finding.id)}`} className="font-semibold text-ink underline">
                  {t("note.seeIt")}
                </Link>
              </p>
            </div>
          )}
          {/* The two numbers, as plain figures under a short ink rule (no boxes). Laptop only; a phone has one line. */}
          <div className="hidden sm:block lg:order-4 lg:col-start-1">
            <dl className="flex gap-12" data-testid="home-tiles">
              {tiles.map((tile) => (
                <div key={tile.label} className="rule-top flex flex-col-reverse">
                  <dt className="mt-1 text-[0.95rem] leading-snug text-ink-soft">{tile.label}</dt>
                  <dd className="display text-[2.25rem] leading-none tnum">{tile.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[0.95rem] text-ink-soft">
              {headline.handbooksFixed > 0 && <>{tCount("home.fixed", headline.handbooksFixed)} </>}
              {latest && t("home.dataDate", { date: formatDate(latest) })}
              {index && !index.benchmarked && <> {t("home.pendingTest")}</>}
            </p>
            <p className="mt-2 max-w-[48ch] text-[0.95rem] text-ink-soft" data-testid="home-three-counts">
              {t("threeCounts.homeLine", { handbooks: conflict, rows: formatNumber(loadThreeCounts().rows) })}{" "}
              <Link href={`${href("/method")}#three-counts`} prefetch={prefetchFor("/method")} className="text-ink underline">
                {t("threeCounts.link")}
              </Link>
            </p>
          </div>
        </section>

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
      </div>


      <RulesTable rows={ruleRows(byLaw)} />
      {/* Below the search and the laws: the 15-second readers called this table "for techies" (ui-4 step 2). */}
      {strip && <ChatbotStrip strip={strip} />}

      <section aria-labelledby="how" className="rule-top">
        <h2 id="how" className="display text-[1.75rem] leading-tight sm:text-[2.25rem]">
          {t("home.howTitle")}
        </h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-3 sm:gap-10">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-4 sm:flex-col sm:gap-3">
              <span aria-hidden className="display shrink-0 text-[2.25rem] leading-none tnum text-ink-soft">
                {i + 1}
              </span>
              <div>
                <h3 className="text-[1.15rem] font-bold">{step.title}</h3>
                <p className="mt-1 text-ink-soft">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-10">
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
    </div>
  );
}
