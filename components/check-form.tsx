"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { CheckProgress } from "@/components/check-progress";
import { CheckResult } from "@/components/check-result";
import type { Finding, RuleCard } from "@/lib/schema";
import type { LogicEvent, LogicSummaryEvent } from "@/engine/check/logic";
import { isWordFileName, type CheckError, type CheckStreamEvent } from "@/lib/ui/check";
import {
  nextProgress,
  viewAfterProgress,
  type CheckedLaw,
  type CheckExample,
  type ProgressSoFar,
} from "@/lib/ui/check-view";
import { useT } from "@/lib/ui/use-lang";
import { useTypedEarly } from "@/lib/ui/use-typed-early";

const MAX_UPLOAD_MB = 4;

type View =
  | { kind: "idle" }
  | { kind: "running"; progress: ProgressSoFar; example: CheckExample | null }
  | {
      kind: "result";
      findings: Finding[];
      pagesRead: number;
      rules: Record<string, RuleCard>;
      scanned?: boolean;
      pageLimit?: number | null;
      notHandbook?: boolean;
      /** When the result came back = when the file was read. */
      checkedAt: string;
      link: string | null;
      /** Set when this was one of the published examples (answered from the statewide read, not read just now). */
      example: CheckExample | null;
      /** The logic check's events, drawn under their findings as they arrive (docs/LOGIC.md "Live check events"). */
      logic: LogicEvent[];
      logicSummary: LogicSummaryEvent | null;
      /** The stream has ended (no more logic events will come). */
      done: boolean;
    }
  | { kind: "error"; error: CheckError };

async function* readEvents(res: Response): AsyncGenerator<CheckStreamEvent> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) yield JSON.parse(line) as CheckStreamEvent;
    if (done) break;
  }
  if (buffer.trim()) yield JSON.parse(buffer) as CheckStreamEvent;
}

export interface CheckFormProps {
  /** Real handbooks from the published data, one per kind of answer. */
  examples: CheckExample[];
  /** The laws the check looks for (listed when nothing is found). */
  laws: CheckedLaw[];
}

