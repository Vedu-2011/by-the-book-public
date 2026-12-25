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
] as const;

/** The banner for made-up data ("sample") or real data that hasn't passed the accuracy test ("unchecked"). */
export function DataBanner({ kind }: { kind: "sample" | "unchecked" }) {
  return (
    <div role="note" className="bg-pen-tint px-5 py-2.5 text-center text-[0.95rem] font-semibold text-ink">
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

/** The mark: a page with one sentence boxed and underlined in red pen. */
export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 32" aria-hidden className={className}>
      <rect x="1" y="1" width="26" height="30" rx="1" fill="var(--paper)" />
      <rect x="6" y="7" width="16" height="2.2" fill="var(--ink)" opacity="0.22" />
      <rect x="4.2" y="12.2" width="19.6" height="6.4" fill="none" stroke="var(--pen)" strokeWidth="1.6" />
      <rect x="6" y="14.3" width="14" height="2.2" fill="var(--ink)" opacity="0.55" />
      <rect x="6" y="22" width="16" height="2.2" fill="var(--ink)" opacity="0.22" />
      <rect x="6" y="26" width="10" height="2.2" fill="var(--ink)" opacity="0.22" />
    </svg>
  );
}

/** "By the Book": the wordmark, set like the title on a law book's spine. */
function Wordmark() {
  return <span className="law text-[1.35rem] leading-none font-normal tracking-[-0.01em] sm:text-[1.45rem]">{t("site.name")}</span>;
}

export function SiteHeader() {
  return (
    // One floating capsule (house style, round 2): logo chip + wordmark, the 4 links, EN / ES. It stays at the top
    // while you scroll. The strip around it lets clicks through; only the capsule takes them.
    // The <header> stays a direct child of <body>: the story deck finds it there to make it inert.
    <header className="pointer-events-none sticky top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="capsule pointer-events-auto mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-5 gap-y-1 rounded-[1.6rem] py-2 pr-3 pl-2 lg:w-fit lg:flex-nowrap lg:rounded-full lg:py-1.5 lg:pr-2.5">
        <Link href={href("/")} className="group flex items-center gap-2.5 text-ink no-underline">
          <span className="logo-chip flex size-10 items-center justify-center rounded-full">
            <Mark className="h-6 w-5 transition-transform duration-150 group-hover:-rotate-6 group-active:rotate-0" />
          </span>
          <Wordmark />
        </Link>
        <div className="order-2 ml-auto lg:order-3 lg:ml-0">
          <LangSwitch
            lang={getLang()}
            label={t("site.langLabel")}
            names={{ en: t("site.langEn"), es: t("site.langEs") }}
          />
        </div>
        <div className="order-3 w-full pl-2 lg:order-2 lg:w-auto lg:shrink-0 lg:pl-0">
          <NavLinks
            items={NAV.map((n) => ({ href: href(n.href), path: n.href, label: t(n.label), short: t(n.short) }))}
            label={t("site.navLabel")}
          />
        </div>
      </div>
    </header>
  );
}

// Footer only (not the top nav): data, research, the 60-second page for judges, and privacy.
const FOOTER_ONLY = [
  { href: "/data", label: "site.navData" },
  { href: "/research", label: "site.researchLink" },
  { href: "/judges", label: "site.judgesLink" },
  { href: "/privacy", label: "site.privacyLink" },
] as const;

export function SiteFooter() {
  return (
    // .band gives the footer the site's dark-band focus ring (globals.css `.band :focus-visible`, light coral).
    <footer className="band mt-auto">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-[1.4fr_1fr] sm:px-8">
        <div>
          <p className="flex items-center gap-2.5">
            <Mark className="h-8 w-7" />
            <Wordmark />
          </p>
          <p className="mt-4 max-w-[52ch] text-on-binding">{t("site.footer")}</p>
          {getLang() === "es" && <p className="mt-3 max-w-[52ch] text-on-binding">{t("site.translationNote")}</p>}
        </div>
        <nav aria-label={t("site.footerNavLabel")}>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
            {[...NAV, ...FOOTER_ONLY].map((n) => (
              <li key={n.href}>
                <Link
                  href={href(n.href)}
                  prefetch={prefetchFor(n.href)}
                  className="text-on-binding underline-offset-4 hover:text-paper hover:underline hover:decoration-pen-bright hover:decoration-2 focus-visible:text-paper focus-visible:underline"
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
