// The site's public address, used as metadataBase so share images (og:image, twitter:image) are full links to the
// live site, never to the machine that built it. SITE_URL wins when set (e.g. in Vercel env); otherwise Vercel's
// VERCEL_ENV picks it: preview builds point at the `next` preview alias, everything else at production.
export const PRODUCTION_URL = "https://getbythebook.vercel.app";
export const PREVIEW_URL = "https://getbythebook-next.vercel.app";

type Env = Record<string, string | undefined>;

export function siteUrl(env: Env = process.env): URL {
  const explicit = env.SITE_URL?.trim();
  if (explicit && /^https:\/\//.test(explicit) && !/localhost|127\.0\.0\.1/.test(explicit)) return new URL(explicit);
  return new URL(env.VERCEL_ENV === "preview" ? PREVIEW_URL : PRODUCTION_URL);
}
