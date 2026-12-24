"use client";
// EN / ES in the header. Each side links to the same page in that language ("/map" ↔ "/es/map"), keeping the
// ?school= query and #section, so the choice lives in the URL: every link on a Spanish page stays in Spanish, a shared
// link opens in the language it was sent in, and both languages are prerendered. The two languages use different
// root layouts (so <html lang> is right from the first byte), which is why this is a plain <a>, not a client-side Link.
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { LANGS, pathIn, type Lang } from "@/lib/ui/i18n";

interface LangSwitchProps {
  lang: Lang;
  label: string;
  names: Record<Lang, string>;
}

export function LangSwitch({ lang, label, names }: LangSwitchProps) {
  const pathname = usePathname();

  function keepPlace(e: MouseEvent<HTMLAnchorElement>, target: Lang) {
    if (target === lang || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    window.location.assign(pathIn(target, pathname) + window.location.search + window.location.hash);
  }

  return (
    <div role="group" aria-label={label} className="flex gap-1 text-[0.95rem] font-semibold">
      {LANGS.map((code) => {
        const current = code === lang;
        return (
          <a
            key={code}
            href={pathIn(code, pathname)}
            hrefLang={code}
            lang={code}
            aria-current={current ? "true" : undefined}
            onClick={(e) => keepPlace(e, code)}
            className={`min-w-11 px-2 py-1.5 text-center tracking-wide transition-colors ${
              current
                ? "text-ink underline decoration-pen decoration-2 underline-offset-[0.35em]"
                : "text-ink-soft no-underline hover:text-ink hover:underline"
            }`}
          >
            {code.toUpperCase()}
            {/* Spoken name starts with what's on screen ("EN English"), so voice control and screen readers agree. */}
            <span className="sr-only"> {names[code]}</span>
          </a>
        );
      })}
    </div>
  );
}
