"use client";
// /explore: filters, a live count, the results table and the CSV button. The rows arrive with the page (static JSON in
// the HTML, no waiting), so nothing moves when the page wakes up. The CSV comes from /explore/rows.json, fetched only
// when the button is pressed, and holds exactly the filtered rows.
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { csvCell } from "@/lib/ui/csv";
import {
  NO_FILTERS,
  PAGE_SIZE,
  SCHOOL_LEVELS,
  SUSPENSION_BANDS,
  countSchools,
  filterRows,
  schoolHref,
  type ExploreRow,
  type ExploreState,
  type Filters,
} from "@/lib/ui/explore-core";

type Plural = { one: string; other: string };
export interface ExplorerText {
  filtersLabel: string;
  state: string;
  allStates: string;
  rule: string;
  allRules: string;
  level: string;
  allLevels: string;
  levelClear: string;
  levelPossible: string;
  district: string;
  districtPlaceholder: string;
  schoolLevel: string;
  allSchoolLevels: string;
  schoolLevels: Record<(typeof SCHOOL_LEVELS)[number], string>;
  band: string;
  allBands: string;
  bandHelp: string;
  bands: Record<(typeof SUSPENSION_BANDS)[number], string>;
  reset: string;
  summary: Plural;
  colSchool: string;
  colDistrict: string;
  colLaw: string;
  colLevel: string;
  colPage: string;
  openSchool: string;
  pageNumber: string;
  showMore: string;
  noRows: string;
  download: string;
  downloadBusy: string;
  downloadError: string;
  downloadNote: string;
}

interface ExplorerProps {
  rows: readonly ExploreRow[];
  rules: readonly { id: string; label: string }[];
  stateNames: Record<ExploreState, string>;
  text: ExplorerText;
  lang: "en" | "es";
}

const FIELD =
  "w-full rounded-[4px] bg-paper px-3 py-3 text-base text-ink shadow-[inset_0_0_0_2px_var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2";

function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

