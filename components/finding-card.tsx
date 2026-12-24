import Link from "next/link";
import { HowChecked } from "@/components/how-checked";
import type { HowChecked as HowCheckedData } from "@/lib/ui/logic";
import { TimeRow } from "@/components/time-row";
import type { TimeRowData } from "@/lib/ui/history";
import type { ReactNode } from "react";
import { noteAnchorId } from "@/lib/ui/note-mailto";
import { CopyNote } from "@/components/copy-note";
import { AlsoOnPage, HandbookPage, LawSlip, ProofPair } from "@/components/handbook-page";
import type { Doc, Finding, RuleCard } from "@/lib/schema";
import { findingExtras } from "@/lib/ui/finding-extras";
import { cardText, i18n, noteText, translator, type Lang, type Translator } from "@/lib/ui/i18n";
import { DocFile } from "@/components/doc-file";
import { EvidencePicture } from "@/components/evidence-picture";
import type { EvidenceRow } from "@/lib/ui/evidence";
import { displayTitle, whoseHandbook } from "@/lib/ui/doc-title";

interface FindingCardProps {
  finding: Finding;
  doc: Doc | undefined;
  rule: RuleCard | null;
  schoolName: string;
  /** false on /check, where we don't know the school: the copyable note is left out. */
  showNote?: boolean;
  /** Text for the link to the file; defaults to "Open the school's file". */
  openFileText?: string;
  /** A sentence from the law itself, shown on the slip (school page passes it; /check doesn't). */
  lawExcerpt?: string | null;
  /** When there's no doc (on /check): the moment the file was read, so the date is always shown. */
  readAt?: string;
  /** Shown right under the proof (the saved-copies timeline on school pages). */
  history?: ReactNode;
  /** The dated saved copies of this sentence (public-data/live/history), or null: then no row. */
  timeRow?: TimeRowData | null;
  /** "Is the sentence still there?" (public-data/live/history-fix): older vs newer saved copy. School pages only. */
  fixCheck?: ReactNode;
  /** "How this was checked" (the logic check), only where both paths say clear; null hides it. */
  howChecked?: HowCheckedData | null;
  /** The sentence family this quote belongs to, when it is in two or more handbooks. */
  sameWords?: { id: string; handbooks: number; districts: number } | null;
  /** Needed when rendered from a client component (it can't see the server page's language). */
  lang?: Lang;
  /** The school's district, for "From the <district> handbook this school uses." */
  districtName?: string;
  /** Other handbooks with this exact sentence (see mergeRepeats), so it shows as one card, not two. */
  alsoIn?: readonly { doc: Doc | undefined; page: number }[];
  /** The school's own page with the sentence marked (public/evidence), when there is one. */
  pictures?: readonly EvidenceRow[];
  /** false where the law's plain summary is already in the heading above (school page), so it is said once. */
  showPlain?: boolean;
}

/** The polite note a reader can copy. Wording rule: "appears to conflict", never anything stronger. */
function buildNote(finding: Finding, doc: Doc | undefined, rule: RuleCard, schoolName: string, tr: Translator): string {
  return tr.t("note.body", {
    school: schoolName,
    title: displayTitle(doc, tr.lang),
    page: finding.page,
    quote: finding.quote,
    cite: rule.law.cite,
    lawUrl: rule.law.url,
    fileUrl: finding.sourceUrl,
  });
}

function LevelBadge({ finding, tr }: { finding: Finding; tr: Translator }) {
  const { t } = tr;
  if (finding.status === "fixed") {
    return (
      <span className="inline-flex tag bg-fixed text-paper">
        {t("school.fixedCardLabel")}
      </span>
    );
  }
  const style = finding.level === "clear" ? "bg-ink text-pen-tint" : "bg-pen-wash text-ink";
  return (
    <span className={`inline-flex tag ${style}`}>
      {t(`school.level.${finding.level}`)}
    </span>
  );
}

/** "From the 2025-26 handbook — the newest one we could read." when the engine knows the year; else the school year. */
export function yearLine(finding: Finding, tr: Translator = i18n()): string {
  const { t } = tr;
  const { handbookYear, newerVersionUnread } = findingExtras(finding);
  if (handbookYear)
    return t(newerVersionUnread ? "school.newestRead" : "school.handbookYear", {
      year: handbookYear,
    });
  return finding.schoolYear ? t("school.year", { year: finding.schoolYear }) : t("school.yearUnknown");
}

