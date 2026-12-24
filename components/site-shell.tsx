// The page frame both root layouts share: <html lang>, fonts, skip link, banner, header, main, footer.
// app/(en)/layout.tsx renders it for English pages and app/es/layout.tsx for Spanish ones.
import type { Metadata } from "next";
import { Libre_Caslon_Text, Public_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { DataBanner, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { siteBanner } from "@/lib/ui/data";
import { pathIn, setLang, translator, type Lang } from "@/lib/ui/i18n";
import { siteUrl } from "@/lib/ui/site-url";

// Public Sans: my own words (UI, headlines, numbers). Variable, so headlines can go to 800 and text stays at 400.
const ui = Public_Sans({
  variable: "--font-ui",
  subsets: ["latin"],
  fallback: ["system-ui", "Segoe UI", "Helvetica", "Arial", "sans-serif"],
  // "optional": a phone on a slow line paints the first text at once in the size-matched fallback instead of waiting
  // for the font file (Lighthouse mobile LCP was the intro text held back by the font). Later pages use the cached font.
  display: "optional",
});
// Libre Caslon Text: words quoted from a real document (handbook sentences, law text) and the wordmark, set like a
// law book. Upright 400 + 700 only (no italic file). Not preloaded: no page's first text is a long quote.
const quote = Libre_Caslon_Text({
  variable: "--font-quote",
  subsets: ["latin"],
  weight: ["400"], // one file: the page budget is two font files (audit-1)
  style: "normal",
  fallback: ["Georgia", "Times New Roman", "serif"],
  display: "optional",
  preload: false,
});

/** Site-wide title template and description, plus links to the other language's home page. */
export function shellMetadata(lang: Lang): Metadata {
  const { t } = translator(lang);
  return {
    // Full links for share images, to the live site (never localhost).
    metadataBase: siteUrl(),
    title: { default: t("site.name"), template: `%s · ${t("site.name")}` },
    description: t("site.tagline"),
    alternates: { languages: { en: pathIn("en", "/"), es: pathIn("es", "/") } },
  };
}

export function SiteShell({ lang, children }: { lang: Lang; children: ReactNode }) {
  setLang(lang);
  const { t } = translator(lang);
  const banner = siteBanner();
  return (
    <html lang={lang} className={`${ui.variable} ${quote.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only rounded-lg bg-ink px-4 py-2 text-paper focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60]"
        >
          {t("site.skip")}
        </a>
        {banner && <DataBanner kind={banner} />}
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-24 sm:px-8 sm:pt-12">
          {children}
        </main>
        <SiteFooter />
        {/* The soft warm glow around the edges of the screen (house style). Takes no clicks. */}
        <div aria-hidden className="edge-glow" />
      </body>
    </html>
  );
}
