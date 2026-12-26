// The home page's first screen and the strips just under it (prompts/first-screen-claude-b.md). Server components only:
// the live-check box is a plain GET form to /check, so the first screen needs no JavaScript to read or use.
// Every number comes from a data file passed in by app/(en)/page.tsx; nothing here types a number.
import Link from "next/link";
import { EvidencePicture } from "@/components/evidence-picture";
import { HandbookPage, LawSlip } from "@/components/handbook-page";
import { lawName, lawStateName } from "@/components/laws";
import type { Doc, Finding, RuleCard, School } from "@/lib/schema";
import { formatUsdSmall, type chatbotStrip } from "@/lib/ui/baseline";
import { districtHref } from "@/lib/ui/district";
import { displayTitle, whoseHandbook } from "@/lib/ui/doc-title";
import { yearLine } from "@/components/finding-card";
import { pdfAtPage, type EvidenceRow } from "@/lib/ui/evidence";
import { formatDate, formatNumber, href, t } from "@/lib/ui/i18n";
import { prefetchFor } from "@/lib/ui/prefetch";
import type { newerTest } from "@/lib/ui/whole-v2";

const BUTTON_DARK = "btn";
const BUTTON_LIGHT = "btn-quiet";

interface FirstProofProps {
  finding: Finding;
  doc: Doc | undefined;
  school: School | null;
  rule: RuleCard | null;
  excerpt: string | null;
  picture: EvidenceRow | undefined;
  /** Say whose handbook it is (the school's or its district's). Off when the saved scope is in question. */
  showWhose?: boolean;
}