/**
 * What the re-check (scripts/recheck.ts) learned, when it ran: the day it read the file again (only if that's a
 * different day from the first read), that the school's link now answers "not found" (never a fix), and the day a
 * newer copy without this sentence was read (status "fixed").
 */
export function recheckLines(finding: Finding, readAt: string | undefined, tr: Translator = i18n()): string[] {
  const { t } = tr;
  // Day part of an ISO date or date-time, in California time (same rule as formatDate).
  const dayOf = (iso: string) => tr.formatDate(iso);
  const lines: string[] = [];
  if (finding.status === "fixed" && finding.fixedSeenOn) {
    lines.push(t("school.fixedSeenOn", { date: dayOf(finding.fixedSeenOn) }));
  }
  if (finding.lastChecked && (!readAt || dayOf(finding.lastChecked) !== dayOf(readAt))) {
    lines.push(t("school.checkedAgain", { date: dayOf(finding.lastChecked) }));
  }
  if (finding.sourceMissing) lines.push(t("school.sourceMissing"));
  return lines;
}

function pageLabel(finding: Finding, doc: Doc | undefined, { t }: Translator): string {
  return doc?.kind === "pdf" && doc.pages > 0
    ? t("home.proofPageOf", { page: finding.page, pages: doc.pages })
    : t("school.page", { page: finding.page });
}

