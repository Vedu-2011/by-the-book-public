"use client";
// Step 2 of /ask: the question box and the answer. Every quote shown was found on its page by code (lib/ask/validate);
// the line under it comes from the site's own checks (lib/ask/verdict), never from the AI.
import { useId, useState, type FormEvent } from "react";
import type { AskResponse, AskResponseAnswer } from "@/lib/ask/response";
import { translator, type Lang, type Translator } from "@/lib/ui/i18n";

interface AskFormProps {
  lang: Lang;
  state: string;
  school: string;
  hasText: boolean;
}

type View = { kind: "idle" } | { kind: "running" } | { kind: "done"; res: AskResponse };

const MESSAGE: Partial<Record<AskResponse["status"], string>> = {
  "not-found": "ask.notFound",
  "no-text": "ask.noText",
  "bad-question": "ask.badQuestion",
  "slow-down": "ask.slowDown",
  resting: "ask.resting",
  error: "ask.error",
};

function verdictLine(tr: Translator, a: AskResponseAnswer): { text: string; strong: boolean } {
  const cite = a.law?.cite ?? "";
  switch (a.verdict.kind) {
    case "finding":
      return a.verdict.level === "clear"
        ? { text: tr.t("ask.verdictClear", { cite }), strong: true }
        : { text: tr.t("ask.verdictPossible", { cite }), strong: true };
    case "checked":
      return { text: tr.t("ask.verdictChecked", { cite }), strong: false };
    default:
      return { text: tr.t("ask.verdictNotChecked"), strong: false };
  }
}

function Answer({ tr, a }: { tr: Translator; a: AskResponseAnswer }) {
  const { t } = tr;
  const line = verdictLine(tr, a);
  const fileUrl = a.doc ? `${a.doc.url}#page=${a.page}` : null;
  return (
    <li className="flex flex-col gap-4">
      <div className="sheet px-5 pt-3 pb-5">
        <p className="text-right text-[0.8rem] font-semibold text-ink tnum">{t("ask.page", { page: a.page })}</p>
        <blockquote className="mt-2 font-book text-[1.15rem] leading-[1.7] text-ink">
          <span className="marker">{a.quote}</span>
        </blockquote>
      </div>
      {a.doc && (
        <p className="text-[0.95rem] text-ink-soft">
          {a.doc.schoolYear ? t("ask.fromYear", { title: a.doc.title, year: a.doc.schoolYear }) : t("ask.from", { title: a.doc.title })}
          {" · "}
          {t("ask.page", { page: a.page })}
        </p>
      )}
      <p className={line.strong ? "slip px-5 py-4 text-[1rem] leading-snug font-bold text-ink" : "text-[1rem] text-ink"}>{line.text}</p>
      {a.law && (
        <div className="flex flex-col gap-2">
          <p className="text-[0.95rem] font-semibold text-ink">{t("ask.lawSays", { cite: a.law.cite })}</p>
          <p className="max-w-[68ch] font-book text-ink">{a.law.excerpt ?? a.law.plain}</p>
          <p className="text-[0.9rem] text-ink-soft">{t("ask.lawSaved", { date: tr.formatDate(a.law.fetchedAt) })}</p>
          <a className="btn-quiet self-start" href={a.law.url} target="_blank" rel="noreferrer">
            {t("ask.readLaw", { cite: a.law.cite })} <span aria-hidden>→</span>
          </a>
        </div>
      )}
      {fileUrl && (
        <a className="btn-quiet self-start" href={fileUrl} target="_blank" rel="noreferrer">
          {t("ask.open")} <span aria-hidden>→</span>
        </a>
      )}
    </li>
  );
}

export function AskForm({ lang, state, school, hasText }: AskFormProps) {
  const tr = translator(lang);
  const { t } = tr;
  const inputId = useId();
  const [question, setQuestion] = useState("");
  const [view, setView] = useState<View>({ kind: "idle" });

  async function ask(q: string) {
    if (view.kind === "running") return;
    setView({ kind: "running" });
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state, school, question: q, lang }),
      });
      const body = (await res.json()) as AskResponse;
      setView({ kind: "done", res: body });
    } catch {
      setView({ kind: "done", res: { status: "error", answers: [], dropped: 0, cached: false } });
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(question);
  }

  if (!hasText) return <p className="text-[1.05rem] text-ink">{t("ask.noText")}</p>;
  const examples = [t("ask.ex1"), t("ask.ex2"), t("ask.ex3")];
  const running = view.kind === "running";
  const res = view.kind === "done" ? view.res : null;
  const message = res && res.status !== "answered" ? MESSAGE[res.status] : undefined;

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <label htmlFor={inputId} className="text-[1.25rem] font-bold">
          {t("ask.label")}
        </label>
        <textarea
          id={inputId}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t("ask.placeholder")}
          rows={3}
          maxLength={300}
          disabled={running}
          className="w-full resize-y rounded-[4px] bg-paper px-4 py-3 text-lg text-ink shadow-[inset_0_0_0_2px_var(--ink)] placeholder:text-ink-soft disabled:opacity-60"
        />
        <div>
          <button type="submit" disabled={running} className="btn px-8 py-3 text-lg">
            {running ? t("ask.running") : t("ask.submit")}
          </button>
        </div>
        <div className="flex flex-col gap-2 pt-2">
          <p className="text-[0.95rem] text-ink-soft">{t("ask.try")}</p>
          <ul className="flex flex-col gap-1">
            {examples.map((ex) => (
              <li key={ex}>
                <button
                  type="button"
                  disabled={running}
                  className="text-left text-ink underline underline-offset-4 disabled:opacity-60"
                  onClick={() => {
                    setQuestion(ex);
                    void ask(ex);
                  }}
                >
                  {ex}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </form>

      <section aria-live="polite" className="flex flex-col gap-6">
        {message && (
          <div className="flex flex-col gap-1">
            <p className="text-[1.1rem] font-semibold text-ink">{t(message)}</p>
            {res?.status === "not-found" && <p className="text-ink-soft">{t("ask.notFoundHelp")}</p>}
          </div>
        )}
        {res && res.answers.length > 0 && (
          <>
            <h2 className="text-[1.25rem] font-bold">{t("ask.resultTitle")}</h2>
            <ol className="flex flex-col gap-12">
              {res.answers.map((a, i) => (
                <Answer key={`${a.page}-${i}`} tr={tr} a={a} />
              ))}
            </ol>
          </>
        )}
        {res && res.dropped > 0 && <p className="text-[0.95rem] text-ink-soft">{tr.tCount("ask.dropped", res.dropped)}</p>}
        {res && <p className="text-[0.95rem] text-ink-soft">{t("ask.notAdvice")}</p>}
      </section>
    </div>
  );
}