/** The home-page finding anyone can check: the school's page (picture when there is one, else the quote), the law, and the facts. */
export function FirstProof({ finding, doc, school, rule, excerpt, picture, showWhose = true }: FirstProofProps) {
  const pdf = pdfAtPage(finding.sourceUrl, finding.page);
  const pageLabel =
    doc?.kind === "pdf" && doc.pages > 0
      ? t("home.proofPageOf", { page: finding.page, pages: doc.pages })
      : t("school.page", { page: finding.page });
  const readOn = doc?.fetchedAt ?? picture?.dateRead;
  return (
    <section aria-labelledby="first-proof" className="flex flex-col gap-2" data-testid="first-proof">
      {/* On a phone the heading is read aloud only, so the example and its law fit on the first screen. */}
      <h2 id="first-proof" className="sr-only">
        {t("home.proofHeading")}
      </h2>
            <div className="proof-panel relative z-10" data-tilt>
      <HandbookPage
        note={rule ? <span lang="en">{rule.law.cite}</span> : undefined}
        title={displayTitle(doc)}
        pageLabel={pageLabel}
        quote={finding.quote}
        quoteLabel={t("school.quoteLabel")}
        compact
        picture={
          picture && (
            <EvidencePicture
              row={picture}
              alt={t("home.pictureAlt", { page: finding.page, quote: finding.quote })}
              zoomLabel={t("home.pictureZoom")}
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
            />
          )
        }
      >
        {/* Phone: the law in one short line right under the quote, so it is on the first screen (ui-3 step 3). */}
        {rule && (
          <p className="mb-2 font-semibold text-ink sm:hidden" data-testid="first-proof-law-line">
            {t("home.phoneLaw", { cite: rule.law.cite })}{" "}
            <span className="font-normal" lang={lawName(rule).lang}>
              {lawName(rule).text}.
            </span>
          </p>
        )}
        {/* Phone: the law's own saved words, whole (with its exception), and a link to the law. The laptop has these in
            the law slip below. Codex review, polish 2. */}
        {rule && excerpt && !/\brestrict/i.test(finding.quote) && (
          <div className="mb-2 sm:hidden" data-testid="first-proof-law-words">
            <blockquote lang="en" className="font-law text-[0.95rem] leading-[1.45] whitespace-pre-line text-ink">
              {excerpt}
            </blockquote>
            <a href={rule.law.url} className="mt-1 inline-block font-semibold text-ink underline" rel="noopener noreferrer">
              {t("school.lawLink", { cite: rule.law.cite })}
            </a>
          </div>
        )}
        {/* "Restrict" vs "deny" (ui-4 step 2): what the handbook's word does (its own words: "restrict ... the time a
            student is allowed for recess"), then 49056's own words for each pupil. 49056 does not define "denied", so
            the line does not say restricting IS denying; it puts the two sets of words side by side. Only for a recess
            finding whose quote says "restrict". */}
        {finding.ruleId === "recess-punishment" && /\brestrict/i.test(finding.quote) && (
          <p className="mb-2 text-[0.95rem] text-ink sm:mb-0.5 sm:leading-snug" data-testid="first-proof-restrict">
            {t("home.restrictLine")}
            {/* The law's words: on a laptop they are in the law slip right below, so only the phone repeats them. */}
            <span className="sm:hidden"> {t("home.restrictLaw")}</span>
          </p>
        )}
        {school && (
          <p data-testid="first-proof-meta">
            <Link href={href(`/school/${school.cds}`)} className="font-semibold text-ink underline">
              {school.name}
            </Link>
            ,{" "}
            <Link href={href(districtHref(school.districtCds))} className="text-ink-soft underline">
              {school.district}
            </Link>
            {" · "}
            {t("school.page", { page: finding.page })}
            {readOn && <> · {t("school.readOn", { date: formatDate(readOn) })}</>}.{" "}
            {/* Which year the handbook is for, and whose handbook it is (a district's, used by this school). */}
            <span data-testid="first-proof-year">
              {yearLine(finding).replace(/\.?$/, ".")} {showWhose && doc && whoseHandbook(doc, school.district)}
            </span>
          </p>
        )}
        <p className="mt-1 text-ink-soft">{t("home.proofPosted")}</p>
      </HandbookPage>
      </div>

      {rule && (
        <>
          {/* Laptop: the law's own words. (Phone: the short law line sits under the quote, above the fold.) */}
          <div data-part="law">
          <LawSlip
            className="mt-3 hidden !px-6 !pt-5 !pb-4 sm:block [&_blockquote]:mt-1.5 [&_blockquote]:text-[0.95rem] [&_blockquote]:leading-[1.45] [&>p:nth-child(2)]:text-[0.95rem]"
            heading={t("home.proofLawSays", { cite: rule.law.cite, date: formatDate(rule.law.fetchedAt) })}
            excerpt={excerpt}
          >
            <p className="mt-1.5">
              <a href={rule.law.url} className="font-semibold text-ink underline" rel="noopener noreferrer">
                {t("school.lawLink", { cite: rule.law.cite })}
              </a>
            </p>
          </LawSlip>
          </div>
          {/* The verdict last on the example, in the accent (PLAN.md: sentence, then law, then verdict). */}
          <p className="verdict mt-1 font-bold" data-part="act" data-testid="first-proof-verdict">
            {t("school.conflictLine", { cite: rule.law.cite })}
          </p>
        </>
      )}

      <p className="flex flex-wrap gap-3" data-part="act">
        <a href={pdf} className={BUTTON_DARK} rel="noopener noreferrer" data-testid="first-proof-pdf">
          <span className="sm:hidden">{t("home.proofCheckYourself")}</span>
          <span className="hidden sm:inline">{t("home.proofOpenPdf", { page: finding.page })}</span>
        </a>
        <Link
          href={href(`/rule/${finding.ruleId}`)}
          prefetch={prefetchFor(`/rule/${finding.ruleId}`)}
          className={`${BUTTON_LIGHT} hidden sm:inline-flex`}
        >
          {t("home.proofSeeAll")}
        </Link>
      </p>
    </section>
  );
}

