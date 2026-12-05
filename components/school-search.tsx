"use client";

import type MiniSearch from "minisearch";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { SEARCH_INDEX_URL, loadSearchIndex, searchSchools, type SearchSchool } from "@/lib/ui/search";
import { schoolPath, type StateCode } from "@/lib/ui/states";
import { useT } from "@/lib/ui/use-lang";

interface SchoolSearchProps {
  text: {
    label: string;
    hint: string;
    placeholder: string;
    none: string; // contains {q}
    countOne: string; // contains {n}
    countOther: string; // contains {n}
    loading: string;
    failed: string;
    linkHint: string;
    linkButton: string;
    /** Each state's name, by code ("CA" → "California"). */
    states: Record<StateCode, string>;
  };
}

/** Text that looks like a link to a handbook file rather than a school name (Vedhanth's phone test, Nov 25). */
export function looksLikeLink(text: string): boolean {
  const s = text.trim().toLowerCase();
  return /^(https?:\/\/|www\.)/.test(s) || /\.(pdf|docx?)(\?.*)?$/.test(s);
}

const MAX_RESULTS = 8;

type IndexState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; index: MiniSearch<SearchSchool> }
  | { status: "failed" };

export function SchoolSearch({ text }: SchoolSearchProps) {
  const router = useRouter();
  const { href } = useT();
  const inputId = useId();
  const hintId = useId();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<IndexState>({ status: "idle" });
  const started = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // The school list is the heaviest file on the home page (audit P1), so it loads only once the visitor focuses or
  // types in the box. One request, then every keystroke searches locally.
  const loadIndex = useCallback(() => {
    if (started.current) return;
    started.current = true;
    setState({ status: "loading" });
    fetch(SEARCH_INDEX_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`search index: HTTP ${res.status}`);
        return res.text();
      })
      .then((json) => {
        if (mounted.current) setState({ status: "ready", index: loadSearchIndex(json) });
      })
      .catch((error: unknown) => {
        console.error(error);
        // Let the next focus or keystroke try again (a phone that was briefly offline shouldn't stay stuck).
        started.current = false;
        if (mounted.current) setState({ status: "failed" });
      });
  }, []);

  const trimmed = query.trim();
  const results = useMemo(
    () => (state.status === "ready" ? searchSchools(state.index, trimmed, MAX_RESULTS) : []),
    [state, trimmed],
  );

  const isLink = looksLikeLink(trimmed);
  const checkHref = href(`/check?url=${encodeURIComponent(/^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed)}`);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (isLink) router.push(checkHref);
    else if (results[0]) router.push(href(schoolPath(results[0].state ?? "CA", results[0].cds)));
  }

  const count = (results.length === 1 ? text.countOne : text.countOther).replace("{n}", String(results.length));
  const none = text.none.replace("{q}", trimmed);

  let message = "";
  if (isLink) message = text.linkHint;
  else if (trimmed && (state.status === "idle" || state.status === "loading")) message = text.loading;
  else if (trimmed && state.status === "failed") message = text.failed;
  else if (trimmed) message = results.length ? count : none;

  return (
    <form role="search" onSubmit={onSubmit} className="relative w-full">
      {/* The visible label matches the box's name (voice control). Small on a phone so the example still fits. */}
      <label htmlFor={inputId} className="block text-[0.95rem] leading-none font-semibold max-sm:mb-1.5 sm:leading-tight sm:font-book sm:text-[1.9rem] sm:font-bold sm:tracking-[-0.01em]">
        {text.label}
      </label>
      {/* On a phone the hint is read aloud only: the box's own placeholder says the same thing on screen. */}
      <p id={hintId} className="mt-1 text-ink-soft max-sm:sr-only">
        {text.hint}
      </p>
      <input
        id={inputId}
        type="search"
        value={query}
        onFocus={loadIndex}
        onChange={(e) => {
          loadIndex();
          setQuery(e.target.value);
        }}
        placeholder={text.placeholder}
        aria-describedby={hintId}
        autoComplete="off"
        spellCheck={false}
        data-ready={state.status === "ready" ? "true" : "false"}
        className="w-full rounded-[4px] bg-paper px-4 py-3 text-lg sm:mt-3 sm:py-3.5 text-ink shadow-[inset_0_0_0_2px_var(--ink)] placeholder:text-ink-soft focus-visible:outline-offset-2"
      />
      <p className="sr-only" aria-live="polite">
        {message}
      </p>
      {/* On wide screens the answers open over the page like a dropdown, so the headline beside the box never jumps.
          On a phone they push the page down as usual. Empty (nothing typed): no box at all. */}
      <div className="empty:hidden lg:absolute lg:inset-x-0 lg:top-full lg:z-30 lg:mt-1.5 lg:-mx-2 lg:max-h-[min(36rem,70vh)] lg:overflow-y-auto lg:rounded-2xl lg:bg-background lg:px-2 lg:pb-3 lg:">
        {isLink && (
          <div className="mt-3 flex flex-col items-start gap-3 rounded-md bg-chalk-deep px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p>{text.linkHint}</p>
            <Link
              href={checkHref}
              className="shrink-0 btn"
            >
              {text.linkButton}
            </Link>
          </div>
        )}
        {!isLink && trimmed && results.length === 0 && (
          <p className="mt-3 rounded-md bg-chalk-deep px-5 py-4">{message}</p>
        )}
        {!isLink && results.length > 0 && (
          <ul className="mt-3 flex flex-col gap-2" data-testid="search-results">
            {results.map((school) => (
              <li key={school.cds}>
                <Link
                  href={href(schoolPath(school.state ?? "CA", school.cds))}
                  className="block rounded-md bg-paper px-5 py-3 no-underline transition-colors hover:bg-marker-soft focus-visible:bg-marker-soft"
                >
                  <span className="block font-bold">{school.name}</span>
                  {/* The district first: two schools can share a name (Capri in Campbell and in Encinitas). */}
                  <span className="block text-ink-soft" data-testid="search-district">
                    <span className="font-semibold text-ink">{school.district}</span> · {school.city},{" "}
                    {text.states[school.state ?? "CA"]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}
