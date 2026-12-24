// The two "real document" surfaces: a page from the school's handbook (white sheet, its header and the one flagged
// sentence highlighted), and the law printed on a blue slip. ProofPair puts them side by side on wide screens and
// stacked on phones, with a "Compare with the law" label pointing from the law back to the sentence.
// Serif type here = words from a real document. Everything around them is our own words, in sans.
import type { ReactNode } from "react";
import type { OtherSentence } from "@/lib/ui/finding-extras";
import { i18n, noteText, translator, type Lang } from "@/lib/ui/i18n";

interface HandbookPageProps {
  /** Top line of the sheet, e.g. the handbook title. */
  title: string;
  /** e.g. "Page 31 of 85". */
  pageLabel: string;
  quote: string;
  /** Crossed out instead of highlighted (the rule was removed). */
  fixed?: boolean;
  /** Run the one-time highlighter stroke (home hero only). */
  draw?: boolean;
  /** Heading level text read by screen readers before the quote. */
  quoteLabel: string;
  /** Under the quote, inside the page (e.g. "+2 more sentences on this page"). */
  extra?: ReactNode;
  /** Facts under the sheet (date read, school year, link to the file). */
  children?: ReactNode;
  className?: string;
  /** The quote's own language (a Spanish handbook is quoted in Spanish). Defaults to English. */
  quoteLang?: Lang;
  /** The school's own page as a picture with the sentence marked; shown instead of the typed quote when there is one. */
  picture?: ReactNode;
  /** Less space around the typed quote (the home page's first screen must fit a 1440×900 laptop). */
  compact?: boolean;
  /** The red-pen margin note beside the typed quote (e.g. the code section). Wide screens only. */
  note?: ReactNode;
}

/** The red-pen note in the page's margin: a bracket drawn beside the sentence and the code section written next to it. */
function MarginNote({ children }: { children: ReactNode }) {
  return (
    <p
      className="pen-note relative hidden self-stretch pl-4 text-[0.9rem] leading-snug sm:block"
      data-testid="margin-note"
      data-part="mark"
    >
      {/* The bracket: a red pen stroke with a tick at each end (drawn, not a border, so it is not a box edge). */}
      <svg aria-hidden className="absolute top-0 left-0 h-full w-2.5" preserveAspectRatio="none" viewBox="0 0 10 100">
        <path d="M1 2 H8 V98 H1" fill="none" stroke="var(--pen)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      {children}
    </p>
  );
}

export function HandbookPage({
  title,
  pageLabel,
  quote,
  fixed,
  draw,
  quoteLabel,
  extra,
  children,
  className = "",
  quoteLang = "en",
  picture,
  compact = false,
  note,
}: HandbookPageProps) {
  return (
    <figure className={`sheet flex flex-col ${className}`}>
      <div className="flex items-baseline justify-between gap-4 px-5 pt-4 text-[0.85rem] text-ink-soft sm:px-7 sm:pt-5">
        {/* A long title wraps (it was cut off on phones); only the home page's first screen keeps it to one line. */}
        <span className={compact ? "min-w-0 truncate" : "min-w-0 wrap-anywhere"} title={title} lang="en">
          {title}
        </span>
        <span className="shrink-0 font-semibold text-ink tnum">{pageLabel}</span>
      </div>
      {picture ? (
        <div
          className={`flex flex-col px-3 sm:px-5 ${compact ? "gap-2 pt-2 pb-3 sm:pt-2.5 sm:pb-2" : "gap-4 pt-4 pb-5 sm:pt-5 sm:pb-6"}`}
        >
          {picture}
          {/* The words typed out too, so they can be read on a small screen, selected and searched. */}
          <div className={note ? "sm:grid sm:grid-cols-[minmax(0,1fr)_7.5rem] sm:gap-x-4" : undefined}>
            <blockquote
              className={`font-law text-ink ${compact ? "text-[1rem] leading-[1.45] sm:text-[1.05rem]" : "text-[1.05rem] leading-[1.6]"}`}
              data-testid="picture-transcript"
            >
              <span className="sr-only">{quoteLabel}: </span>
              <span lang={quoteLang}>{quote}</span>
            </blockquote>
            {note && <MarginNote>{note}</MarginNote>}
          </div>
          {extra}
        </div>
      ) : (
        <div
          className={`flex flex-col gap-4 px-5 sm:px-7 ${compact ? "pt-5 pb-6 sm:pt-5 sm:pb-5" : "pt-7 pb-8 sm:pt-9 sm:pb-10"}`}
        >
          <blockquote className="font-law text-[1.25rem] leading-[1.6] text-ink sm:text-[1.5625rem]">
            <span className="sr-only">{quoteLabel}: </span>
            {/* Handbooks are quoted as written, whatever the page language. */}
            <span
              lang={quoteLang}
              className={
                fixed ? "line-through decoration-ink-soft/70 decoration-2" : `marker ${draw ? "marker-draw" : ""}`
              }
            >
              {quote}
            </span>
          </blockquote>
          {extra}
        </div>
      )}
      {children && (
        <figcaption className={`px-5 pt-1 text-[0.95rem] text-ink-soft sm:px-7 ${compact ? "pb-1.5 leading-snug" : "pb-5"}`}>
          {children}
        </figcaption>
      )}
    </figure>
  );
}

