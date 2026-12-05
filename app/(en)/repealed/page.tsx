// /repealed: California handbooks that still print Education Code § 44807.5, the recess rule SB 291 repealed.
// Every number comes from public-data/live/deadlaw.json; the law's words come only from the saved law file
// (engine/laws/edc-44807-5-repealed.md). Wording rule: "still prints a repealed rule", never anything stronger.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HandbookPage } from "@/components/handbook-page";
import {
  CA_REPEAL_ID,
  billOf,
  caRepealTotal,
  newSectionOf,
  repealedAnchor,
  repealedHandbooks,
  savedLawQuotes,
  type DeadlawTotal,
  type RepealedHandbook,
} from "@/lib/ui/deadlaw";
import { districtHref } from "@/lib/ui/district";
import { displayTitle } from "@/lib/ui/doc-title";
import { loadAllResults, loadDeadlaw, loadDeadlawLawText, loadEvidence, loadRule, loadSchool } from "@/lib/ui/data";
import { deadlawEvidenceId, evidenceFor } from "@/lib/ui/evidence";
import { EvidencePicture } from "@/components/evidence-picture";
import { formatDate, formatNumber as n, getLang, href, t, tCount } from "@/lib/ui/i18n";

export function generateMetadata(): Metadata {
  return { title: t("repealed.title"), description: t("repealed.metaDescription") };
}

const CARD = "rule-top";

function Headline({ total }: { total: DeadlawTotal }) {
  const listOnly = total.handbooks - total.handbooksPrintingRule;
  return (
    <header className="flex flex-col gap-5">
      <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("repealed.title")}</h1>
      <p className="max-w-[34ch] text-[1.6rem] leading-snug font-semibold sm:text-[2rem]" data-testid="repealed-headline">
        {tCount("repealed.headline", total.handbooks, { schools: tCount("repealed.schools", total.schools) })}
      </p>
      <ul className="flex max-w-[60ch] flex-col gap-1.5 text-[1.1rem] tnum">
        <li>{tCount("repealed.printing", total.handbooksPrintingRule)}</li>
        {listOnly > 0 && <li>{tCount("repealed.listOnly", listOnly)}</li>}
        <li>{tCount("repealed.afterRepeal", total.handbooksYearAfterChange)}</li>
        <li className="text-ink-soft">
          {t("repealed.scanned", { n: n(total.handbooksScanned) })}{" "}
          <a href="/data/deadlaw.json" className="font-semibold text-ink underline">
            {t("repealed.fileLink")}
          </a>
        </li>
      </ul>
    </header>
  );
}

function OldRule({ total, lawText }: { total: DeadlawTotal; lawText: string | null }) {
  const quotes = savedLawQuotes(lawText);
  const bill = billOf(total);
  const rule = loadRule("recess-punishment");
  return (
    <section aria-labelledby="old-rule" className="grid gap-6 lg:grid-cols-2">
      <div className={CARD}>
        <h2 id="old-rule" className="display text-[1.75rem] leading-tight">
          {t("repealed.oldRuleTitle")}
        </h2>
        <p className="mt-3">{t("repealed.oldRuleIntro", { old: total.oldSection })}</p>
        {quotes.oldRule && (
          <blockquote className="mt-4 rounded-xl bg-chalk px-5 py-4 font-book text-[1.1rem] leading-relaxed" lang="en">
            {quotes.oldRule}
          </blockquote>
        )}
        <p className="mt-3 text-[0.95rem] text-ink-soft">
          <a href={total.lawUrl} className="font-semibold text-ink underline" rel="noopener noreferrer">
            {t("repealed.digestSource")}
          </a>
        </p>
      </div>
      <div className={CARD}>
        <h2 className="display text-[1.75rem] leading-tight">{t("repealed.billTitle")}</h2>
        {bill && <p className="mt-3">{t("repealed.billBody", { bill, old: total.oldSection, new: newSectionOf(total) })}</p>}
        {(quotes.section || quotes.deletes || quotes.approved) && (
          <blockquote
            className="mt-4 flex flex-col gap-2 rounded-xl bg-chalk px-5 py-4 font-book leading-relaxed"
            lang="en"
          >
            {quotes.section && <span>{quotes.section}</span>}
            {quotes.deletes && <span>{quotes.deletes}</span>}
            {quotes.approved && <span className="text-ink-soft">{quotes.approved}</span>}
          </blockquote>
        )}
        <p className="mt-4 font-semibold" data-testid="repealed-since">
          {t("repealed.since", { date: formatDate(total.effectiveDate) })}
        </p>
        <p className="mt-1 text-[0.95rem] text-ink-soft">{t("repealed.sinceWhy")}</p>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[0.95rem]">
          <a href={total.lawUrl} className="font-semibold text-ink underline" rel="noopener noreferrer">
            {t("repealed.billLink")}
          </a>
          {rule && (
            <Link href={href(`/rule/${rule.id}`)} className="font-semibold text-ink underline">
              {t("repealed.newRuleLink")}
            </Link>
          )}
        </p>
      </div>
    </section>
  );
}

const MAX_NAMED_SCHOOLS = 3;

