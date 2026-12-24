"use client";
// /check: one finding's logic check, drawn from its "logic" event as it arrives (docs/LOGIC.md "Live check events"):
// the facts with their words, the made-up cases tried, the answer, the test case, what was searched for an excuse, and
// which checkers ran. A checker that did not run is never shown. The engine's own sentences are English, marked so.
import type { LogicEvent, LogicSummaryEvent } from "@/engine/check/logic";
import { LogicLine, LogicLines } from "@/components/logic-line";
import {
  checkerState,
  oneCheckerReason,
  rerunCommand,
  slotKey,
} from "@/lib/ui/check-logic";
import { useT } from "@/lib/ui/use-lang";

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-5">
      <dt className="font-semibold text-ink">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export function CheckLogic({
  event,
  idSuffix,
}: {
  event: LogicEvent;
  idSuffix: string;
}) {
  const { t, tCount, formatNumber: n, lang } = useT();
  const slot = (s: string) => {
    const key = slotKey(s);
    return key ? t(key) : s;
  };
  const state = checkerState(event);
  const command =
    event.source === "saved" ? rerunCommand(event.checkers.note) : null;
  const tc = event.testCase;
  const titleId = `check-logic-${idSuffix}`;

  return (
    <section
      aria-labelledby={titleId}
      className="rule-top"
      data-testid="check-logic"
      data-answer={event.answer}
    >
      <h3 id={titleId} className="text-[1.15rem] font-bold">
        {t("checkLogic.title")}
      </h3>
      <p className="mt-2 font-semibold" data-testid="check-logic-answer">
        {t(`checkLogic.answer.${event.answer}`)}
      </p>
      {event.answer !== event.todaysDecision && (
        <p className="mt-1 text-[0.95rem]">
          {t("checkLogic.differs", {
            today: t(`checkLogic.verdict.${event.todaysDecision}`),
            logic: t(`checkLogic.verdict.${event.answer}`),
          })}
        </p>
      )}
      <dl className="mt-4 flex flex-col gap-4">
        <Row label={t("checkLogic.facts")}>
          <ul className="flex flex-col gap-2">
            {event.facts.map((f, i) => (
              <li key={i}>
                <span className="font-semibold">{slot(f.slot)}:</span>{" "}
                <q lang="en">{f.words}</q>{" "}
                <span className="text-ink-soft">
                  {t("school.page", { page: f.page })}
                  {f.from === "defender" &&
                    ` · ${t("checkLogic.fromDefender")}`}
                </span>
              </li>
            ))}
          </ul>
          {event.notStated.length > 0 && (
            <p className="mt-2 text-[0.95rem] text-ink-soft">
              {t("checkLogic.notStated", {
                list: event.notStated.map(slot).join(", "),
              })}
            </p>
          )}
          {(event.notStatedInPart?.length ?? 0) > 0 && (
            <p className="mt-2 text-[0.95rem] text-ink-soft" data-testid="check-logic-in-part">
              {t("checkLogic.notStatedInPart", {
                list: (event.notStatedInPart ?? []).map(slot).join(", "),
              })}
            </p>
          )}
        </Row>
        <Row label={t("checkLogic.cases")}>
          <span data-testid="check-logic-cases">
            {tCount("checkLogic.casesLine", event.cases, {
              conflict: n(event.conflictCases),
            })}
          </span>
        </Row>
        {event.decidingFacts.length > 0 && (
          <Row label={t("checkLogic.settle")}>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {event.decidingFacts.map((d) => (
                <li key={d.id}>
                  <LogicLine text={d.question} lang={lang} />
                </li>
              ))}
            </ul>
          </Row>
        )}
        {tc && (
          <Row label={t("checkLogic.testCase")}>
            <span>
              <LogicLines lines={[tc.whatHappened, tc.handbookSays]} lang={lang} />
            </span>
            <span className="mt-1 block">
              <LogicLine text={tc.lawSays} lang={lang} />
            </span>
            {tc.lawWords.length > 0 && (
              <span className="mt-1 block text-[0.95rem]" lang="en">
                {tc.lawWords.map((w) => `“${w}”`).join(" … ")}
              </span>
            )}
            {tc.assumptions.length > 0 && (
              <span className="mt-1 block text-[0.92rem] text-ink-soft">
                <LogicLines lines={tc.assumptions} lang={lang} />
              </span>
            )}
          </Row>
        )}
        <Row label={t("checkLogic.excuse")}>
          <span className="block">
            {tCount("checkLogic.pagesSearched", event.excuse.pagesSearched)}{" "}
            {event.excuse.found.length === 0 && t("checkLogic.nothingFound")}
          </span>
          {event.excuse.found.length > 0 && (
            <ul className="mt-1 flex flex-col gap-1">
              {event.excuse.found.map((f, i) => (
                <li key={i}>
                  <q lang="en">{f.words}</q>{" "}
                  <span className="text-ink-soft">
                    {t("school.page", { page: f.page })}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {event.excuse.answerBefore !== event.excuse.answerAfter && (
            <span className="mt-1 block font-semibold">
              {t("checkLogic.excuseChanged", {
                before: t(`checkLogic.verdict.${event.excuse.answerBefore}`),
                after: t(`checkLogic.verdict.${event.excuse.answerAfter}`),
              })}
            </span>
          )}
        </Row>
        <Row label={t("checkLogic.checkers")}>
          <span
            className="block"
            data-testid="check-logic-checkers"
            data-state={state}
          >
            {state === "both" &&
              t(
                event.source === "saved"
                  ? "checkLogic.bothSaved"
                  : "checkLogic.bothLive",
              )}
            {state === "differ" &&
              t("checkLogic.differ", {
                ts: t(`checkLogic.verdict.${event.checkers.typescript}`),
                z3: t(`checkLogic.verdict.${event.checkers.z3 ?? "none"}`),
              })}
            {state === "oneLive" && t("checkLogic.oneLive")}
            {state === "oneSaved" && t("checkLogic.oneSaved")}
          </span>
          {state === "oneLive" && (
            <span className="mt-1 block text-[0.95rem] text-ink-soft">
              {t("checkLogic.why")}{" "}
              <span lang="en">{oneCheckerReason(event.checkers.note)}</span>
            </span>
          )}
          {event.checkers.ms && (
            <span className="mt-1 block text-[0.95rem] text-ink-soft">
              {event.checkers.ms.z3 !== null && event.checkers.z3 !== null
                ? t("checkLogic.timeBoth", {
                    ts: n(Math.round(event.checkers.ms.typescript)),
                    z3: n(Math.round(event.checkers.ms.z3)),
                  })
                : t("checkLogic.timeOne", {
                    ts: n(Math.round(event.checkers.ms.typescript)),
                  })}
            </span>
          )}
          {command && (
            <details className="mt-1">
              <summary className="cursor-pointer text-[0.95rem] underline">
                {t("checkLogic.rerun")}
              </summary>
              <code className="mt-2 block overflow-x-auto rounded-lg bg-paper px-3 py-2 text-[0.85rem] break-all whitespace-pre-wrap">
                {command}
              </code>
            </details>
          )}
        </Row>
      </dl>
    </section>
  );
}

/** After the result: "checking the logic…" while events arrive, then one line on how many passages got it. */
export function CheckLogicStatus({
  summary,
  done,
  received,
}: {
  summary: LogicSummaryEvent | null;
  done: boolean;
  received: number;
}) {
  const { t, tCount, formatNumber: n } = useT();
  if (!summary && done) return null; // an older server, or the stream ended early: nothing to say
  if (summary && summary.passages === 0) return null; // nothing clear or possible to check
  return (
    <div
      role="status"
      className="max-w-2xl text-[1rem]"
      data-testid="check-logic-status"
    >
      {!summary ? (
        <p className="font-semibold">
          {tCount("checkLogic.running", received)}
        </p>
      ) : (
        <>
          <p className="font-semibold">
            {t("checkLogic.summary", {
              checked: n(summary.checked),
              passages: n(summary.passages),
            })}
            {summary.z3 === "not_run" && ` ${t("checkLogic.summaryOne")}`}
          </p>
          {summary.note && <SummaryNote note={summary.note} />}
          {summary.costUsd > 0 && (
            <p className="mt-1 text-ink-soft">
              {t("checkLogic.cost", { usd: summary.costUsd.toFixed(4) })}
            </p>
          )}
        </>
      )}
    </div>
  );
}

const MISSING_NOTE = /^(\d+) of (\d+) passages have no saved logic check yet\.$/;

/** The summary note in the page's language when it is the known "N of M passages…" line, else as written (English). */
function SummaryNote({ note }: { note: string }) {
  const { t, formatNumber: n } = useT();
  const missing = MISSING_NOTE.exec(note);
  if (missing) {
    return <p className="mt-1 text-ink-soft">{t("checkLogic.summaryMissing", { missing: n(Number(missing[1])), wanted: n(Number(missing[2])) })}</p>;
  }
  return (
    <p className="mt-1 text-ink-soft" lang="en">
      {note}
    </p>
  );
}
