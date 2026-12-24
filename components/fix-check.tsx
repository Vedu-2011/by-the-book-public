// "Is the sentence still there?" under a finding: the older saved copy and the newer one (Internet Archive), each with
// its date and a link, and the answer in words: still there / not in a later saved copy / added after the law /
// can't tell (with the reason). Data: public-data/live/history-fix (lib/ui/history-fix.ts). Never says why a sentence
// changed or who changed it.
import Link from "next/link";
import type { FixCopy, FixView } from "@/lib/ui/history-fix";
import { formatDate, href, t, tCount } from "@/lib/ui/i18n";

function CopyLine({ copy, label }: { copy: FixCopy; label: string }) {
  return (
    <li className="flex flex-col gap-0.5">
      <span className="text-[0.95rem] text-ink-soft">{label}</span>
      <span>
        <strong className="tnum">{formatDate(copy.date)}</strong>
        {": "}
        {t(copy.has ? "fixCheck.has" : "fixCheck.hasNot")}{" "}
        <a
          href={copy.url}
          rel="noopener noreferrer"
          className="font-semibold text-ink underline"
        >
          {t("fixCheck.open", { date: formatDate(copy.date) })}
        </a>
      </span>
    </li>
  );
}

interface FixCheckProps {
  view: FixView;
  /** The saved-copies list further down, when it is of another handbook link: how many copies, and its anchor. */
  otherList?: { copies: number; id: string } | null;
}

export function FixCheck({ view, otherList = null }: FixCheckProps) {
  const single = view.outcome === "still-there" && view.copiesRead === 1;
  return (
    <aside
      aria-label={t("fixCheck.title")}
      className="rounded-md bg-desk p-5 sm:p-6"
      data-fix-check={view.outcome}
    >
      <p className="text-[0.95rem] font-bold tracking-wide text-ink-soft uppercase">
        {t("fixCheck.title")}
      </p>
      <p className="mt-2 text-[1.35rem] leading-snug font-semibold">
        {t(`fixCheck.answer.${view.outcome}`)}
      </p>

      {view.outcome === "cant-tell" && view.reason && (
        <p className="mt-2 max-w-[62ch]">
          {t(`fixCheck.reason.${view.reason}`)}
        </p>
      )}

      {(view.older || view.newer) && (
        <ul className="mt-3 flex max-w-[62ch] flex-col gap-2.5">
          {view.older && (
            <CopyLine copy={view.older} label={t("fixCheck.older")} />
          )}
          {view.newer && (
            <CopyLine
              copy={view.newer}
              label={t(
                view.outcome === "still-there"
                  ? "fixCheck.newest"
                  : "fixCheck.newer",
              )}
            />
          )}
        </ul>
      )}

      {single && (
        <p className="mt-2 max-w-[62ch] text-[0.95rem] text-ink-soft">
          {t("fixCheck.single")}
        </p>
      )}
      {otherList && (
        <p className="mt-2 max-w-[62ch] text-[0.95rem] text-ink-soft" data-testid="other-link-copies">
          {t("fixCheck.otherLink")}{" "}
          <a href={`#${otherList.id}`} className="font-semibold text-ink underline">
            {tCount("fixCheck.otherLinkCopies", otherList.copies)}
          </a>
        </p>
      )}
      {view.outcome === "still-there" && view.olderCopyLackedIt && (
        <p className="mt-2 max-w-[62ch] text-[0.95rem] text-ink-soft">{t("fixCheck.olderLacked")}</p>
      )}
      {view.outcome === "added-after-law" && (
        <p className="mt-2 text-[0.95rem] text-ink-soft">
          {t("fixCheck.lawStart", { date: formatDate(view.lawStart) })}
        </p>
      )}

      <p className="mt-3 text-[0.95rem] text-ink-soft">
        {t("fixCheck.sentenceLabel")}
      </p>
      <blockquote
        className="mt-1 max-w-[62ch] rounded-xl bg-page px-4 py-3 font-law leading-relaxed"
        lang="en"
      >
        “{view.quote}”
      </blockquote>

      <p className="mt-3 max-w-[62ch] text-[0.95rem] text-ink-soft">
        {t("fixCheck.credit")}{" "}
        <Link
          href={href("/fixed")}
          className="font-semibold text-ink underline"
        >
          {t("fixCheck.allSchools")}
        </Link>
      </p>
    </aside>
  );
}