function WhoUsesIt({ item }: { item: RepealedHandbook }) {
  const { schools, district } = item;
  if (district) {
    return (
      <p className="flex flex-wrap items-baseline gap-x-3">
        <Link href={href(districtHref(district.districtCds))} className="display text-[1.5rem] leading-tight text-ink">
          {district.name}
        </Link>
        <span className="text-ink-soft tnum">{tCount("repealed.usedBy", schools.length)}</span>
      </p>
    );
  }
  const named = schools.slice(0, MAX_NAMED_SCHOOLS);
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      {named.map((s, i) => (
        <span key={s.cds}>
          <Link href={href(`/school/${s.cds}`)} className="display text-[1.5rem] leading-tight text-ink">
            {s.name}
          </Link>
          {i === named.length - 1 && <span className="ml-2 text-ink-soft">{s.district}</span>}
        </span>
      ))}
      {schools.length > named.length && (
        <span className="text-ink-soft">{t("repealed.andMore", { n: n(schools.length - named.length) })}</span>
      )}
    </p>
  );
}

function HandbookCard({ item }: { item: RepealedHandbook }) {
  const { row, doc } = item;
  return (
    <li id={repealedAnchor(row.handbookId)} className="flex scroll-mt-6 flex-col gap-4" data-testid="repealed-row">
      <div className="flex flex-col gap-2">
        <WhoUsesIt item={item} />
        <span
          className={`self-start tag ${
            row.printsRule ? "bg-ink text-marker" : "bg-chalk-deep text-ink"
          }`}
        >
          {row.printsRule ? t("repealed.statesRule") : t("repealed.listsOnly")}
        </span>
      </div>
      <HandbookPage
        title={doc ? displayTitle(doc, getLang()) : row.title}
        pageLabel={t("school.page", { page: row.page })}
        quote={row.quote}
        quoteLang={doc?.lang === "es" ? "es" : "en"}
        quoteLabel={t("school.quoteLabel")}
        picture={
          evidenceFor(loadEvidence(), deadlawEvidenceId(row.handbookId, row.page)).length > 0 ? (
            <div className="flex flex-col gap-3">
              {evidenceFor(loadEvidence(), deadlawEvidenceId(row.handbookId, row.page)).map((pic) => (
                <EvidencePicture
                  key={pic.image}
                  row={pic}
                  alt={t("home.pictureAlt", { page: pic.page, quote: row.quote })}
                  zoomLabel={t("home.pictureZoom")}
                />
              ))}
            </div>
          ) : undefined
        }
      >
        <dl className="flex flex-wrap gap-x-5 gap-y-1">
          <div>
            <dt className="sr-only">{t("school.dtYear")}</dt>
            <dd>{row.handbookYear ? t("repealed.year", { year: row.handbookYear }) : t("repealed.yearUnknown")}</dd>
          </div>
          <div>
            <dt className="sr-only">{t("school.dtRead")}</dt>
            <dd>{t("school.readOn", { date: formatDate(row.dateRead) })}</dd>
          </div>
        </dl>
        {row.newerVersionUnread && <p className="mt-1">{t("repealed.newerUnread")}</p>}
        <p className="mt-1">{t("repealed.mayUpdated")}</p>
        <p className="mt-1 font-semibold text-ink">{t("home.proofPosted")}</p>
        {/^https?:\/\//.test(row.sourceUrl) && (
          <p className="mt-3">
            <a
              href={row.sourceUrl}
              className="btn-quiet"
              rel="noopener noreferrer"
            >
              {t("repealed.openFile")}
            </a>
          </p>
        )}
      </HandbookPage>
    </li>
  );
}

function OtherStates({ totals }: { totals: readonly DeadlawTotal[] }) {
  if (totals.length === 0) return null;
  return (
    <section aria-labelledby="other-states" className="max-w-3xl rule-top">
      <h2 id="other-states" className="display text-[1.5rem] leading-tight">
        {t("repealed.otherTitle")}
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {totals.map((total) => (
          <li key={total.citationId}>
            {tCount("repealed.otherLine", total.handbooks, {
              old: total.oldSection,
              scanned: n(total.handbooksScanned),
            })}{" "}
            {total.kind === "renumbered" && t("repealed.renumbered", { new: newSectionOf(total) })}{" "}
            <a href={total.lawUrl} className="font-semibold text-ink underline" rel="noopener noreferrer">
              {t("repealed.otherLink")}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function RepealedPage() {
  const file = loadDeadlaw();
  const total = caRepealTotal(file);
  if (!file || !total) notFound();
  const handbooks = repealedHandbooks(file, CA_REPEAL_ID, loadAllResults(), loadSchool);
  const others = file.totals.filter((x) => x.citationId !== CA_REPEAL_ID);

  return (
    <article className="flex flex-col gap-14">
      <Headline total={total} />
      <OldRule total={total} lawText={loadDeadlawLawText(CA_REPEAL_ID)} />
      <section aria-labelledby="every-handbook" className="flex flex-col gap-8">
        <header className="flex max-w-[60ch] flex-col gap-2">
          <h2 id="every-handbook" className="display text-[2rem] leading-tight sm:text-[2.4rem]">
            {tCount("repealed.listTitle", handbooks.length)}
          </h2>
          <p>{t("repealed.listIntro")}</p>
          <p className="font-semibold">{t("repealed.mayUpdated")}</p>
          <p className="text-ink-soft">{t("repealed.notAdvice")}</p>
        </header>
        <ol className="flex flex-col gap-14">
          {handbooks.map((item) => (
            <HandbookCard key={item.row.handbookId} item={item} />
          ))}
        </ol>
      </section>
      <OtherStates totals={others} />
    </article>
  );
}
