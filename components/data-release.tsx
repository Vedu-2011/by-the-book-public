// /data release blocks: the citable version line, the change log, and the States table with the 50-state law list.
import Link from "next/link";
import { DataTable } from "@/components/data-table";
import { REPORT_URL } from "@/components/research-dataset";
import { formatDate, formatNumber, getLang, href, t } from "@/lib/ui/i18n";
import type { Manifest } from "@/lib/ui/research";
import type { StateStatus, StateStatusRow } from "@/lib/ui/state-status";
import { CHANGELOG_FILE, type ChangeLogEntry } from "@/research/dataset/changelog";
import { STATE_LAW_FILE } from "@/research/dataset/state-laws";

const CHANGELOG_URL = `/data/files/${CHANGELOG_FILE}`;
const STATE_LAW_CODEBOOK = "/data/codebook#table-recess-withholding-states-csv";

const statusKey = (s: StateStatus) => `data.status${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** "Dataset version 1.2.0 · released Dec 24, 2026 · How to cite", under the /data title. */
export function DataVersionLine({ manifest }: { manifest: Manifest }) {
  return (
    <p className="mt-3 font-semibold" data-testid="data-version">
      {t("data.versionLine", { version: manifest.version, date: formatDate(manifest.released ?? "") })}
      {" · "}
      <a href="#cite" className="text-ink underline">
        {t("data.citeJump")}
      </a>
    </p>
  );
}

interface ChangelogProps {
  entries: readonly ChangeLogEntry[];
  /** Lines for files already on /data but not yet in a versioned release (shown first, without a version number). */
  unreleased?: readonly string[];
}

export function DataChangelog({ entries, unreleased = [] }: ChangelogProps) {
  const lang = getLang();
  return (
    <section aria-labelledby="changelog" className="flex max-w-3xl flex-col gap-4" data-testid="data-changelog">
      <h2 id="changelog" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t("data.changelogTitle")}
      </h2>
      <ol className="flex flex-col gap-5">
        {unreleased.length > 0 && (
          <li data-testid="data-changelog-unreleased">
            <h3 className="text-[1.15rem] font-bold">{t("data.unreleasedTitle")}</h3>
            <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
              {unreleased.map((line) => (
                <li key={line} className="max-w-[68ch]">
                  {line}
                </li>
              ))}
            </ul>
          </li>
        )}
        {entries.map((e) => (
          <li key={e.version}>
            <h3 className="text-[1.15rem] font-bold">
              {e.version} <span className="font-semibold text-ink-soft">· {formatDate(e.date)}</span>
            </h3>
            <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
              {(lang === "es" ? e.es : e.en).map((line) => (
                <li key={line} className="max-w-[68ch]">
                  {line}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p>
        <a href={CHANGELOG_URL} download className="font-semibold text-ink underline">
          {t("data.changelogFile")}
        </a>
      </p>
    </section>
  );
}

/** "An AI sorted this, it can be wrong", shown before the States table and before the law list download. */
function AiSortedNote({ text, testId }: { text: string; testId: string }) {
  return (
    <p className="max-w-[68ch] rounded-md bg-pen-wash px-4 py-3 font-semibold" data-testid={testId}>
      {text}{" "}
      <a href={REPORT_URL} className="text-ink underline" rel="noopener noreferrer" target="_blank">
        {t("data.aiNoteLink")}
      </a>
    </p>
  );
}

interface StatesProps {
  rows: readonly StateStatusRow[];
  lawRows: number;
}

export function StateStatusTable({ rows, lawRows }: StatesProps) {
  const lang = getLang();
  const table = rows.map((r) => [
    <span key="s" className="font-semibold">
      {r.name} <span className="font-mono text-ink-soft">{r.state}</span>
    </span>,
    <code key="l" className="font-mono" lang="en">
      {r.lawType || "—"}
    </code>,
    <span key="st" className={r.status === "live" ? "font-bold" : undefined}>
      {t(statusKey(r.status))}
    </span>,
    lang === "es" && r.noteEs ? r.noteEs : <span lang={lang === "es" ? "en" : undefined}>{r.note}</span>,
  ]);
  return (
    <section aria-labelledby="states" className="flex max-w-5xl flex-col gap-4" data-testid="state-status">
      <h2 id="states" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t("data.statesTitle")}
      </h2>
      <p className="max-w-[68ch]">{t("data.statesIntro")}</p>
      <AiSortedNote text={t("data.aiNoteStates")} testId="ai-note-states" />
      <DataTable
        label={t("site.tableOf", { title: t("data.statesTitle") })}
        head={[t("data.colState"), t("data.colLawType"), t("data.colStatus"), t("data.colNote")]}
        rows={table}
        minWidth="min-w-[46rem]"
      />
      <p className="max-w-[68ch] text-[0.95rem] text-ink-soft">{t("data.statesOthers")}</p>

      <h3 className="mt-4 text-[1.25rem] font-bold">{t("data.stateLawTitle")}</h3>
      <p className="max-w-[68ch]">{t("data.stateLawBody", { rows: formatNumber(lawRows) })}</p>
      <AiSortedNote text={t("data.aiNoteList")} testId="ai-note-list" />
      <p className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <a href={`/data/files/${STATE_LAW_FILE}`} download className="btn-quiet">
          {t("data.stateLawCsv")}
        </a>
        <Link href={href(STATE_LAW_CODEBOOK)} className="font-semibold text-ink underline">
          {t("data.stateLawCodebook")}
        </Link>
      </p>
    </section>
  );
}
