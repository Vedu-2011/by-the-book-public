// A small, real example of a result for /check: the featured handbook sentence and the law it appears to conflict
// with, stacked. Real data only (the same hand-checked finding as the home page); hidden on phones.
interface HandbookPreviewProps {
  caption: string;
  pageLabel: string;
  quote: string;
  /** "This handbook text appears to conflict with …" */
  lawLine: string;
  compareLabel: string;
}

export function HandbookPreview({ caption, pageLabel, quote, lawLine, compareLabel }: HandbookPreviewProps) {
  return (
    <figure className="hidden flex-col gap-3 lg:flex">
      <div className="sheet px-5 pt-3 pb-5">
        <p className="text-right text-[0.8rem] font-semibold text-ink tnum">{pageLabel}</p>
        <blockquote className="mt-2 font-book text-[1rem] leading-[1.7] text-ink">
          <span className="marker">{quote}</span>
        </blockquote>
      </div>
      <p aria-hidden className="flex items-center gap-2 pl-1 text-[0.9rem] font-semibold text-ink-soft">
        <svg viewBox="0 0 24 24" className="size-4 rotate-90" fill="none" stroke="currentColor" strokeWidth={2.4}>
          <path d="M19 12H5M11 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {compareLabel}
      </p>
      <p className="slip px-5 py-4 text-[0.95rem] leading-snug font-bold text-ink">{lawLine}</p>
      <figcaption className="mt-1 max-w-[40ch] text-ink-soft">{caption}</figcaption>
    </figure>
  );
}
