// The site's public address, used as metadataBase so share images (og:image, twitter:image) are full links to the
// live site, never to the machine that built it. SITE_URL wins when set (e.g. in Vercel env); otherwise Vercel's
// VERCEL_ENV picks it: preview builds point at the `next` preview alias, everything else at production.
import { href } from "@/lib/ui/i18n";

export const PRODUCTION_URL = "https://getbythebook.vercel.app";
export const PREVIEW_URL = "https://getbythebook-next.vercel.app";

type Env = Record<string, string | undefined>;

export function siteUrl(env: Env = process.env): URL {
  const explicit = env.SITE_URL?.trim();
  if (explicit && /^https:\/\//.test(explicit) && !/localhost|127\.0\.0\.1/.test(explicit)) return new URL(explicit);
  return new URL(env.VERCEL_ENV === "preview" ? PREVIEW_URL : PRODUCTION_URL);
}

/**
 * The canonical link of a page that also opens under a second spelling (/house/01). `path` is the
 * official English one; the page's own language is added. Every other page gets its canonical from the shell.
 */
export function officialAddress(path: string): { canonical: string } {
  return { canonical: `${PRODUCTION_URL}${href(path)}` };
}