function Select({
  id,
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[0.95rem] font-bold">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={FIELD}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface RowsFile {
  columns: string[];
  rows: { id: string; cells: (string | number | boolean | null)[] }[];
}

export function Explorer({ rows, rules, stateNames, text, lang }: ExplorerProps) {
  const uid = useId();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const number = useMemo(() => new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US"), [lang]);
  const plural = useMemo(() => new Intl.PluralRules(lang === "es" ? "es-US" : "en-US"), [lang]);
  const ruleLabel = useMemo(() => new Map(rules.map((r) => [r.id, r.label])), [rules]);
  const states = useMemo(() => [...new Set(rows.map((r) => r.state))], [rows]);

  const filtered = useMemo(() => filterRows(rows, filters), [rows, filters]);
  const schools = useMemo(() => countSchools(filtered), [filtered]);
  const visible = filtered.slice(0, shown);
  const summary = fill(plural.select(filtered.length) === "one" ? text.summary.one : text.summary.other, {
    n: number.format(filtered.length),
    schools: number.format(schools),
  });
  const hasCalifornia = states.includes("CA");
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

  function update(patch: Partial<Filters>) {
    setFilters((f) => ({ ...f, ...patch }));
    setShown(PAGE_SIZE);
  }

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch("/explore/rows.json");
      if (!res.ok) throw new Error(String(res.status));
      const file = (await res.json()) as RowsFile;
      const wanted = new Set(filtered.map((r) => r.id));
      const lines = [file.columns.join(",")];
      for (const r of file.rows) if (wanted.has(r.id)) lines.push(r.cells.map(csvCell).join(","));
      const blob = new Blob([`${lines.join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "by-the-book-explore.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const ruleOptions = [
    { value: "", label: text.allRules },
    ...rules.map((r) => ({ value: r.id, label: r.label })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <form
        aria-label={text.filtersLabel}
        onSubmit={(e) => e.preventDefault()}
        className="grid gap-4 rounded-md bg-chalk-deep p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3"
      >
        <Select
          id={`${uid}-state`}
          label={text.state}
          value={filters.state}
          onChange={(v) => update({ state: v as Filters["state"] })}
          options={[{ value: "", label: text.allStates }, ...states.map((s) => ({ value: s, label: stateNames[s] }))]}
        />
        <Select
          id={`${uid}-rule`}
          label={text.rule}
          value={filters.ruleId}
          onChange={(v) => update({ ruleId: v })}
          options={ruleOptions}
        />
        <Select
          id={`${uid}-level`}
          label={text.level}
          value={filters.level}
          onChange={(v) => update({ level: v as Filters["level"] })}
          options={[
            { value: "", label: text.allLevels },
            { value: "clear", label: text.levelClear },
            { value: "possible", label: text.levelPossible },
          ]}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor={`${uid}-district`} className="text-[0.95rem] font-bold">
            {text.district}
          </label>
          <input
            id={`${uid}-district`}
            type="search"
            value={filters.district}
            onChange={(e) => update({ district: e.target.value })}
            placeholder={text.districtPlaceholder}
            autoComplete="off"
            className={FIELD}
          />
        </div>
        <Select
          id={`${uid}-school-level`}
          label={text.schoolLevel}
          value={filters.schoolLevel}
          onChange={(v) => update({ schoolLevel: v as Filters["schoolLevel"] })}
          options={[
            { value: "", label: text.allSchoolLevels },
            ...SCHOOL_LEVELS.map((l) => ({ value: l, label: text.schoolLevels[l] })),
          ]}
        />
        {hasCalifornia && (
          <div className="flex flex-col gap-1">
            <Select
              id={`${uid}-band`}
              label={text.band}
              value={filters.band}
              onChange={(v) => update({ band: v as Filters["band"] })}
              options={[
                { value: "", label: text.allBands },
                ...SUSPENSION_BANDS.map((b) => ({ value: b, label: text.bands[b] })),
              ]}
            />
            <p className="text-[0.85rem] leading-snug text-ink-soft">{text.bandHelp}</p>
          </div>
        )}
      </form>

      <div className="flex min-h-[3.5rem] flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="display text-[1.4rem] leading-tight tnum" data-testid="explore-count">
          {summary}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {isFiltered && (
            <button type="button" className="btn-quiet" onClick={() => update(NO_FILTERS)}>
              {text.reset}
            </button>
          )}
          <button type="button" className="btn" onClick={download} disabled={busy || filtered.length === 0}>
            {busy ? text.downloadBusy : text.download}
          </button>
        </div>
      </div>
      <p className="-mt-3 min-h-[1.5rem] text-[0.9rem] text-ink-soft" aria-live="polite">
        {failed ? text.downloadError : fill(text.downloadNote, { n: number.format(filtered.length) })}
      </p>

      {filtered.length === 0 ? (
        <p className="rounded-md bg-marker-soft px-4 py-3 font-bold">{text.noRows}</p>
      ) : (
        <div data-testid="explore-table">
          <div
            aria-hidden="true"
            className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1.8fr)_minmax(0,2fr)_5.5rem_4rem] gap-4 px-4 pb-2 text-[0.9rem] font-semibold text-ink-soft md:grid"
          >
            <span>{text.colSchool}</span>
            <span>{text.colDistrict}</span>
            <span>{text.colLaw}</span>
            <span>{text.colLevel}</span>
            <span>{text.colPage}</span>
          </div>
          <ul className="flex flex-col gap-2">
            {visible.map((r) => (
              <li
                key={r.id}
                className="grid gap-x-4 gap-y-1 rounded-md bg-chalk-deep px-4 py-3 md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.8fr)_minmax(0,2fr)_5.5rem_4rem] md:items-baseline"
              >
                <Link
                  href={`${lang === "es" ? "/es" : ""}${schoolHref(r.state, r.schoolId)}`}
                  className="font-bold underline decoration-ink/40 underline-offset-4 hover:decoration-marker"
                  aria-label={fill(text.openSchool, { school: r.school })}
                >
                  {r.school}
                </Link>
                <span className="text-ink-soft">
                  {r.district} · {r.state}
                </span>
                <span>{ruleLabel.get(r.ruleId) ?? r.ruleId}</span>
                <span className="font-semibold">{r.level === "clear" ? text.levelClear : text.levelPossible}</span>
                <span className="tnum text-ink-soft">{fill(text.pageNumber, { n: r.page })}</span>
              </li>
            ))}
          </ul>
          {filtered.length > shown && (
            <p className="mt-4">
              <button type="button" className="btn-quiet" onClick={() => setShown((n) => n + PAGE_SIZE)}>
                {fill(text.showMore, { n: Math.min(PAGE_SIZE, filtered.length - shown) })}
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
