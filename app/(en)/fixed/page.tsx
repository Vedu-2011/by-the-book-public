// /fixed: did the flagged handbook sentences go away in later saved copies? Every number is recomputed from the rows in
// public-data/live/history-fix/{ca,il}.json (lib/ui/history-fix.ts); tests/ui/history-fix-ui.test.ts checks it against
// summary.json. Wording: "not in a later saved copy", never "fixed" as a claim and never why or who.
import type { Metadata } from "next";
import Link from "next/link";
import {
  FIX_STATES,
  OUTCOMES,
  REASONS,
  addCounts,
  countsFromRows,
  loadFixState,
  loadFixSummary,
  removedEntries,
  singleCopyStillThere,
  type FixStateCode,
  type RemovedEntry,
} from "@/lib/ui/history-fix";
import { loadRule, loadSchool } from "@/lib/ui/data";
import { loadStateSchool } from "@/lib/ui/state-data";
import { schoolPath } from "@/lib/ui/states";
import type { HistoryFixCounts, HistoryFixState } from "@/lib/schema/history-fix";
import { cardText, formatDate, formatNumber as n, getLang, href, t, tCount } from "@/lib/ui/i18n";

export function generateMetadata(): Metadata {
  return { title: t("fixed.title"), description: t("fixed.metaDescription") };
}

const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);

