// Every public page's address, for search engines: /sitemap.xml lists the parts, /sitemaps/<n>.xml lists the pages.
// Only pages that really answer are here: the ids come from the same published files the pages read. Left out:
// /story (asks not to be indexed), /ca and /accuracy (they only send people on).
import { loadDeadlaw, loadDistrictIds, loadRuleIds, loadSchools } from "@/lib/ui/data";
import { caRepealTotal } from "@/lib/ui/deadlaw";
import { publishedFamilies } from "@/lib/ui/published-families";
import { LANGS, pathIn } from "@/lib/ui/i18n";
import { CHAMBERS, chamberDistricts, legislativePath, loadIlLegislative } from "@/lib/ui/il-legislative";
import { PRODUCTION_URL } from "@/lib/ui/site-url";
import { loadStateDistrictIds, loadStateSchools } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";

/** The sitemap rules allow 50,000 addresses in one file; this stays under it. */
export const MAX_PER_PART = 45_000;

const FIXED_PAGES = [
  "/", "/ask", "/check", "/data", "/data/codebook", "/explore", "/fixed", "/how-we-check", "/il", "/judges", "/map",
  "/method", "/mn", "/ok", "/privacy", "/research",
] as const;

function englishPaths(): string[] {
  const legislative = loadIlLegislative();
  return [
    ...FIXED_PAGES,
    ...(caRepealTotal(loadDeadlaw()) ? ["/repealed"] : []),
    ...loadRuleIds().map((id) => `/rule/${id}`),
    ...[...publishedFamilies().keys()].map((id) => `/family/${id}`),
    ...loadDistrictIds().map((id) => `/district/${id}`),
    ...loadSchools().map((school) => `/school/${school.cds}`),
    ...OTHER_STATES.flatMap((code) => [
      ...loadStateDistrictIds(code).map((id) => `/${code.toLowerCase()}/district/${encodeURIComponent(id)}`),
      ...loadStateSchools(code).map((school) => `/${code.toLowerCase()}/school/${encodeURIComponent(school.cds)}`),
    ]),
    ...(legislative
      ? CHAMBERS.flatMap((chamber) => chamberDistricts(legislative, chamber).map((d) => legislativePath(chamber, d.district)))
      : []),
  ];
}

let builtOnce: readonly string[] | undefined;

/**
 * Every public page, English then Spanish, as a path. Built once per server: it takes seconds, the published files
 * don't change while a server runs, and asking for made-up part numbers must not make it work again.
 */
export function publicPaths(): readonly string[] {
  if (builtOnce) return builtOnce;
  const english = [...new Set(englishPaths())];
  builtOnce = LANGS.flatMap((lang) => english.map((path) => pathIn(lang, path)));
  return builtOnce;
}

export function sitemapParts(paths: readonly string[], size = MAX_PER_PART): string[][] {
  return Array.from({ length: Math.ceil(paths.length / size) }, (_, i) => paths.slice(i * size, (i + 1) * size));
}

const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n';
const NAMESPACE = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const loc = (path: string) => `<loc>${escapeXml(new URL(path, PRODUCTION_URL).href)}</loc>`;

export function sitemapIndexXml(partCount: number): string {
  const rows = Array.from({ length: partCount }, (_, i) => `<sitemap>${loc(`/sitemaps/${i + 1}.xml`)}</sitemap>`);
  return `${HEAD}<sitemapindex ${NAMESPACE}>\n${rows.join("\n")}\n</sitemapindex>\n`;
}

export function sitemapPartXml(paths: readonly string[]): string {
  return `${HEAD}<urlset ${NAMESPACE}>\n${paths.map((path) => `<url>${loc(path)}</url>`).join("\n")}\n</urlset>\n`;
}

export const XML_HEADERS = { "Content-Type": "application/xml; charset=utf-8" } as const;
