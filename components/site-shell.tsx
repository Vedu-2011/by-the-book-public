// The page frame both root layouts share: <html lang>, fonts, skip link, banner, header, main, footer.
// app/(en)/layout.tsx renders it for English pages and app/es/layout.tsx for Spanish ones.
import type { Metadata } from "next";
import { Archivo, Literata } from "next/font/google";
import type { ReactNode } from "react";
import { DataBanner, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { siteBanner } from "@/lib/ui/data";
import { pathIn, setLang, translator, type Lang } from "@/lib/ui/i18n";
import { siteUrl } from "@/lib/ui/site-url";

// Archivo: our own words (UI, headlines, numbers). Width axis = narrow heavy display numbers.
const ui = Archivo({
  variable: "--font-ui",
  subsets: ["latin"],
  axes: ["wdth"],
  fallback: ["system-ui", "Segoe UI", "Helvetica", "Arial", "sans-serif"],
  // "optional": a phone on a slow line paints the first text at once in the size-matched fallback instead of waiting
  // for the font file (Lighthouse mobile LCP was the intro text held back by the font). Later pages use the cached font.
  display: "optional",
});
// Literata: words quoted from a real document (handbook sentences, law text).
// Quotes are always regular upright text (headings inside law text switch to the UI font), so the italic file is not
// loaded (audit P4). Literata stays variable: a single static 400 file has different glyph metrics from the variable
// font's optical sizes, and swapping it in reflowed the quote on school pages (CLS 0.43 in Lighthouse). Archivo stays
// variable too: its width axis draws the narrow .display headlines, and next/font only allows axes on variable fonts.
// Not preloaded: the quote font is the bigger file and no page's first text is a quote, so it no longer competes with
// the page's own first text on a phone (Lighthouse counted both preloaded fonts against the first paint).
const quote = Literata({
  variable: "--font-quote",
  subsets: ["latin"],
  style: "normal",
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
    <html lang={lang} className={`${ui.variable} ${quote.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only rounded-lg bg-ink px-4 py-2 text-paper focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50"
        >
          {t("site.skip")}
        </a>
        {banner && <DataBanner kind={banner} />}
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-24 sm:px-8 sm:pt-12">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