/** The home-page search sends pasted handbook links here as /check?url=…, and /judges sends ?example=clear. */
function ReadSearch({ onArrive }: { onArrive: (link: string, example: string | null) => void }) {
  const search = useSearchParams();
  useEffect(() => {
    // Started from a timer (not inside the effect body); cleared if the effect is torn down before it fires.
    const timer = setTimeout(() => onArrive(search.get("url") ?? "", search.get("example")), 0);
    return () => clearTimeout(timer);
    // Runs on arrival and when the address changes; onArrive is a plain function of the form's render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  return null;
}

export function CheckForm({ examples, laws }: CheckFormProps) {
  const { t } = useT();
  const urlId = useId();
  const fileId = useId();
  const fileHelpId = useId();
  const resultRef = useRef<HTMLDivElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  useTypedEarly(urlRef, setUrl);
  const [view, setView] = useState<View>({ kind: "idle" });
  /** The check whose stream this form is listening to (null when none). */
  const activeRun = useRef<AbortController | null>(null);
  const running = view.kind === "running";

  /** Drops the chosen PDF so the link box works again. */
  function clearFile() {
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function run(link: string, upload: File | null, example: CheckExample | null = null) {
    // A new check stops listening to the one before it, so that stream's late events can't change this view.
    activeRun.current?.abort();
    const controller = new AbortController();
    activeRun.current = controller;
    const show = (next: View | ((v: View) => View)) => {
      if (activeRun.current === controller) setView(next);
    };
    if (!upload && !link.trim()) return setView({ kind: "error", error: "bad_url" });
    // A file we can't take is let go right away, so the visitor can paste a link instead.
    if (upload && isWordFileName(upload.name)) {
      clearFile();
      return setView({ kind: "error", error: "word_file" });
    }
    if (upload && upload.size > MAX_UPLOAD_MB * 1024 * 1024) {
      clearFile();
      return setView({ kind: "error", error: "too_big" });
    }
    let progress = nextProgress(null, { stage: "fetching" });
    show({ kind: "running", progress, example });
    // On a phone the steps would be below the fold: bring them up (instantly, so reduced motion is respected).
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ block: "start" }));
    try {
      let body: BodyInit;
      const headers: HeadersInit = {};
      if (upload) {
        const form = new FormData();
        form.append("file", upload);
        form.append("logic", "true");
        body = form;
      } else {
        body = JSON.stringify({ url: link.trim(), logic: true });
        headers["Content-Type"] = "application/json";
      }
      const res = await fetch("/api/check", { method: "POST", body, headers, signal: controller.signal });
      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => null)) as { error?: CheckError } | null;
        return show({ kind: "error", error: err?.error ?? (res.status === 413 ? "too_big" : "failed") });
      }
      for await (const e of readEvents(res)) {
        if (e.type === "progress") {
          progress = nextProgress(progress, e);
          const running: View = { kind: "running", progress, example };
          show((v) => viewAfterProgress(v, running));
        } else if (e.type === "result") {
          show({
            kind: "result",
            findings: e.findings,
            pagesRead: e.pagesRead,
            rules: e.rules,
            scanned: e.scanned,
            pageLimit: e.pageLimit,
            notHandbook: e.notHandbook,
            // A saved example is an answer from the statewide read: its date is the day that file was read, not today.
            checkedAt: example?.doc?.fetchedAt ?? new Date().toISOString(),
            link: upload ? null : link.trim(),
            example,
            logic: [],
            logicSummary: null,
            done: false,
          });
        } else if (e.type === "logic") {
          show((v) => (v.kind === "result" ? { ...v, logic: [...v.logic, e] } : v));
        } else if (e.type === "logic-summary") {
          show((v) => (v.kind === "result" ? { ...v, logicSummary: e } : v));
        } else if (e.type === "error") {
          // An error after the answer keeps the answer on screen.
          const error = e.error;
          show((v) => (v.kind === "result" ? { ...v, done: true } : { kind: "error", error }));
        }
      }
      // A stream that ends with no answer and no error must not leave the steps spinning.
      show((v) => (v.kind === "result" ? { ...v, done: true } : v.kind === "running" ? { kind: "error", error: "failed" } : v));
    } catch {
      // A broken stream after the answer keeps the answer; before it, it is an error.
      show((v) => (v.kind === "result" ? { ...v, done: true } : { kind: "error", error: "failed" }));
    } finally {
      if (activeRun.current === controller) requestAnimationFrame(() => resultRef.current?.focus());
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void run(url, file);
  }

  function tryExample(example: CheckExample) {
    clearFile();
    setUrl(example.url);
    void run(example.url, null, example);
  }

  // Next keeps this form alive when the visitor leaves and comes back, so remember which address was handled last:
  // the same one again changes nothing, a new one is followed.
  const handled = useRef<string | null>(null);
  function arrive(link: string, kind: string | null) {
    const address = JSON.stringify([link, kind]);
    if (handled.current === address) return;
    const first = handled.current === null;
    handled.current = address;
    // Only a published example runs by itself (answered from the saved results, no AI call); never a pasted link.
    const example = kind ? examples.find((e) => e.kind === kind) : undefined;
    if (example) return tryExample(example);
    if (!/^(https?:\/\/|www\.)/i.test(link)) return;
    const arrivedLink = link.slice(0, 2000);
    // On the first load, what the visitor already typed wins over the link in the address.
    if (first) return setUrl((typed) => typed || arrivedLink);
    activeRun.current?.abort();
    activeRun.current = null;
    setView({ kind: "idle" });
    clearFile();
    setUrl(arrivedLink);
  }

  function again() {
    activeRun.current?.abort();
    activeRun.current = null;
    setView({ kind: "idle" });
    setUrl("");
    clearFile();
    requestAnimationFrame(() => urlRef.current?.focus());
  }

  return (
    <div className="flex flex-col gap-10">
      {/* Only this reader waits for the address; the form itself is never swapped, so typed text stays put. */}
      <Suspense fallback={null}>
        <ReadSearch onArrive={arrive} />
      </Suspense>
      <div className="flex max-w-3xl flex-col gap-6">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <label htmlFor={urlId} className="block text-[1.15rem] font-bold">
            {t("check.urlLabel")}
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              ref={urlRef}
              id={urlId}
              // A tap on "Check it" before the page is awake reloads as /check?url=…, which fills the box again.
              name="url"
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://"
              disabled={running || file !== null}
              autoComplete="off"
              className="min-w-0 flex-1 rounded-[4px] bg-paper px-5 py-4 text-lg text-ink shadow-[inset_0_0_0_2px_var(--ink)] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={running}
              className="btn shrink-0 px-8 py-4 text-lg"
            >
              {running ? t("check.running") : t("check.submit")}
            </button>
          </div>
          <details className="text-[0.98rem]" open={file !== null || undefined}>
            <summary className="cursor-pointer font-semibold text-ink underline decoration-ink-soft/60 underline-offset-4">
              {t("check.uploadToggle")}
            </summary>
            <div className="mt-3">
              <label htmlFor={fileId} className="block font-bold">
                {t("check.fileLabel")}
              </label>
              <p id={fileHelpId} className="text-[0.95rem] text-ink-soft">
                {t("check.fileHelp", { mb: MAX_UPLOAD_MB })}
              </p>
              <input
                ref={fileRef}
                id={fileId}
                type="file"
                accept="application/pdf,.pdf"
                aria-describedby={fileHelpId}
                disabled={running}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="mt-2 block w-full text-[0.95rem] file:mr-3 file:rounded-[4px] file:border-0 file:bg-paper file:px-4 file:py-2.5 file:font-semibold file:text-ink file:"
              />
              {file && !running && (
                <button
                  type="button"
                  onClick={clearFile}
                  className="mt-2 font-semibold text-ink underline underline-offset-4"
                >
                  {t("check.removeFile")}
                </button>
              )}
            </div>
          </details>
          <p className="text-[0.95rem] text-ink-soft">{t("check.privacy")}</p>
        </form>

        {/* The examples are for starting; once a check runs, the answer takes their place. */}
        {examples.length > 0 && (view.kind === "idle" || view.kind === "error") && (
          <div>
            <p className="font-semibold">{t("check.examplesTitle")}</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-3">
              {examples.map((example) => (
                <li key={example.kind}>
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => tryExample(example)}
                    className="flex h-full w-full flex-col items-start gap-1 rounded-xl bg-paper px-4 py-3.5 text-left hover:bg-pen-wash disabled:opacity-60"
                  >
                    <span className="font-bold">{example.schoolName}</span>
                    <span className="text-[0.92rem] text-ink-soft">{example.district}</span>
                    <span
                      className={`mt-1 tag ${
                        example.kind === "clear"
                          ? "bg-ink text-pen-tint"
                          : example.kind === "maybe"
                            ? "bg-pen-wash text-ink"
                            : "bg-desk text-ink"
                      }`}
                    >
                      {t(`check.example.${example.kind}`)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div ref={resultRef} tabIndex={-1} className="scroll-mt-4 outline-none">
        {/* A published example is answered from saved results in about a second: no step-by-step card for it. */}
        {view.kind === "running" &&
          (view.example ? (
            <p role="status" className="text-[1.1rem] font-semibold">
              {t("check.openingSaved")}
            </p>
          ) : (
            <CheckProgress progress={view.progress} />
          ))}

        {view.kind === "error" && (
          <div
            role="alert"
            data-testid="check-error"
            className="flex max-w-2xl flex-col gap-2 rounded-md bg-desk p-5 sm:p-7 "
          >
            <h2 className="display text-[1.5rem] leading-tight">{t(`check.errorTitles.${view.error}`)}</h2>
            <p>{t(`check.errors.${view.error}`)}</p>
          </div>
        )}

        {view.kind === "result" && (
          <CheckResult
            findings={view.findings}
            rules={view.rules}
            pagesRead={view.pagesRead}
            scanned={view.scanned ?? false}
            pageLimit={view.pageLimit ?? null}
            notHandbook={view.notHandbook ?? false}
            checkedAt={view.checkedAt}
            laws={laws}
            link={view.link}
            savedDoc={view.example?.doc ?? null}
            logic={view.logic}
            logicSummary={view.logicSummary}
            logicDone={view.done}
            onAgain={again}
          />
        )}
      </div>
    </div>
  );
}
