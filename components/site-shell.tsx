// The page frame both root layouts share: <html lang>, fonts, skip link, banner, header, main, footer.
// app/(en)/layout.tsx renders it for English pages and app/es/layout.tsx for Spanish ones.
import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { DataBanner, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { siteBanner } from "@/lib/ui/data";
import { setLang, translator, type Lang } from "@/lib/ui/i18n";
import { PRODUCTION_URL, siteUrl } from "@/lib/ui/site-url";

// Latin letters only (that covers English and Spanish): the Latin files Google Fonts serves, license in app/fonts/OFL.txt.
// Any other letter uses the fonts already on the device. Next.js reads these calls while it builds, so each range is written out.
// Public Sans: my own words (UI, headlines, numbers). Variable, so headlines can go to 800 and text stays at 400.
const ui = localFont({
  src: "../app/fonts/public-sans-latin.woff2",
  weight: "100 900",
  variable: "--font-ui",
  fallback: ["system-ui", "Segoe UI", "Helvetica", "Arial", "sans-serif"],
  // "optional": a phone on a slow line paints the first text at once in the fallback font instead of waiting
  // for the font file (Lighthouse mobile LCP was the intro text held back by the font). Later pages use the cached font.
  display: "optional",
  adjustFontFallback: false, // the fallback list above is used as it is
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});
// Libre Caslon Text: words quoted from a real document (handbook sentences, law text) and the wordmark, set like a
// law book. Upright 400 + 700 only (no italic file). Not preloaded: no page's first text is a long quote.
const quote = localFont({
  src: "../app/fonts/libre-caslon-text-latin-400.woff2",
  variable: "--font-quote",
  weight: "400", // one file: the page budget is two font files (audit-1)
  style: "normal",
  fallback: ["Georgia", "Times New Roman", "serif"],
  display: "optional",
  preload: false,
  adjustFontFallback: false, // the fallback list above is used as it is
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});

const OG_LOCALE: Record<Lang, string> = { en: "en_US", es: "es_US" };

/**
 * Site-wide title template and description, and for every page its one official address (canonical) and share tags.
 * A page's own title and description fill the share tags by themselves, so pages set only those two. A page that sets
 * its own `openGraph` loses the share image; one that also opens under a second spelling uses officialAddress.
 */
export function shellMetadata(lang: Lang): Metadata {
  const { t } = translator(lang);
  return {
    // Full links for share images, to the live site (never localhost).
    metadataBase: siteUrl(),
    title: { default: t("site.name"), template: `%s · ${t("site.name")}` },
    description: t("site.tagline"),
    // Given as a URL, Next adds the page's own path to it (never the "?…" part): always the live site, also on previews.
    alternates: { canonical: new URL(PRODUCTION_URL) },
    openGraph: { type: "website", siteName: t("site.name"), locale: OG_LOCALE[lang], url: "./" },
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
