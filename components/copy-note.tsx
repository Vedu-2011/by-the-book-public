"use client";

import { useState } from "react";
import { buildMailto } from "@/lib/ui/note-mailto";

interface CopyNoteProps {
  note: string;
  /** Anchor id so the "Draft a note" button near the top can jump here. */
  anchorId: string;
  subject: string;
  text: { label: string; help: string; copy: string; copied: string; copyFailed: string; email: string };
}

/** A ready-made polite note the reader can copy and send themselves. We never send anything. */
export function CopyNote({ note, subject, anchorId, text }: CopyNoteProps) {
  const id = `${anchorId}-text`;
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
    <div id={anchorId} className="scroll-mt-24">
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
        <a href={buildMailto(subject, note)} className="btn-quiet" data-testid="note-mailto">
          {text.email}
        </a>
        <span role="status" className="text-[0.95rem] font-bold">
          {status === "copied" ? text.copied : status === "failed" ? text.copyFailed : ""}
        </span>
      </div>
    </div>
  );
}
