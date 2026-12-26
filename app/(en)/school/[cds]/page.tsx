import type { Metadata } from "next";
import { howChecked } from "@/lib/ui/logic";
import { sameWordsFor } from "@/lib/ui/reuse";
import { timeRow } from "@/lib/ui/history";
import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { districtHref } from "@/lib/ui/district";
import { notFound } from "next/navigation";
import { lawExcerptFor } from "@/app/_lib/law";
import { FindingCard } from "@/components/finding-card";
import { ReportMistake } from "@/components/report-mistake";
import { StatePractice } from "@/components/state-practice";
import { SuspensionNote } from "@/components/suspension-note";
import { loadDisability, loadSuspension, suspensionForSchool } from "@/lib/ui/suspension";
import { RepealedNote } from "@/components/repealed-note";
import { repealedForSchool } from "@/lib/ui/deadlaw";
import { DEFIANCE_LAW } from "@/app/_lib/proof";
import { practiceForSchool } from "@/lib/ui/practice";
import { SavedCopies } from "@/components/saved-copies";
import { FixCheck } from "@/components/fix-check";
import { countsAnotherLink, fixForFinding, loadFixState } from "@/lib/ui/history-fix";
import type { SchoolResult } from "@/lib/schema";
import { LawHeading, LawsWeCheck } from "@/components/laws";
import { firstSentence, openElsewhere, partialGrades } from "@/lib/ui/laws";
import {
  loadHistoryRow,
  loadLogicChecks,
  loadReuse,
  loadDeadlaw,
  loadDefiancePractice,
  loadDraftCards,
  loadResult,
  loadResultIds,
  loadRules,
  loadSavedHistory,
  loadSchool,
  loadSchools,
  loadEvidence,
} from "@/lib/ui/data";
import { evidenceFor } from "@/lib/ui/evidence";
import { groupByLaw, mergeRepeats, schoolLaws } from "@/lib/ui/laws";
import { cardText, formatDate, getLang, href, t, keepShortEnding } from "@/lib/ui/i18n";
import { DocFile } from "@/components/doc-file";
import { displayTitle } from "@/lib/ui/doc-title";
import { schoolClaim } from "@/lib/ui/document-kind";
import { docsHeading, nothingFoundWords, schoolDescription, whoseDocument } from "@/lib/ui/document-words";

// Allowed to block (Next 16 "instant" config): a page not built ahead of time waits for its params and data, then
// sends the whole page or a 404, as before. Without this, hosts that prerender it on first visit (Netlify) gave 500 (job 101).
export const instant = false;

// Prerender schools that have results (up to a cap); every other school page renders on first visit.
const PRERENDER_CAP = 2000;

export function generateStaticParams() {
  const withResults = loadResultIds().slice(0, PRERENDER_CAP);
  // Cache Components needs at least one prerendered path.
  const ids =
    withResults.length > 0
      ? withResults
      : loadSchools()
          .slice(0, 1)
          .map((s) => s.cds);
  return ids.map((cds) => ({ cds }));
}

export async function generateMetadata({ params }: PageProps<"/school/[cds]">): Promise<Metadata> {
  const { cds } = await params;
  const school = loadSchool(cds);
  if (!school) return { title: t("school.notFoundTitle") };
  const names = { school: school.name, district: school.district };
  return { title: school.name, description: schoolDescription(loadResult(cds), names, t("meta.school", names)) };
}

type Panel = { title: string; body: string; tone: "plain" | "fixed" };

function statePanel(result: SchoolResult | null): Panel | null {
  if (!result || result.state === "no_handbook") {
    return { title: t("school.noHandbookTitle"), body: t("school.noHandbookBody"), tone: "plain" };
  }
  if (result.state === "unreadable") {
    return { title: t("school.unreadableTitle"), body: t("school.unreadableBody"), tone: "plain" };
  }
  if (result.state === "none_found") {
    return { ...nothingFoundWords(result, `${t("school.noneBody")} ${t("school.noneCaveat")}`), tone: "plain" };
  }
  const visible = result.findings.filter((f) => f.status !== "hidden");
  const fixed = visible.filter((f) => f.status === "fixed");
  if (visible.length > 0 && fixed.length === visible.length) {
    const first = fixed.map((f) => f.firstSeen).sort()[0];
    const last =
      fixed
        .map((f) => f.lastSeen)
        .sort()
        .at(-1) ?? first;
    // The re-check records the day it first read a version without the text; older data only has lastSeen.
    const gone = fixed
      .map((f) => f.fixedSeenOn)
      .filter((d): d is string => Boolean(d))
      .sort()[0];
    return {
      title: t("school.fixedTitle"),
      body: gone
        ? t("school.fixedBodySeen", { first: formatDate(first), gone: formatDate(gone) })
        : t("school.fixedBody", { first: formatDate(first), last: formatDate(last) }),
      tone: "fixed",
    };
  }
  if (visible.length === 0) {
    return { ...nothingFoundWords(result, `${t("school.noneBody")} ${t("school.noneCaveat")}`), tone: "plain" };
  }
  return null;
}

