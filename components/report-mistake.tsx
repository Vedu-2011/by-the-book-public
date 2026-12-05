"use client";

import { useId, useState, type FormEvent } from "react";

const MAX = 500;

type ErrorCode = "bad_request" | "empty" | "too_long" | "personal" | "limit" | "unavailable";

interface ReportMistakeProps {
  cds: string;
  text: {
    title: string;
    help: string;
    label: string;
    counter: string; // {n} of {max}
    send: string;
    sending: string;
    thanks: string;
    errors: Record<ErrorCode, string>;
  };
}

export function ReportMistake({ cds, text }: ReportMistakeProps) {
  const fieldId = useId();
  const helpId = useId();
  const [value, setValue] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | ErrorCode>("idle");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!value.trim()) return setState("empty");
    setState("sending");
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cds, text: value }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: ErrorCode } | null;
      if (res.ok && body?.ok) {
        setValue("");
        setState("sent");
      } else {
        setState(body?.error && body.error in text.errors ? body.error : "unavailable");
      }
    } catch {
      setState("unavailable");
    }
  }

  const error = state !== "idle" && state !== "sending" && state !== "sent" ? text.errors[state] : null;

  return (
    // Full width: the heading and help on the left, the form on the right on a laptop.
    <section aria-labelledby={`${fieldId}-title`} className="rule-top grid gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div>
        <h2 id={`${fieldId}-title`} className="display text-[1.75rem] leading-tight">
          {text.title}
        </h2>
        <p id={helpId} className="mt-2 max-w-[60ch] text-ink-soft">
          {text.help}
        </p>
      </div>
      <form onSubmit={onSubmit} noValidate>
        <label htmlFor={fieldId} className="block font-bold">
          {text.label}
        </label>
        <textarea
          id={fieldId}
          value={value}
          maxLength={MAX}
          rows={4}
          onChange={(e) => {
            setValue(e.target.value);
            if (state !== "sending") setState("idle");
          }}
          aria-describedby={helpId}
          aria-invalid={error ? true : undefined}
          className="mt-2 w-full resize-y rounded-[4px] bg-paper px-4 py-3 text-ink shadow-[inset_0_0_0_2px_var(--ink)]"
        />
        <p className="mt-1 text-[0.95rem] text-ink-soft">
          {text.counter.replace("{n}", String(value.length)).replace("{max}", String(MAX))}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={state === "sending"}
            className="btn"
          >
            {state === "sending" ? text.sending : text.send}
          </button>
          <p role="status" aria-live="polite" className="font-bold">
            {state === "sent" ? text.thanks : error ?? ""}
          </p>
        </div>
      </form>
    </section>
  );
}
