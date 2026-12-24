// /how-we-check: "How we check ourselves" (ui-3-claude-b.md step 5). One card per self-check: what it is, today's
// number, what did not pass, and the file. Every number is read from a data file; a file made from older findings
// shows "being rebuilt" instead of a number. Never "proof", "proved", "guaranteed", "first" or "copied".
import type { Metadata } from "next";
import { ThreeCounts } from "@/components/three-counts";
import { loadThreeCounts } from "@/lib/ui/three-counts";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  countAllLogicCheckFiles,
  loadAllResults,
  loadIndex,
  loadLogicChecks,
  loadSchools,
  loadSelfCheckFiles,
} from "@/lib/ui/data";
import { formatNumber as n, href, t, tCount, translator } from "@/lib/ui/i18n";
import { dataText } from "@/lib/ui/data-es";
import { findingsWithPanel } from "@/lib/ui/logic";
import {
  censusSummary,
  checkersAgree,
  compilerSummary,
  consistencySummary,
  freshness,
  headlineDoubleConfirmed,
  trapSummary,
} from "@/lib/ui/self-checks";
import { isStateLive, loadOtherStateResults, loadStateIndex, loadStateSchools } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";

export function generateMetadata(): Metadata {
  return { title: t("selfChecks.title"), description: t("selfChecks.metaDescription") };
}

type State = "shown" | "rebuilding" | "inProgress" | "noNumber";

interface CardProps {
  id: string;
  title: string;
  what: string;
  state: State;
  number?: ReactNode;
  notPassed?: ReactNode;
  links?: { href: string; label: string }[];
  code?: string;
  /** Did every case pass? Shown as a word, not only a color. */
  passes?: boolean;
}

const PENDING: Record<Exclude<State, "shown">, string> = {
  rebuilding: "selfChecks.rebuilding",
  inProgress: "selfChecks.inProgress",
  noNumber: "selfChecks.noNumber",
};

function Card({ id, title, what, state, number, notPassed, links = [], code, passes }: CardProps) {
  return (
    <section
      aria-labelledby={`sc-${id}`}
      data-testid={`self-check-${id}`}
      data-state={state}
      className="flex flex-col gap-3 rule-top"
    >
      <div className="flex flex-col-reverse items-start gap-2">
        <h2 id={`sc-${id}`} className="text-[1.3rem] font-bold leading-snug">
          {title}
        </h2>
        <span
          data-testid="self-check-badge"
          className={`shrink-0 tag ${
            state !== "shown" ? "bg-paper text-ink-soft" : passes ? "bg-ink text-paper" : "text-ink"
          }`}
        >
          {state !== "shown" ? t("selfChecks.badgeNone") : passes ? t("selfChecks.badgePass") : t("selfChecks.badgeFail")}
        </span>
      </div>
      <p className="max-w-[60ch]">{what}</p>
      {state === "shown" ? (
        <p className="tnum text-[1.25rem] font-bold" data-testid="self-check-number">
          {number}
        </p>
      ) : (
        <p className="rounded-xl bg-paper px-4 py-3 font-semibold" data-testid="self-check-pending">
          {t(PENDING[state])}
        </p>
      )}
      {state === "shown" && notPassed && <div className="max-w-[60ch]">{notPassed}</div>}
      {code && (
        <p>
          <code className="rounded-lg bg-paper px-2 py-1 text-[0.92rem]" lang="en">
            {code}
          </code>
        </p>
      )}
      {links.length > 0 && (
        <p className="mt-auto flex flex-wrap gap-x-5 gap-y-1 pt-1">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="font-semibold text-ink underline" prefetch={false}>
              {l.label}
            </Link>
          ))}
        </p>
      )}
    </section>
  );
}

