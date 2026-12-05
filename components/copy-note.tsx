"use client";

import { useId, useState } from "react";

interface CopyNoteProps {
  note: string;
  text: { label: string; help: string; copy: string; copied: string; copyFailed: string };
}

/** A ready-made polite note the reader can copy and send themselves. We never send anything. */
export function CopyNote({ note, text }: CopyNoteProps) {
  const id = useId();
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(note);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div>
      <label htmlFor={id} className="text-[1.15rem] font-bold">
        {text.label}
      </label>
      <p className="mt-1 text-[0.95rem] text-ink-soft">{text.help}</p>
      <textarea
        id={id}
        readOnly
        value={note}
        rows={7}
        onFocus={(e) => e.currentTarget.select()}
        className="mt-3 w-full resize-y rounded-xl bg-paper px-4 py-3 text-[0.95rem] leading-relaxed text-ink shadow-[inset_0_1px_3px_rgb(23_35_56/0.08)]"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={copy}
          className="btn"
        >
          {text.copy}
        </button>
        <span role="status" className="text-[0.95rem] font-bold">
          {status === "copied" ? text.copied : status === "failed" ? text.copyFailed : ""}
        </span>
      </div>
    </div>
  );
}