export function FindingCard({
  finding,
  doc,
  rule,
  schoolName,
  showNote = true,
  openFileText,
  lawExcerpt,
  history,
  timeRow = null,
  fixCheck,
  howChecked = null,
  sameWords = null,
  readAt,
  lang,
  districtName,
  alsoIn = [],
  pictures = [],
  showPlain = true,
}: FindingCardProps) {
  // On server pages the page's language; inside the /check client component it is passed in.
  const tr = lang ? translator(lang) : i18n();
  const { t, formatDate, formatNumber, href } = tr;
  const cite = rule?.law.cite ?? finding.ruleId;
  const isFixed = finding.status === "fixed";
  const hasLink = /^https?:\/\//.test(finding.sourceUrl);
  const { alsoOnPage, note } = findingExtras(finding);

  return (
    <article className="flex flex-col gap-5">
      {/* The verdict first and biggest; then the handbook's own page; then the law (design polish). */}
      {!isFixed && (
        <p className="display verdict max-w-[42ch] text-[1.45rem] leading-tight sm:text-[1.85rem]" data-testid="verdict">
          {t("school.conflictLine", { cite })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <LevelBadge finding={finding} tr={tr} />
        {!isFixed && (
          <span className="text-[0.95rem] text-ink-soft" lang={note ? noteText(note).lang : undefined}>
            {note ? noteText(note).text : t(`school.levelHelp.${finding.level}`)}
          </span>
        )}
      </div>

      {showNote && rule && !isFixed && (
        <p>
          <a href={`#${noteAnchorId(finding.id)}`} className="btn" data-testid="draft-note">
            {t("note.draft")}
          </a>
        </p>
      )}

      <ProofPair
        layout="side"
        label={t("school.compareLaw")}
        sheet={
          <HandbookPage
            title={displayTitle(doc, tr.lang)}
            pageLabel={pageLabel(finding, doc, tr)}
            quote={finding.quote}
            quoteLabel={t("school.quoteLabel")}
            fixed={isFixed}
            note={!isFixed && rule ? <span lang="en">{rule.law.cite}</span> : undefined}
            picture={
              // A fixed finding keeps its struck-through quote: the picture shows the old page.
              !isFixed && pictures.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {pictures.map((row) => (
                    <EvidencePicture
                      key={row.image}
                      row={row}
                      alt={t("home.pictureAlt", { page: row.page, quote: finding.quote })}
                      zoomLabel={t("home.pictureZoom")}
                    />
                  ))}
                </div>
              ) : undefined
            }
            extra={
              alsoOnPage.length > 0 ? (
                <AlsoOnPage sentences={alsoOnPage} maybeLabel={t("school.level.possible")} lang={tr.lang} />
              ) : undefined
            }
          >
            <dl className="flex flex-wrap gap-x-5 gap-y-1">
              <div>
                <dt className="sr-only">{t("school.dtYear")}</dt>
                <dd>{yearLine(finding, tr)}</dd>
              </div>
              {(doc?.fetchedAt ?? readAt) && (
                <div>
                  <dt className="sr-only">{t("school.dtRead")}</dt>
                  <dd>{t("school.readOn", { date: formatDate((doc?.fetchedAt ?? readAt)!) })}</dd>
                </div>
              )}
              {doc && (
                <div>
                  <dt className="sr-only">{t("school.dtSource")}</dt>
                  <dd>
                    {districtName || doc.scope === "school"
                      ? whoseHandbook(doc, districtName ?? "", tr.lang)
                      : t("school.fromDistrict")}
                    <DocFile doc={doc} lang={tr.lang} />
                  </dd>
                </div>
              )}
              {recheckLines(finding, doc?.fetchedAt ?? readAt, tr).map((line) => (
                <div key={line} className="basis-full">
                  <dt className="sr-only">{t("school.dtRecheck")}</dt>
                  <dd className={finding.status === "fixed" ? "font-semibold text-fixed" : ""}>{line}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-ink-soft">{t("home.proofPosted")}</p>
            {hasLink && (
              <p className="mt-3">
                <a
                  href={finding.sourceUrl}
                  className="btn-quiet"
                  rel="noopener noreferrer"
                >
                  {openFileText ?? t("school.openFile")}
                </a>
              </p>
            )}
          </HandbookPage>
        }
        slip={
          <LawSlip
            heading={
              // The verdict is already the line at the top; the slip names the law and the day it was read.
              !isFixed && rule
                ? t("home.proofLawSays", { cite: rule.law.cite, date: formatDate(rule.law.fetchedAt) })
                : t("school.conflictLine", { cite })
            }
            excerpt={lawExcerpt}
            plain={rule && showPlain ? cardText(rule.plain, tr.lang) : undefined}
            lang={tr.lang}
            runningHead={rule?.law.cite}
          >
            {rule && (
              <p className="mt-4 flex flex-col gap-1.5 text-[0.98rem]">
                <a href={rule.law.url} className="font-semibold text-ink underline" rel="noopener noreferrer">
                  {t("school.lawLink", { cite: rule.law.cite })}
                </a>
                <Link href={href(`/rule/${rule.id}`)} className="text-ink underline">
                  {t("school.ruleLink")}
                </Link>
              </p>
            )}
            <p className="mt-4 font-bold text-ink">{t("school.notAdvice")}</p>
          </LawSlip>
        }
      />

      {alsoIn.length > 0 && (
        <p className="-mt-1 max-w-[70ch] text-[0.95rem] text-ink-soft" data-testid="also-in">
          {t("school.alsoIn", {
            list: alsoIn
              .map(({ doc: other, page }) => t("school.alsoInItem", { title: displayTitle(other, tr.lang), page }))
              .join("; "),
          })}
        </p>
      )}

      {/* What a parent can do, right under the finding: above the same words, the time row, the panel and the saved copies. */}
      {rule && !isFixed && (
        <section data-testid="what-to-do" className="rule-top grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-x-10">
          <div>
            <h3 className="text-[1.15rem] font-bold">{t("school.whatToDoLabel")}</h3>
            <p className="mt-1.5" lang={cardText(rule.whatToDo, tr.lang).lang}>
              {cardText(rule.whatToDo, tr.lang).text}
            </p>
          </div>
          {showNote && (
            <CopyNote
              anchorId={noteAnchorId(finding.id)}
              subject={t("note.subject", { title: displayTitle(doc, tr.lang) })}
              note={buildNote(finding, doc, rule, schoolName, tr)}
              text={{
                label: t("note.label"),
                help: t("note.help"),
                copy: t("note.copy"),
                copied: t("note.copied"),
                copyFailed: t("note.copyFailed"),
                email: t("note.email"),
              }}
            />
          )}
        </section>
      )}

      {sameWords && (
        <p className="-mt-1 max-w-[70ch]" data-testid="same-words">
          <Link href={href(`/family/${sameWords.id}`)} className="font-semibold text-ink underline">
            {t(sameWords.districts === 1 ? "sameWords.lineOneDistrict" : "sameWords.line", {
              n: formatNumber(sameWords.handbooks),
              m: formatNumber(sameWords.districts),
            })}
          </Link>
        </p>
      )}

      {timeRow && <TimeRow row={timeRow} />}

      {fixCheck}

      {howChecked && rule && (
        <HowChecked data={howChecked} lawCite={rule.law.cite} lawUrl={rule.law.url} idSuffix={finding.id.replace(/[^A-Za-z0-9_-]/g, "-")} />
      )}

      {history}

    </article>
  );
}
