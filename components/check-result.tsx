"use client";
// The answer on /check: the same handbook sheet + law slip as school pages for every finding, or "Nothing found for
// the laws we check" with those laws listed, or an honest "we couldn't read the words" for scanned files.
// "Copy this result" copies a short plain-text summary. Nothing is sent or stored.
import { Fragment, useState } from "react";
import { CheckLogic, CheckLogicStatus } from "@/components/check-logic";
import { FindingCard } from "@/components/finding-card";
import type { LogicEvent, LogicSummaryEvent } from "@/engine/check/logic";
import type { Doc, Finding, RuleCard } from "@/lib/schema";
import { attachLogic } from "@/lib/ui/check-logic";
import { resultTitle, shareText, type CheckedLaw } from "@/lib/ui/check-view";
import { leadLawFirst } from "@/lib/ui/laws";
import { useT } from "@/lib/ui/use-lang";

export interface CheckResultProps {
  findings: Finding[];
  rules: Record<string, RuleCard>;
  pagesRead: number;
  scanned: boolean;
  pageLimit: number | null;
  /** A saved file that isn't a school handbook: the answer says "this file" instead. */
  notHandbook?: boolean;
  checkedAt: string;
  laws: CheckedLaw[];
  /** The link that was checked (null for an uploaded file). */
  link: string | null;
  /** The published handbook when this was one of the examples: its real title and the day the statewide read opened it. */
  savedDoc?: Doc | null;
  /** The logic check's events so far (each drawn under its finding), its summary, and whether the stream ended. */
  logic?: LogicEvent[];
  logicSummary?: LogicSummaryEvent | null;
  logicDone?: boolean;
  onAgain: () => void;
}

function CopyResult({ text }: { text: string }) {
  const { t } = useT();
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={copy}
        className="self-start btn"
      >
        {t("check.copy")}
      </button>
      <p role="status" className="text-[0.95rem] font-bold">
        {status === "copied" ? t("check.copied") : status === "failed" ? t("check.copyFailed") : ""}
      </p>
      {status === "failed" && (
        <textarea
          readOnly
          value={text}
          rows={8}
          aria-label={t("check.copy")}
          onFocus={(e) => e.currentTarget.select()}
          className="w-full max-w-2xl rounded-xl bg-paper px-4 py-3 text-[0.95rem] text-ink"
        />
      )}
    </div>
  );
}

function LawList({ laws }: { laws: CheckedLaw[] }) {
  const { t } = useT();
  return (
    <div className="mt-5 rule-top">
      <h3 className="font-bold">{t("check.lawsChecked")}</h3>
      <ul className="mt-2 flex flex-col gap-2">
        {laws.map((law) => (
          <li key={law.id}>
            <span className="block">{law.title}</span>
            <a href={law.url} className="text-[0.95rem] font-semibold text-ink underline" rel="noopener noreferrer">
              {law.cite}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CheckResult({
  rules,
  pagesRead,
  scanned,
  pageLimit,
  notHandbook = false,
  checkedAt,
  laws,
  link,
  savedDoc = null,
  logic = [],
  logicSummary = null,
  logicDone = true,
  onAgain,
  findings: found,
}: CheckResultProps) {
  // Same order as a school page: recess first, then the other laws, each by page.
  const findings = leadLawFirst(found);
  const tr = useT();
  const { t, tCount, formatDate, href } = tr;
  const heading = resultTitle(findings, tr);
  const logicFor = attachLogic(findings, logic);
  const title = heading?.title ?? (scanned ? t("check.scannedTitle") : t("check.noneTitle"));
  const summary = shareText(
    {
      link,
      findings,
      rules,
      laws,
      pagesRead,
      notHandbook,
      checkedOn: formatDate(checkedAt),
      siteUrl: typeof window === "undefined" ? href("/check") : `${window.location.origin}${href("/check")}`,
    },
    tr,
  );

  return (
    <section aria-labelledby="result" className="flex flex-col gap-10">
      <div className="max-w-2xl">
        <h2 id="result" className="display text-[2rem] leading-tight sm:text-[2.4rem]">
          {title}
        </h2>
        {heading?.more && <p className="mt-2 font-semibold">{heading.more}</p>}
        <p className="mt-2 text-ink-soft">
          {/* A long file: one line, "We read the first 80 pages of this handbook." (never two lines saying it twice). */}
          {pageLimit !== null ? t(notHandbook ? "check.pageLimitFile" : "check.pageLimit", { n: pageLimit }) : tCount("check.pagesRead", pagesRead)}
        </p>
        {savedDoc && (
          <p className="mt-1 font-semibold" data-testid="saved-read">
            {t("check.fromStatewide", { date: formatDate(savedDoc.fetchedAt) })}
          </p>
        )}
        {scanned && findings.length === 0 && <p className="mt-3">{t("check.scannedBody")}</p>}
        {!scanned && findings.length === 0 && (
          <>
            <p className="mt-3">{t(notHandbook ? "check.noneBodyFile" : "check.noneBody")}</p>
            {laws.length > 0 && <LawList laws={laws} />}
          </>
        )}
        <p className="mt-3 font-bold">{t("check.californiaLaw")}</p>
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
          {!scanned && <CopyResult text={summary} />}
          <button
            type="button"
            onClick={onAgain}
            className="self-start btn-quiet"
          >
            {t("check.again")}
          </button>
        </div>
        <p className="mt-3 text-[0.92rem] text-ink-soft">{t("check.copyNothingKept")}</p>
      </div>

      {findings.length > 0 && <CheckLogicStatus summary={logicSummary} done={logicDone} received={logic.length} />}

      {findings.map((finding, i) => (
        <Fragment key={finding.id}>
          <FindingCard
          finding={finding}
          doc={savedDoc && finding.sourceUrl === savedDoc.url ? savedDoc : undefined}
          rule={rules[finding.ruleId] ?? null}
          schoolName=""
          showNote={false}
          openFileText={t("check.openFile")}
          readAt={checkedAt}
          lang={tr.lang}
          />
          {logicFor.has(finding.id) && <CheckLogic event={logicFor.get(finding.id)!} idSuffix={String(i)} />}
        </Fragment>
      ))}
    </section>
  );
}
