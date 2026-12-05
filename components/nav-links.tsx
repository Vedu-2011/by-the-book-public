"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { pathIn } from "@/lib/ui/i18n";
import { prefetchFor } from "@/lib/ui/prefetch";

interface NavLinksProps {
  /** href: the link (in the page's language); path: the same page without "/es", for the highlight. */
  /** short: the same name in a word or two, for a phone (ui-4 step 3: the full row was cut off at 390). */
  items: { href: string; path: string; label: string; short: string }[];
  label: string;
}

/** Main navigation. The page you're on gets a soft highlighter fill and aria-current. */
export function NavLinks({ items, label }: NavLinksProps) {
  const pathname = pathIn("en", usePathname());
  const isCurrent = (path: string) =>
    path === "/"
      ? pathname === "/" || pathname.startsWith("/school") || pathname.startsWith("/district")
      : pathname.startsWith(path);

  return (
    // One row everywhere (site QA: on a phone it wrapped to two lines and pushed the headline down; at 1440 "Data"
    // dropped to a line of its own). A phone gets the short names, so all five fit at 360 and up (ui-4 step 3: at 390
    // the long names ran off the edge). Narrower than that, the row scrolls sideways inside itself, never the page.
    <nav aria-label={label} className="-mx-2.5 max-w-[calc(100%+1.25rem)]">
      <ul className="no-scrollbar flex flex-nowrap gap-x-0.5 overflow-x-auto sm:gap-x-1 text-[0.98rem] whitespace-nowrap">
        {items.map((item) => {
          const current = isCurrent(item.path);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                prefetch={prefetchFor(item.path)}
                aria-current={current ? "page" : undefined}
                className={`block px-2 py-1.5 sm:px-2.5 transition-colors ${
                  current
                    ? "font-semibold text-ink underline decoration-[3px] underline-offset-[0.45em]"
                    : "text-ink-soft no-underline hover:text-ink hover:underline hover:decoration-2 hover:underline-offset-[0.45em]"
                }`}
              >
                <span className="sm:hidden">{item.short}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
