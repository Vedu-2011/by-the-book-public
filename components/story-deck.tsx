"use client";
// The /story frame: one full-screen step at a time (scroll snaps to each), arrow keys / Page Up-Down / Home / End move,
// H hides the buttons for a clean recording. Smooth scrolling only when the visitor hasn't asked for reduced motion.
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useT } from "@/lib/ui/use-lang";
import { prefetchFor } from "@/lib/ui/prefetch";

interface StoryDeckProps {
  count: number;
  children: ReactNode;
  text: { label: string; prev: string; next: string; counter: string; hint: string; exit: string };
}

const NEXT_KEYS = new Set(["ArrowDown", "ArrowRight", "PageDown", " "]);
const PREV_KEYS = new Set(["ArrowUp", "ArrowLeft", "PageUp"]);

export function StoryDeck({ count, children, text }: StoryDeckProps) {
  const { href } = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [chrome, setChrome] = useState(true);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    // The site header, banner and footer sit hidden behind this full-screen frame: take them out of Tab order and
    // screen readers while the story is open, and put them back on the way out.
    const hidden = Array.from(document.body.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && !el.contains(root) && !el.inert,
    );
    hidden.forEach((el) => (el.inert = true));
    root.focus({ preventScroll: true });
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(Number(e.target.getAttribute("data-slide")));
      },
      { root, threshold: 0.55 },
    );
    root.querySelectorAll("[data-slide]").forEach((s) => io.observe(s));
    return () => {
      io.disconnect();
      hidden.forEach((el) => (el.inert = false));
    };
  }, []);

  function go(index: number) {
    const target = Math.max(0, Math.min(count - 1, index));
    const slide = ref.current?.querySelector(`[data-slide="${target}"]`);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    slide?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    setCurrent(target);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    // Space and Enter keep their normal job on links and buttons.
    const onControl = e.target instanceof HTMLElement && e.target.closest("a, button");
    if (e.key === " " && onControl) return;
    let next: number | null = null;
    if (NEXT_KEYS.has(e.key)) next = current + 1;
    else if (PREV_KEYS.has(e.key)) next = current - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = count - 1;
    else if (e.key === "h" || e.key === "H") {
      setChrome((c) => !c);
      return;
    }
    if (next === null) return;
    e.preventDefault();
    go(next);
  }

  return (
    <div
      ref={ref}
      tabIndex={0}
      role="region"
      aria-label={text.label}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-40 snap-y snap-proximity overflow-y-auto lg:snap-mandatory bg-background outline-none focus-visible:rounded-none focus-visible:outline-3 focus-visible:outline-solid focus-visible:-outline-offset-4 focus-visible:outline-(--ring)"
    >
      {children}
      {chrome && (
        <nav
          aria-label={text.label}
          className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-[4px] bg-paper/95 p-1.5"
        >
          <Link
            href={href("/method")}
            prefetch={prefetchFor("/method")}
            className="px-3 py-2 text-[0.9rem] font-semibold text-ink-soft underline"
          >
            {text.exit}
          </Link>
          <button
            type="button"
            onClick={() => go(current - 1)}
            disabled={current === 0}
            aria-label={text.prev}
            className="flex size-10 items-center justify-center rounded-[4px] bg-chalk-deep text-ink disabled:opacity-40"
          >
            <span aria-hidden>↑</span>
          </button>
          <span className="min-w-[4.5rem] text-center text-[0.95rem] font-semibold tnum" aria-live="polite">
            {text.counter.replace("{i}", String(current + 1)).replace("{n}", String(count))}
          </span>
          <button
            type="button"
            onClick={() => go(current + 1)}
            disabled={current === count - 1}
            aria-label={text.next}
            className="flex size-10 items-center justify-center rounded-[4px] bg-ink text-paper disabled:opacity-40"
          >
            <span aria-hidden>↓</span>
          </button>
          <span className="sr-only">{text.hint}</span>
        </nav>
      )}
    </div>
  );
}