/** "Paste any handbook link to check it live": a plain form to /check (?url=), plus two saved samples. */
export function LiveCheckBox() {
  return (
    <section aria-labelledby="live-check" className="rule-top max-w-3xl">
      <h2 id="live-check" className="text-[1.25rem] font-bold sm:text-[1.4rem]">
        {t("home.checkTitle")}
      </h2>
      <form action={href("/check")} method="get" className="mt-4 flex flex-col gap-3 sm:flex-row" role="search" aria-labelledby="live-check">
        <label htmlFor="home-check-url" className="sr-only">
          {t("home.checkLabel")}
        </label>
        <input
          id="home-check-url"
          name="url"
          type="url"
          inputMode="url"
          required
          placeholder={t("home.checkPlaceholder")}
          className="min-w-0 flex-1 rounded-[12px] bg-paper px-4 py-3 text-ink shadow-[0_0_0_1px_rgb(18_24_33/0.1),0_18px_40px_-24px_rgb(200_33_27/0.5)] placeholder:text-ink-soft"
        />
        <button type="submit" className={BUTTON_DARK}>
          {t("home.checkButton")}
        </button>
      </form>
      <p className="mt-4 flex flex-wrap items-center gap-2 text-[0.98rem]">
        <span className="text-ink-soft">{t("home.checkTry")}</span>
        {(["clear", "clean"] as const).map((kind) => (
          <Link
            key={kind}
            href={href(`/check?example=${kind}`)}
            className="btn-quiet"
          >
            {t(kind === "clear" ? "home.checkSampleClear" : "home.checkSampleClean")}
          </Link>
        ))}
      </p>
    </section>
  );
}

type Strip = NonNullable<ReturnType<typeof chatbotStrip>>;

type NewerTest = NonNullable<ReturnType<typeof newerTest>>;

/**
 * "Plain AI next to By the Book": first the newer 100-handbook test (whole-v2.json, the same counts as /judges), where
 * plain AI found more, then the older 20-handbook test in baseline.json, then the costs.
 */
