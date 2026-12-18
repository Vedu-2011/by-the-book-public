"use client";
// Step 1 of /ask: find the school. Searches the same school list as the home page, in the browser.
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import type MiniSearch from "minisearch";
import { translator, type Lang } from "@/lib/ui/i18n";
import { loadSearchIndex, searchSchools, SEARCH_INDEX_URL, type SearchSchool } from "@/lib/ui/search";

const MAX_RESULTS = 8;

interface AskSchoolPickerProps {
  lang: Lang;
}

export function AskSchoolPicker({ lang }: AskSchoolPickerProps) {
  const { t, href } = translator(lang);
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<MiniSearch<SearchSchool> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(SEARCH_INDEX_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`search index: HTTP ${res.status}`);
        return res.text();
      })
      .then((json) => {
        if (live) setIndex(loadSearchIndex(json));
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);

  const results = index ? searchSchools(index, query, MAX_RESULTS) : [];
  return (
    <section className="flex flex-col gap-3">
      <label htmlFor={inputId} className="text-[1.25rem] font-bold">
        {t("ask.pickSchool")}
      </label>
      <p className="text-ink-soft">{t("ask.pickHelp")}</p>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("ask.pickPlaceholder")}
        autoComplete="off"
        spellCheck={false}
        className="w-full rounded-[4px] bg-paper px-4 py-3 text-lg text-ink shadow-[inset_0_0_0_2px_var(--ink)] placeholder:text-ink-soft"
      />
      {failed && <p className="text-ink">{t("ask.error")}</p>}
      {results.length > 0 && (
        <ul className="flex flex-col">
          {results.map((s) => (
            <li key={`${s.state ?? "CA"}:${s.cds}`} className="odd:bg-chalk-deep">
              <Link
                className="flex flex-col px-3 py-3 hover:underline"
                href={href(`/ask?state=${(s.state ?? "CA").toLowerCase()}&school=${encodeURIComponent(s.cds)}`)}
              >
                <span className="font-semibold text-ink">{s.name}</span>
                <span className="text-[0.95rem] text-ink-soft">
                  {s.district} · {s.city}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