// params are awaited OUTSIDE Suspense: a prerendered school is one finished HTML page (no streamed block for React to
// reveal after first paint), and an unlisted school renders on demand into its own cached copy (Next 16 docs, "ISR
// with Cache Components"). Streaming it behind a fallback cost ~0.3 s of "Loading…" and a footer jump (audit P2).
/** True when a plain summary has more than the one sentence the law heading already shows. */
function hasMoreThanFirstSentence(text: string): boolean {
  return firstSentence(text).length < text.replace(/\s+/g, " ").trim().length;
}

export default function SchoolPage({ params }: PageProps<"/school/[cds]">) {
  return <SchoolContent params={params} />;
}

async function SchoolContent({ params }: { params: PageProps<"/school/[cds]">["params"] }) {
  const { cds } = await params;
  const school = loadSchool(cds);
  if (!school) notFound();

  const result = loadResult(cds);
  const panel = statePanel(result);
  // The same sentence in two of the school's handbooks shows once (mergeRepeats), and counts once.
  const { findings, repeats } = mergeRepeats((result?.findings ?? []).filter((f) => f.status !== "hidden"));
  const docs = result?.docs ?? [];

  const open = findings.filter((f) => f.status === "open");
  // Results grouped by law (lead law first); "Laws we check" only when a handbook was actually read.
  const rules = loadRules();
  const groups = groupByLaw(findings, rules);
  const findingNumber = new Map(groups.flatMap((g) => g.findings).map((f, i) => [f.id, i]));
  const readHandbook = result?.state === "findings" || result?.state === "none_found";
  const claim = schoolClaim(result);
  const laws = schoolLaws(school, open, rules, loadDraftCards());
  const clearCount = open.filter((f) => f.level === "clear").length;
  // The state's own defiance-only counts, beside this school's clear defiance sentence (side by side only).
  const defiance = open.find((f) => f.ruleId === DEFIANCE_LAW && f.level === "clear");
  const practice = defiance ? loadDefiancePractice() : null;
  const practiceRows = defiance ? practiceForSchool(practice, school.cds, school.districtCds) : [];
  // "Written vs. real": the state's own 2025–26 count, right under the first clear defiance finding (raw count only).
  // No data file → no note (null), never a made-up "no state number".
  const suspension = defiance ? suspensionForSchool(loadSuspension(), school.cds, loadDisability()) : null;
  // "Is the sentence still there?": older vs newer saved copy, for each finding the history-fix file covers.
  const fixFile = loadFixState("CA");
  const deadlaw = loadDeadlaw();
  const repealedRows = repealedForSchool(deadlaw, result);
  // Clear matches lead the summary; "possible" ones are only ever a maybe.
  const summary =
    clearCount > 0
      ? clearCount === 1
        ? t("school.summary.one")
        : t("school.summary.other", { n: clearCount })
      : open.length > 0
        ? open.length === 1
          ? t("school.summaryMaybe.one")
          : t("school.summaryMaybe.other", { n: open.length })
        : null;

  return (
    <div className="flex flex-col gap-14">
      <PageHead className="-mb-4">
        <div className="flex flex-col gap-3">
        <p>
          <Link href={href("/")} className="text-ink-soft underline">
            {t("school.back")}
          </Link>
        </p>
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{school.name}</h1>
        <p className="text-lg text-ink-soft">
          {school.city},{" "}
          <Link href={href(districtHref(school.districtCds))} className="text-ink underline">
            {keepShortEnding(school.district)}
          </Link>
          <span className="mx-2" aria-hidden>
            /
          </span>
          {t("school.grades", { low: school.gradeLow, high: school.gradeHigh })}
          {school.charter && <>, {t("school.charter").toLowerCase()}</>}
        </p>
        {summary && <p className="mt-2 max-w-[40ch] text-[1.35rem] leading-snug font-semibold">{summary}</p>}
        </div>
      </PageHead>

      {deadlaw && <RepealedNote rows={repealedRows} totals={deadlaw.totals} scope="school" />}

      {panel && (
        <section
          className={`rounded-md p-6 sm:p-8 ${panel.tone === "fixed" ? "bg-fixed-soft" : "bg-desk"}`}
        >
          <h2 className={`display text-[1.75rem] leading-tight ${panel.tone === "fixed" ? "text-fixed" : ""}`}>
            {panel.title}
          </h2>
          <p className="mt-2 max-w-[60ch]">{panel.body}</p>
        </section>
      )}

      {groups.length > 0 && (
        <div aria-label={t("school.findingsLabel")} role="region" className="flex flex-col gap-20">
          {groups.map(({ rule, findings: lawFindings }) => (
            <section key={rule.id} aria-labelledby={`law-${rule.id}`} className="flex flex-col gap-10">
              <LawHeading
                rule={rule}
                id={`law-${rule.id}`}
                count={lawFindings.filter((f) => f.status === "open").length}
                elsewhere={openElsewhere(groups, rule.id)}
                grades={partialGrades(rule, school)}
              />
              {lawFindings.map((finding) => {
                const n = findingNumber.get(finding.id) ?? 0;
                const history = loadSavedHistory([finding]);
                const fix = fixForFinding(fixFile, finding);
                const copiesId = n === 0 ? "saved-copies" : `saved-copies-${n + 1}`;
                // The box and the list can count two different links to the handbook; then each says which one.
                const otherLink = Boolean(history && fix && countsAnotherLink(fix, history));
                const card = (
                  <FindingCard
                    key={finding.id}
                    finding={finding}
                    doc={docs.find((d) => d.id === finding.docId)}
                    rule={rule}
                    schoolName={school.name}
                    districtName={school.district}
                    lawExcerpt={lawExcerptFor(rule)}
                    // The heading above shows the summary's first sentence; when the summary says more (dates,
                    // exceptions), the slip keeps the full text so no caveat is lost (codex review).
                    showPlain={hasMoreThanFirstSentence(cardText(rule.plain, getLang()).text)}
                    pictures={evidenceFor(loadEvidence(), finding.id)}
                    timeRow={history ? null : timeRow(loadHistoryRow(finding))}
                    fixCheck={
                      fix && (
                        <FixCheck
                          view={fix}
                          otherList={otherLink && history ? { copies: history.copies, id: copiesId } : null}
                        />
                      )
                    }
                    howChecked={howChecked(loadLogicChecks(), finding, school)}
                    sameWords={sameWordsFor(loadReuse(), finding)}
                    alsoIn={(repeats.get(finding.id) ?? []).map((r) => ({
                      doc: docs.find((d) => d.id === r.docId),
                      page: r.page,
                    }))}
                    history={
                      history && (
                        <SavedCopies history={history} id={copiesId} otherLink={otherLink} />
                      )
                    }
                  />
                );
                if (!suspension || finding.id !== defiance?.id) return card;
                return (
                  <div key={finding.id} className="flex flex-col gap-4">
                    {card}
                    <SuspensionNote
                      data={suspension}
                      moreId={practice && practiceRows.length > 0 ? "state-data" : undefined}
                    />
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {defiance && (
        <StatePractice
          file={practice}
          rows={practiceRows}
          quote={{
            text: defiance.quote,
            pageLabel: t("school.page", { page: defiance.page }),
            docTitle: displayTitle(docs.find((d) => d.id === defiance.docId)),
          }}
        />
      )}

      {readHandbook && claim !== "unconfirmed" && <LawsWeCheck laws={laws} claim={claim} />}

      {result && docs.length > 0 && (
        <section aria-labelledby="docs">
          <h2 id="docs" className="rule-top display text-[1.75rem] leading-tight">
            {docsHeading(result)}
          </h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {docs.map((doc) => (
              <li key={doc.id} className="flex flex-col gap-1">
                <a href={doc.url} className="font-semibold break-words text-ink underline" rel="noopener noreferrer">
                  {displayTitle(doc)}
                </a>
                <DocFile doc={doc} />
                <span className="text-[0.95rem] text-ink-soft">
                  {t("school.checkedOn", { date: formatDate(doc.fetchedAt) })}. {whoseDocument(doc, result, school.district)}
                  {doc.textStatus === "scanned" && <> {t("school.docScanned")}.</>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ReportMistake
        cds={school.cds}
        text={{
          title: t("report.title"),
          help: t("report.help"),
          label: t("report.label"),
          counter: t("report.counter"),
          send: t("report.send"),
          sending: t("report.sending"),
          thanks: t("report.thanks"),
          errors: {
            bad_request: t("report.errors.bad_request"),
            empty: t("report.errors.empty"),
            too_long: t("report.errors.too_long"),
            personal: t("report.errors.personal"),
            limit: t("report.errors.limit"),
            unavailable: t("report.errors.unavailable"),
          },
        }}
      />
    </div>
  );
}
