import Link from "next/link";
import { LangSwitch } from "@/components/lang-switch";
import { NavLinks } from "@/components/nav-links";
import { getLang, href, t } from "@/lib/ui/i18n";
import { prefetchFor } from "@/lib/ui/prefetch";

const NAV = [
  { href: "/", label: "site.navHome", short: "site.navHomeShort" },
  { href: "/check", label: "site.navCheck", short: "site.navCheckShort" },
  { href: "/map", label: "site.navMap", short: "site.navMapShort" },
  { href: "/method", label: "site.navMethod", short: "site.navMethodShort" },
  { href: "/data", label: "site.navData", short: "site.navDataShort" },
] as const;

/** The banner for made-up data ("sample") or real data that hasn't passed the accuracy test ("unchecked"). */
export function DataBanner({ kind }: { kind: "sample" | "unchecked" }) {
  return (
    <div role="note" className="bg-marker px-5 py-2.5 text-center text-[0.95rem] font-semibold text-ink">
      {t(`banner.${kind}`)}{" "}
      {kind === "unchecked" && (
        <Link
          href={href("/method#test")}
          prefetch={prefetchFor("/method#test")}
          className="font-bold whitespace-nowrap text-ink underline"
        >
          {t("banner.uncheckedLink")}
        </Link>
      )}
    </div>
  );
}

/** The mark: a page with one highlighted line. */
export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 32" aria-hidden className={className}>
      <rect x="1" y="1" width="26" height="30" rx="3" fill="var(--paper)" />
      <rect x="6" y="7" width="16" height="2.4" rx="1.2" fill="var(--ink)" opacity="0.18" />
      <rect x="4.5" y="12.6" width="19" height="5.2" rx="1.6" fill="var(--brick-tint)" />
      <rect x="6" y="14.1" width="14" height="2.2" rx="1.1" fill="var(--brick)" />
      <rect x="6" y="21" width="16" height="2.4" rx="1.2" fill="var(--ink)" opacity="0.18" />
      <rect x="6" y="25.5" width="10" height="2.4" rx="1.2" fill="var(--ink)" opacity="0.18" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    // Phones: logo and EN / ES share the top row, the menu is one row below it. Wide screens: logo, menu, EN / ES in one row.
    <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 pt-5 sm:px-8 sm:pt-7">
      <Link href={href("/")} className="group flex items-center gap-2.5 text-ink no-underline">
        <Mark className="h-8 w-7 drop- transition-transform group-hover:-rotate-3" />
        <span className="display text-[1.45rem] leading-none">{t("site.name")}</span>
      </Link>
      <div className="order-2 ml-auto lg:order-3 lg:ml-0">
        <LangSwitch
          lang={getLang()}
          label={t("site.langLabel")}
          names={{ en: t("site.langEn"), es: t("site.langEs") }}
        />
      </div>
      <div className="order-3 w-full lg:order-2 lg:ml-auto lg:w-auto lg:shrink-0">
        <NavLinks
          items={NAV.map((n) => ({ href: href(n.href), path: n.href, label: t(n.label), short: t(n.short) }))}
          label={t("site.navLabel")}
        />
      </div>
    </header>
  );
}

// Footer only (not the top nav): the 60-second page for judges.
const FOOTER_ONLY = [
  { href: "/research", label: "site.researchLink" },
  { href: "/judges", label: "site.judgesLink" },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-ink text-paper">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-[1.4fr_1fr] sm:px-8">
        <div>
          <p className="flex items-center gap-2.5">
            <Mark className="h-8 w-7" />
            <span className="display text-[1.45rem] leading-none">{t("site.name")}</span>
          </p>
          <p className="mt-4 max-w-[52ch] text-paper/85">{t("site.footer")}</p>
        </div>
        <nav aria-label={t("site.footerNavLabel")}>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
            {[...NAV, ...FOOTER_ONLY].map((n) => (
              <li key={n.href}>
                <Link
                  href={href(n.href)}
                  prefetch={prefetchFor(n.href)}
                  className="text-paper/85 underline-offset-4 hover:text-paper hover:underline"
                >
                  {t(n.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