interface LawSlipProps {
  /** "This handbook text appears to conflict with …" */
  heading: string;
  /** A sentence of the law itself, quoted from the saved law file. */
  excerpt?: string | null;
  /** Plain-words version, our words (a rule card line carries its own language). */
  plain?: string | { text: string; lang: Lang };
  /** Needed when rendered from a client component; otherwise the page's language. */
  lang?: Lang;
  children?: ReactNode;
  className?: string;
  /** The citation, set as the running head at the top of the law-book page (e.g. "Cal. Educ. Code § 49056"). */
  runningHead?: string;
}

export function LawSlip({ heading, excerpt, plain, lang, children, className = "", runningHead }: LawSlipProps) {
  const tr = lang ? translator(lang) : i18n();
  // The law is quoted in English; Spanish pages say so first ("Texto oficial de la ley (en inglés)").
  const excerptLabel = tr.lang === "es" ? tr.t("rule.lawTextLabel") : undefined;
  const plainLine = typeof plain === "string" ? { text: plain, lang: undefined } : plain;
  return (
    <aside className={`slip p-5 sm:p-7 ${className}`}>
      {runningHead && (
        <p className="running-head mb-2" lang="en" aria-hidden>
          {runningHead}
        </p>
      )}
      <p className="text-[1.05rem] leading-snug font-bold text-ink">{heading}</p>
      {excerpt && excerptLabel && <p className="mt-3 text-[0.9rem] font-semibold text-ink-soft">{excerptLabel}</p>}
      {excerpt && (
        <blockquote
          lang="en"
          className={`${excerptLabel ? "mt-1" : "mt-3"} font-law text-[1.02rem] leading-[1.7] whitespace-pre-line text-ink`}
        >
          {excerpt}
        </blockquote>
      )}
      {plainLine && (
        <p className="mt-3 text-ink-soft" lang={plainLine.lang}>
          {plainLine.text}
        </p>
      )}
      {children}
    </aside>
  );
}


interface ProofPairProps {
  /** "Compare with the law" */
  label: string;
  sheet: ReactNode;
  slip: ReactNode;
  /** "side": page and law side by side on wide screens (the /story deck, which must fit one 1080 px frame). */
  layout?: "stack" | "side";
}

export function ProofPair({ label, sheet, slip, layout = "stack" }: ProofPairProps) {
  if (layout === "side") {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-y-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-2">
        <div className="lg:row-span-2">{sheet}</div>
        <p className="pt-3 text-[0.95rem] font-semibold text-ink-soft lg:pt-0">{label}</p>
        <div>{slip}</div>
      </div>
    );
  }
  return (
    // One column, read top to bottom: the handbook's page, then the law (design polish).
    <div className="flex max-w-3xl flex-col gap-3">
      <div>{sheet}</div>
      <p className="pt-5 text-[0.95rem] font-semibold text-ink-soft">{label}</p>
      <div>{slip}</div>
    </div>
  );
}

/** "+2 more sentences on this page", opening to the other flagged sentences from the same page. */
export function AlsoOnPage({
  sentences,
  maybeLabel,
  lang,
}: {
  sentences: OtherSentence[];
  maybeLabel: string;
  lang?: Lang;
}) {
  const { tCount } = lang ? translator(lang) : i18n();
  return (
    <details className="text-[0.98rem]">
      <summary className="cursor-pointer font-semibold text-ink underline decoration-ink-soft/60 underline-offset-4">
        {tCount("school.alsoOnPage", sentences.length)}
      </summary>
      <ul className="mt-3 flex flex-col gap-4">
        {sentences.map((s) => (
          <li key={s.quote}>
            <p className="font-law text-[1.05rem] leading-[1.7] text-ink" lang="en">
              <span className={`box-decoration-clone px-0.5 ${s.maybe ? "bg-pen-wash" : "bg-pen-tint"}`}>
                {s.quote}
              </span>
            </p>
            {(s.maybe || s.note) && (
              <p className="mt-1 text-[0.92rem] text-ink-soft">
                {s.maybe && <span className="font-semibold text-ink">{maybeLabel}. </span>}
                {s.note && <span lang={noteText(s.note).lang}>{noteText(s.note).text}</span>}
              </p>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