export default function HowWeCheckPage() {
  const files = loadSelfCheckFiles();
  const indexes = { CA: loadIndex()?.generatedAt, IL: loadStateIndex("IL")?.generatedAt };
  // Every published finding, all four states: the headline and the "two readers" line count the same set.
  const findings = [...loadAllResults(), ...loadOtherStateResults()].flatMap((r) => r.findings);
  // Each finding's school, so the replay count matches what the school pages show (lib/ui/logic howChecked).
  const schoolsByCds = new Map<string, { gradeLow: string; gradeHigh: string }>(
    [...loadSchools(), ...OTHER_STATES.filter(isStateLive).flatMap((code) => loadStateSchools(code))].map((s) => [s.cds, s]),
  );
  const siteClear = findings.filter((f) => f.level === "clear").length;

  const checkers = checkersAgree(files.logicRows);
  const checks = loadLogicChecks();
  const staleChecks = countAllLogicCheckFiles() - checks.length;
  const trap = trapSummary(files.trap);
  const same = consistencySummary(files.consistency);
  const compiler = compilerSummary(files.compilerResults, files.compilerReplay);
  const census = censusSummary(files.censusDoc);
  const fresh = (file: unknown) => freshness(file as { sourceFindingsGeneratedAt?: unknown } | null, indexes) === "current";
  const trapState: State = !trap ? "inProgress" : fresh(files.trap) ? "shown" : "rebuilding";
  const sameState: State = !same ? "inProgress" : fresh(files.consistency) ? "shown" : "rebuilding";
  // Once the build publishes only double-confirmed findings (its demoted findings carry the "two readers" note), the
  // census is part of the rule.
  const doubleConfirmed = headlineDoubleConfirmed(findings, translator("en").t("findingNote.twoReaders"));
  const censusState: State = !census ? "inProgress" : census.of === siteClear || doubleConfirmed ? "shown" : "rebuilding";
  const censusPasses = !!census && (census.confirmed === census.of || doubleConfirmed);
  // One line at the top: how many cards pass, do not all pass, or have no number (the same rule as each card's badge).
  const outcomes: { state: State; passes: boolean }[] = [
    { state: checkers ? "shown" : "inProgress", passes: !!checkers && checkers.agree === checkers.total },
    { state: checks.length > 0 ? "shown" : "rebuilding", passes: staleChecks === 0 },
    { state: trapState, passes: !!trap && trap.failed.length === 0 },
    { state: sameState, passes: !!same && same.disagree === 0 },
    { state: compiler ? "shown" : "inProgress", passes: !!compiler && compiler.draftsAgree === compiler.laws },
    { state: "noNumber", passes: false },
    { state: censusState, passes: censusPasses },
  ];
  const shown = outcomes.filter((o) => o.state === "shown");

  return (
    <article className="flex flex-col gap-10">
      <header className="max-w-4xl">
        <h1 className="display text-[2.2rem] leading-[1.05] sm:text-[3.2rem]">{t("selfChecks.title")}</h1>
        <p className="mt-4 max-w-[62ch] text-[1.15rem]">{t("selfChecks.lead")}</p>
        <p className="mt-4 text-[1.15rem] font-bold" data-testid="self-check-summary">
          {t("selfChecks.summary", {
            pass: n(shown.filter((o) => o.passes).length),
            fail: n(shown.filter((o) => !o.passes).length),
            none: n(outcomes.length - shown.length),
          })}
        </p>
        {doubleConfirmed && (
          <p className="mt-3 max-w-[62ch] text-[1.08rem]" data-testid="self-check-double-confirmed">
            {t("selfChecks.headlineConfirmed", { n: n(siteClear) })}
          </p>
        )}
        <ThreeCounts counts={loadThreeCounts()} className="mt-3 text-[1.08rem]" />
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card
          id="checkers"
          passes={!!checkers && checkers.agree === checkers.total}
          title={t("selfChecks.checkersTitle")}
          what={t("selfChecks.checkersWhat")}
          state={checkers ? "shown" : "inProgress"}
          number={checkers && t("selfChecks.checkersNumber", { agree: n(checkers.agree), total: n(checkers.total) })}
          notPassed={
            checkers && (
              <p>
                {checkers.agree === checkers.total
                  ? t("selfChecks.noneFail")
                  : t("selfChecks.checkersFail", { n: n(checkers.total - checkers.agree) })}
              </p>
            )
          }
          links={[{ href: href("/method#two-ways"), label: t("selfChecks.checkersLink") }]}
        />

        <Card
          id="replay"
          passes={staleChecks === 0}
          title={t("selfChecks.replayTitle")}
          what={t("selfChecks.replayWhat")}
          state={checks.length > 0 ? "shown" : "rebuilding"}
          number={t("selfChecks.replayNumber", {
            files: n(checks.length),
            findings: n(findingsWithPanel(checks, findings, (cds) => schoolsByCds.get(cds))),
          })}
          notPassed={
            <p>{staleChecks > 0 ? t("selfChecks.replayStale", { n: n(staleChecks) }) : t("selfChecks.noneFail")}</p>
          }
          code="npx tsx scripts/logic.ts verify <finding id>"
        />

        <Card
          id="trap"
          passes={!!trap && trap.failed.length === 0}
          title={t("selfChecks.trapTitle")}
          what={t("selfChecks.trapWhat")}
          state={trapState}
          number={trap && t("selfChecks.trapNumber", { passed: n(trap.passed), total: n(trap.total) })}
          notPassed={
            trap &&
            (trap.failed.length === 0 ? (
              <p>{t("selfChecks.noneFail")}</p>
            ) : (
              <>
                <p className="font-semibold">{t("selfChecks.trapFails")}</p>
                <ul className="mt-1 flex list-disc flex-col gap-1 pl-5" data-testid="trap-fails">
                  {trap.failed.map((f) => (
                    <li key={f.id}>
                      <code className="text-[0.92rem]" lang="en">
                        {f.id}
                      </code>
                      {f.why && (
                        <>
                          : <span lang={dataText(f.why).lang}>{dataText(f.why).text}</span>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ))
          }
          links={[{ href: "/data/trap.json", label: t("selfChecks.openFile") }]}
        />

        <Card
          id="same-words"
          passes={!!same && same.disagree === 0}
          title={t("selfChecks.sameTitle")}
          what={t("selfChecks.sameWhat")}
          state={sameState}
          number={same && t("selfChecks.sameNumber", { agree: n(same.agree), checked: n(same.checked) })}
          notPassed={
            same && <p>{same.disagree > 0 ? t("selfChecks.sameFail", { n: n(same.disagree) }) : t("selfChecks.noneFail")}</p>
          }
          links={[{ href: "/data/consistency.json", label: t("selfChecks.openFile") }]}
        />

        <Card
          id="compiler"
          passes={!!compiler && compiler.draftsAgree === compiler.laws}
          title={t("selfChecks.compilerTitle")}
          what={t("selfChecks.compilerWhat")}
          state={compiler ? "shown" : "inProgress"}
          number={compiler && t("selfChecks.compilerNumber", { agree: n(compiler.draftsAgree), laws: n(compiler.laws) })}
          notPassed={
            compiler && (
              <>
                {compiler.draftsAgree < compiler.laws && <p>{t("selfChecks.compilerFail")}</p>}
                {compiler.replayPages !== null && compiler.replayAgree !== null && compiler.replayChanged !== null && (
                  <p className="mt-2" data-testid="replay-line">
                    {tCount("selfChecks.replayLine", compiler.replayChanged, {
                      agree: n(compiler.replayAgree),
                      pages: n(compiler.replayPages),
                    })}
                  </p>
                )}
              </>
            )
          }
          links={[
            { href: "/data/compiler-results.json", label: t("selfChecks.resultsFile") },
            { href: "/data/compiler-replay.json", label: t("selfChecks.replayFile") },
          ]}
        />

        <Card
          id="reproduce"
          title={t("selfChecks.reproduceTitle")}
          what={t("selfChecks.reproduceWhat")}
          state="noNumber"
          code="npm run reproduce"
        />

        <Card
          id="census"
          passes={censusPasses}
          title={t("selfChecks.censusTitle")}
          what={t("selfChecks.censusWhat")}
          state={censusState}
          number={census && t("selfChecks.censusNumber", { confirmed: n(census.confirmed), of: n(census.of) })}
          notPassed={
            census &&
            census.confirmed < census.of && (
              <p>{t(doubleConfirmed ? "selfChecks.censusApplied" : "selfChecks.censusFail", { n: n(census.of - census.confirmed) })}</p>
            )
          }
          links={[{ href: "/data/census.md", label: t("selfChecks.openFile") }]}
        />
      </div>
    </article>
  );
}
