// Settings for the site QA crawl (tools/site-qa/crawl.ts). Every limit lives here, so a rerun is one command.
export type Target = { id: "prod" | "next"; label: string; base: string };

/** Production, and the `next` branch served locally by `next start` (the Vercel preview needs a login we don't use). */
export const TARGETS: Record<Target["id"], Target> = {
  prod: { id: "prod", label: "production", base: "https://getbythebook.vercel.app" },
  next: { id: "next", label: "next (local next start)", base: process.env.SITE_QA_NEXT_BASE ?? "http://localhost:3013" },
};

export const LANGS = ["en", "es"] as const;
export type Lang = (typeof LANGS)[number];
export const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 375, height: 812 },
] as const;
export type ViewportName = (typeof VIEWPORTS)[number]["name"];

/** Top-level routes, written without the language prefix. Rule pages are added from engine/cards (cards that are on). */
export const TOP_ROUTES = [
  "/", "/check", "/judges", "/data", "/data/codebook", "/map", "/method", "/story", "/research", "/how-we-check", "/explore",
  "/ask", "/fixed", "/repealed", "/ca", "/il", "/mn", "/ok", "/no-such-page-site-qa",
];
/** The made-up route above must answer 404 with the friendly page. */
export const NOT_FOUND_ROUTE = "/no-such-page-site-qa";

export const SCHOOLS_PER_STATE = Number(process.env.SITE_QA_SCHOOLS ?? 150);
export const SEED = Number(process.env.SITE_QA_SEED ?? 1);
/** Pages found by following links (districts, rule pages …) beyond the fixed list, per target and language. */
export const MAX_DISCOVERED_PAGES = 40;

export const SLOW_MS = 3000;
export const NAV_TIMEOUT_MS = 30000;
/** After "load", wait at most this long for the network to go quiet before checking. */
export const SETTLE_MS = 6000;
export const LINK_TIMEOUT_MS = 15000;
/** One request per second per outside site. */
export const PER_HOST_GAP_MS = 1000;
export const MAX_SCREENSHOTS = 60;

/** Paths that are not pages (API, files, Next internals). */
// Downloads (/data/files, /research/files, raw .md/.parquet/.cff) are checked as links, not opened as pages.
export const SKIP_PATH = /^\/(?:api|_next|_vercel)\b|^\/(?:es\/)?(?:data|research)\/files\/|\.(?:json|xml|txt|csv|ico|png|jpe?g|svg|webp|pdf|zip|md|parquet|cff)$/i;
/** School pages come from the seeded sample, not from link following. */
export const SCHOOL_PATH = /^\/(?:es\/)?(?:(?:il|mn|ok)\/)?school\//;

/** Our own words must never say these (docs/SETUP.md special rule 1). Handbook quotes are reported separately. */
export const BANNED = /\b(?:illegal(?:ly)?|violat(?:e|es|ed|ing|ion|ions)|broke the law|breaks the law|ilegal(?:es|mente)?|violaci[oó]n(?:es)?|viol[oó] la ley|viola la ley)\b/i;
export const LEFTOVER = /\b(?:TODO|FIXME|TBD|XXX)\b|lorem ipsum|(?<![Mm]ade-up )\bsample (?:data|school|text|handbook)\b|\bplaceholder\b|\bundefined\b|\bNaN\b|\[object Object\]/;

/** Who fixes what (as the planner splits lanes now). */
export const LANES = { ui: "claude-b UI", spanish: "Codex Spanish", data: "lead data" } as const;