function CountsTable({ rows }: { rows: { label: string; counts: HistoryFixCounts; total?: boolean }[] }) {
  return (
    // Focusable so keyboard users can scroll the wide table sideways on a phone (axe: scrollable-region-focusable).
    <div className="relative max-w-full min-w-0 overflow-x-auto rounded-md bg-desk focus-visible:outline-2" tabIndex={0} role="region" aria-label={t("fixed.title")}>
      <table className="w-full min-w-[34rem] text-left tnum" data-testid="fixed-table">
        <thead>
          <tr className="text-[0.95rem] text-ink-soft">
            <th scope="col" className="px-4 py-3 font-semibold">
              {t("fixed.colState")}
            </th>
            {OUTCOMES.map((o) => (
              <th key={o} scope="col" className="px-4 py-3 font-semibold">
                {t(`fixed.outcome.${o}`)}
              </th>
            ))}
            <th scope="col" className="px-4 py-3 font-semibold">
              {t("fixed.colTotal")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, counts, total }) => (
            <tr key={label} className={total ? "bg-page font-semibold" : ""} data-testid={`fixed-row-${label}`}>
              <th scope="row" className="px-4 py-3 font-semibold">
                {label}
              </th>
              {OUTCOMES.map((o) => (
                <td key={o} className="px-4 py-3">
                  {n(counts.findings[o])}
                </td>
              ))}
              <td className="px-4 py-3">{n(sum(counts.findings))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function schoolLink(entry: RemovedEntry): { name: string; path: string } {
  if (entry.state === "CA") {
    const school = loadSchool(entry.schoolId);
    return { name: school?.name ?? entry.schoolId, path: `/school/${entry.schoolId}` };
  }
  const school = loadStateSchool(entry.state, entry.schoolId);
  return { name: school?.name ?? entry.schoolId, path: schoolPath(entry.state, entry.schoolId) };
}

function RemovedList({ entries }: { entries: RemovedEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="mt-3 max-w-[62ch]" data-testid="fixed-removed-none">
        {t("fixed.removedNone")}
      </p>
    );
  }
  return (
    <ul className="mt-5 flex flex-col gap-6" data-testid="fixed-removed">
      {entries.map((e) => {
        const school = schoolLink(e);
        const rule = loadRule(e.ruleId);
        return (
          <li key={e.findingId} className="rounded-md bg-desk p-5">
            <Link href={href(school.path)} className="font-semibold text-ink underline">
              {school.name}
            </Link>
            <span className="text-ink-soft">
              {" · "}
              {t(`states.${e.state}`)}
              {rule && <> · {cardText({ en: rule.title, es: rule.titleEs }, getLang()).text}</>}
            </span>
            <blockquote className="mt-2 max-w-[62ch] rounded-xl bg-page px-4 py-3 font-law" lang="en">
              “{e.quote}”
            </blockquote>
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
              <a href={e.older.url} rel="noopener noreferrer" className="text-ink underline tnum">
                {t("fixed.removedThen", { date: formatDate(e.older.date) })}
              </a>
              <a href={e.newer.url} rel="noopener noreferrer" className="text-ink underline tnum">
                {t("fixed.removedNow", { date: formatDate(e.newer.date) })}
              </a>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export default function FixedPage() {
  const files = FIX_STATES.map((code) => loadFixState(code)).filter((f): f is HistoryFixState => f !== null);
  const summary = loadFixSummary();
  if (files.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("fixed.title")}</h1>
        <p className="max-w-[62ch]">{t("fixed.noData")}</p>
      </div>
    );
  }
  const perState = files.map((f) => ({ code: f.state as FixStateCode, counts: countsFromRows(f) }));
  const total = perState.map((s) => s.counts).reduce(addCounts);
  const removed = files.flatMap(removedEntries);
  const single = files.map(singleCopyStillThere).reduce((a, b) => ({ rows: a.rows + b.rows, of: a.of + b.of }));
  const checkedOn = files.map((f) => f.generatedAt).sort().at(-1)!;
  const notCovered = summary?.statesNotCovered ?? [];

  return (
    <div className="flex flex-col gap-14">
      <header className="flex flex-col gap-5">
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("fixed.title")}</h1>
        <p className="max-w-[34ch] text-[1.6rem] leading-snug font-semibold sm:text-[2rem]" data-testid="fixed-headline">
          {total.findings.removed === 0
            ? t("fixed.headlineNone")
            : tCount("fixed.headline", total.findings.removed)}
        </p>
        <p className="max-w-[62ch] text-[1.1rem]">{t("fixed.lead")}</p>
        <p className="text-[0.95rem] text-ink-soft">{t("fixed.checkedOn", { date: formatDate(checkedOn.slice(0, 10)) })}</p>
      </header>

      <section aria-labelledby="fixed-table-title" className="flex flex-col gap-4">
        <h2 id="fixed-table-title" className="display text-[1.75rem] leading-tight">
          {t("fixed.tableTitle")}
        </h2>
        <CountsTable
          rows={[
            ...perState.map((s) => ({ label: t(`states.${s.code}`), counts: s.counts })),
            { label: t("fixed.total"), counts: total, total: true },
          ]}
        />
        <p className="max-w-[62ch] text-[0.95rem] text-ink-soft">
          {t("fixed.tableNote", { findings: n(sum(total.findings)), rows: n(sum(total.rows)) })}
        </p>
        <div>
          <h3 className="font-semibold">{t("fixed.reasonsTitle")}</h3>
          <ul className="mt-1.5 flex flex-col gap-1 tnum" data-testid="fixed-reasons">
            {REASONS.filter((r) => total.cantTellFindingsBy[r] > 0).map((r) => (
              <li key={r}>
                {t("fixed.reasonLine", { n: n(total.cantTellFindingsBy[r]), reason: t(`fixed.reason.${r}`) })}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="fixed-removed-title">
        <h2 id="fixed-removed-title" className="display text-[1.75rem] leading-tight">
          {t("fixed.removedTitle")}
        </h2>
        <RemovedList entries={removed} />
      </section>

      <section aria-labelledby="fixed-limits" className="rounded-md bg-desk p-6 sm:p-8">
        <h2 id="fixed-limits" className="display text-[1.75rem] leading-tight">
          {t("fixed.limitsTitle")}
        </h2>
        <ul className="mt-3 flex max-w-[62ch] list-disc flex-col gap-2 pl-5">
          {single.of > 0 && <li>{t("fixed.limitSingle", { n: n(single.rows), m: n(single.of) })}</li>}
          <li>{t("fixed.limitNoCopy")}</li>
          <li>{t("fixed.limitWhy")}</li>
          <li>{t("fixed.limitNewer")}</li>
          {notCovered.length > 0 && (
            <li>{t("fixed.limitStates", { states: new Intl.ListFormat(getLang(), { type: "conjunction" }).format(notCovered.map((c) => t(`states.${c}`))) })}</li>
          )}
        </ul>
      </section>
    </div>
  );
}
