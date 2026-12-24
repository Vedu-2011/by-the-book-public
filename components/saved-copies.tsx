// "The same sentence, saved over the years": one dot per Internet Archive copy of the handbook page, the law's start
// marked, filled dots = the copy has the sentence. The drawing is for eyes and mouse only (aria-hidden, links out of
// the tab order); the same copies are a plain list of links underneath for keyboard and screen readers. No motion.
import type { CSSProperties } from "react";
import type { CopyState, SavedHistory } from "@/lib/ui/archive";
import { inEveryCopy } from "@/lib/ui/archive";
import { formatDate, t, tCount } from "@/lib/ui/i18n";

const DOT_STYLE: Record<CopyState, string> = {
  present: "bg-ink",
  absent: "bg-paper shadow-[inset_0_0_0_2.5px_var(--ink)]",
  unreadable: "bg-page outline-2 outline-dashed outline-ink-soft -outline-offset-2",
};

export function historySentence(h: SavedHistory): string {
  const date = formatDate(h.lawStart);
  if (h.story === "removed") {
    return t("history.removed", {
      n: h.copies,
      first: formatDate(h.firstWithQuote ?? h.lawStart),
      last: formatDate(h.lastWithQuote ?? h.lawStart),
    });
  }
  if (inEveryCopy(h)) return t("history.everyCopy", { n: h.copies, date });
  return t("history.someCopies", {
    n: h.copies,
    r: h.readable,
    b: h.beforeLaw.withQuote,
    br: h.beforeLaw.readable,
    a: h.afterLaw.withQuote,
    ar: h.afterLaw.readable,
    date,
  });
}

/** Keep a label inside the line near its ends. */
function anchor(x: number): string {
  if (x < 25) return "translate-x-0";
  if (x > 75) return "-translate-x-full";
  return "-translate-x-1/2";
}

function Dot({ state }: { state: CopyState }) {
  return <span aria-hidden className={`inline-block size-3 shrink-0 rounded-full ${DOT_STYLE[state]}`} />;
}

function Chart({ h }: { h: SavedHistory }) {
  return (
    <div aria-hidden className="relative mx-1.5 mt-5 select-none">
      <p className="relative h-6 text-[0.85rem] font-semibold whitespace-nowrap text-ink">
        <span className={`absolute top-0 ${anchor(h.lawX)}`} style={{ left: `${h.lawX}%` }}>
          {t("history.lawMark", { date: formatDate(h.lawStart) })}
        </span>
      </p>
      {/* Stack heights come in as CSS variables: phones (--h, --r) and wide screens (--hw, --rw) differ. */}
      <div
        className="relative h-[calc(var(--h)*1.05rem+1.1rem)] lg:h-[calc(var(--hw)*1.05rem+1.1rem)]"
        style={{ "--h": h.rows, "--hw": h.rowsWide } as CSSProperties}
      >
        {/* the law's start: a solid bar through the dots */}
        <span
          className="absolute top-0 bottom-0 w-[3px] -translate-x-1/2 rounded-full bg-ink"
          style={{ left: `${h.lawX}%` }}
        />
        {/* the line */}
        <span className="absolute right-0 bottom-[0.3rem] left-0 h-[3px] rounded-full bg-ink-soft/45" />
        {h.dots.map((d, i) => (
          <a
            key={`${d.date}-${i}`}
            href={d.archiveUrl}
            tabIndex={-1}
            rel="noopener noreferrer"
            title={`${formatDate(d.date)}: ${t(`history.${d.state}`)}`}
            className="absolute bottom-[calc(var(--r)*1.05rem-0.07rem)] flex size-5 -translate-x-1/2 items-center justify-center rounded-full hover:bg-pen-tint lg:bottom-[calc(var(--rw)*1.05rem-0.07rem)]"
            style={{ left: `${d.x}%`, "--r": d.row, "--rw": d.rowWide } as CSSProperties}
          >
            <Dot state={d.state} />
          </a>
        ))}
      </div>
      {/* Jan 1 of each year (the last tick is the end of the line, so it gets no label) */}
      <div className="relative mt-1 h-5 text-[0.8rem] text-ink-soft tnum">
        {h.years.slice(0, -1).map((y) => (
          <span key={y.year} className="absolute top-0" style={{ left: `${y.x}%` }}>
            <span className="absolute -top-1.5 left-0 h-1.5 w-[2px] bg-ink-soft/60" />
            <span className="pl-1">{y.year}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

interface SavedCopiesProps {
  history: SavedHistory;
  /** Anchor for the home page's link ("#saved-copies"). */
  id?: string;
  /** True when the "Is the sentence still there?" box above counts another handbook link: then say which link this is. */
  otherLink?: boolean;
}

export function SavedCopies({ history: h, id = "saved-copies", otherLink = false }: SavedCopiesProps) {
  const states = (["present", "absent", "unreadable"] as const).filter((s) => h.dots.some((d) => d.state === s));
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 rule-top">
      <h2 id={`${id}-title`} className="display text-[1.6rem] leading-tight sm:text-[1.9rem]">
        {t("history.title")}
      </h2>
      <p className="mt-2 max-w-[62ch] text-[1.05rem]">{historySentence(h)}</p>
      {otherLink && (
        <p className="mt-2 max-w-[62ch] text-[0.95rem] text-ink-soft" data-testid="which-link">
          {t("history.whichLink")}{" "}
          <a href={h.sourceUrl} rel="noopener noreferrer" className="font-semibold wrap-anywhere text-ink underline">
            {h.sourceUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
          </a>
        </p>
      )}

      <Chart h={h} />

      <ul aria-hidden className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[0.92rem] text-ink-soft">
        {states.map((s) => (
          <li key={s} className="flex items-center gap-2">
            <Dot state={s} />
            {t(`history.${s}`)}
          </li>
        ))}
      </ul>

      <details className="mt-5">
        <summary className="cursor-pointer font-semibold text-ink underline decoration-ink-soft/60 underline-offset-4">
          {tCount("history.list", h.copies)}
        </summary>
        <ol className="mt-4 grid gap-x-8 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {h.dots.map((d, i) => (
            <li key={`${d.date}-${i}`} className="flex items-start gap-2.5">
              <span className="mt-1.5">
                <Dot state={d.state} />
              </span>
              <span>
                <a href={d.archiveUrl} className="font-semibold text-ink underline tnum" rel="noopener noreferrer">
                  {t("history.open", { date: formatDate(d.date) })}
                </a>
                <span className="block text-[0.92rem] text-ink-soft">
                  {t(`history.${d.state}`)}
                  {d.note && <>. {d.note}</>}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </details>

      <p className="mt-5 text-[0.92rem] text-ink-soft">{t("history.credit")}</p>
    </section>
  );
}