export function ChatbotStrip({ strip, newer }: { strip: Strip; newer: NewerTest }) {
  const of = (a: number, b: number) => t("home.ofN", { a: formatNumber(a), b: formatNumber(b) });
  const { btb, chatbot } = strip;
  const { line, note, plainUsdPerHandbook } = newer;
  const groups = [
    {
      id: "newer",
      heading: t("home.stripNewHead", { n: formatNumber(line.n) }),
      rows: [
        { label: t("home.stripCaught"), us: of(line.btbCaught, line.of), bot: of(line.plainCaught, line.of) },
        { label: t("home.stripRight"), us: of(line.btbRight, line.btbOf), bot: of(line.plainRight, line.plainOf) },
      ],
    },
    {
      id: "older",
      heading: t("home.stripOldHead", { n: formatNumber(strip.handbooks) }),
      rows: [
        { label: t("home.stripFound"), us: of(btb.foundKnown, btb.ofKnown), bot: of(chatbot.foundKnown, chatbot.ofKnown) },
        { label: t("home.stripFlags"), us: of(btb.flagsOnClean, btb.ofClean), bot: of(chatbot.flagsOnClean, chatbot.ofClean) },
        { label: t("home.stripQuotes"), us: of(btb.quoteOnPage, btb.quotesGiven), bot: of(chatbot.quoteOnPage, chatbot.quotesGiven) },
      ],
    },
    {
      id: "cost",
      heading: t("home.stripCostHead"),
      rows: [{ label: t("home.stripCost"), us: formatUsdSmall(btb.usdPerHandbook), bot: formatUsdSmall(plainUsdPerHandbook) }],
    },
  ];
  return (
    <section aria-labelledby="chatbot-strip" data-testid="chatbot-strip">
      <h2 id="chatbot-strip" className="rule-top display section-title">
        {t("home.stripTitle")}
      </h2>
      <div className="mt-5">
        <table className="w-full text-left text-[0.95rem] sm:text-base">
          <thead>
            <tr className="text-[0.95rem] text-ink-soft">
              <th scope="col" className="pr-4 font-semibold">
                <span className="sr-only">{t("home.stripMeasure")}</span>
              </th>
              <th scope="col" className="px-2 font-semibold sm:px-4">
                {t("home.stripChatbot")}
              </th>
              <th scope="col" className="px-2 font-semibold text-ink sm:px-4">
                {t("home.stripUs")}
              </th>
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.id} data-rows data-testid={`strip-${group.id}`}>
              <tr>
                <th scope="rowgroup" colSpan={3} className="pt-5 pb-1 pl-3 font-bold sm:pl-4">
                  {group.heading}
                </th>
              </tr>
              {group.rows.map((row) => (
                <tr key={row.label} className="home-row">
                  <th scope="row" className="py-3 pr-2 pl-3 font-semibold sm:pr-4 sm:pl-4">
                    {row.label}
                  </th>
                  <td className="px-2 py-3 tnum text-ink-soft sm:px-4">{row.bot}</td>
                  <td className="px-2 py-3 font-bold tnum sm:px-4">{row.us}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="mt-5 max-w-[70ch] text-[1.08rem] font-semibold">{t("home.stripLine")}</p>
      <p className="mt-3 text-[0.95rem] text-ink-soft" data-testid="strip-new-note">
        {t("home.stripNewNote", {
          known: formatNumber(note.known),
          clean: formatNumber(note.clean),
          plainFlags: formatNumber(note.plainFlags),
          btbFlags: formatNumber(note.btbFlags),
        })}{" "}
        <Link href={href("/judges#whole-v2")} className="font-semibold text-ink underline">
          {t("home.stripNewMore")}
        </Link>
      </p>
      <p className="mt-3 text-[0.95rem] text-ink-soft">
        {t("home.stripNote", {
          known: formatNumber(strip.btb.ofKnown),
          clean: formatNumber(strip.btb.ofClean),
        })}{" "}
        <Link href={href("/method#baseline")} className="font-semibold text-ink underline">
          {t("home.stripMore")}
        </Link>
      </p>
    </section>
  );
}

export interface RuleRow {
  id: string;
  title: string;
  jurisdiction?: string;
  cite: string;
  url: string | null;
  on: boolean;
  handbooks: number | null;
}

/** "The rules we check": every switched-on law with its count; the drafts (named, never counted) fold away below. */
export function RulesTable({ rows }: { rows: readonly RuleRow[] }) {
  if (rows.length === 0) return null;
  const live = rows.filter((row) => row.on);
  const drafts = rows.filter((row) => !row.on);
  return (
    <section aria-labelledby="rules" data-testid="rules-table">
      <h2 id="rules" className="rule-top display section-title">
        {t("home.rulesTitle")}
      </h2>
      {live.length > 0 && (
        <div className="mt-5 overflow-x-auto" tabIndex={0} role="region" aria-label={t("site.tableOf", { title: t("home.rulesTitle") })}>
          <RulesRows rows={live} />
        </div>
      )}
      {drafts.length > 0 && (
        <details className="mt-5" data-testid="rules-drafts">
          <summary className="cursor-pointer font-semibold text-ink underline">
            {t("home.rulesDraftsToggle", { n: formatNumber(drafts.length) })}
          </summary>
          <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label={t("home.rulesDraftsToggle", { n: formatNumber(drafts.length) })}>
            <RulesRows rows={drafts} />
          </div>
        </details>
      )}
    </section>
  );
}

function RulesRows({ rows }: { rows: readonly RuleRow[] }) {
  return (
    <table className="rules-table w-full min-w-[40rem] text-left">
      <thead>
        <tr className="text-[0.95rem] text-ink-soft">
          {(["rulesRule", "rulesCite", "rulesState", "rulesStatus", "rulesFound"] as const).map((k) => (
            <th key={k} scope="col" className="px-4 font-semibold">
              {t(`home.${k}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody data-rows>
        {rows.map((row) => {
          const name = lawName(row);
          return (
            <tr key={row.id} className={row.on ? "home-row" : "home-row text-ink-soft"}>
              <th scope="row" className="px-4 py-3 font-semibold">
                {row.on ? (
                  <Link href={href(`/rule/${row.id}`)} className="text-ink underline" lang={name.lang}>
                    {name.text}
                  </Link>
                ) : (
                  <span lang={name.lang}>{name.text}</span>
                )}
              </th>
              <td className="px-4 py-3 text-[0.95rem]">
                {row.url ? (
                  <a href={row.url} className="text-ink underline" rel="noopener noreferrer" lang="en">
                    {row.cite}
                  </a>
                ) : (
                  <span lang="en">{row.cite}</span>
                )}
              </td>
              <td className="px-4 py-3">{lawStateName(row) ?? row.jurisdiction}</td>
              <td className="px-4 py-3">
                <span className="tag">{t(row.on ? "home.rulesOn" : "home.rulesDraft")}</span>
              </td>
              <td className="px-4 py-3 tnum">
                {row.handbooks === null ? (
                  <span className="text-ink-soft">{t("home.rulesDraftCount")}</span>
                ) : (
                  formatNumber(row.handbooks)
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
