// Tiny message helper. All UI text lives in messages/<lang>.json (English and Spanish).
//
// Which language: English pages live at the normal paths ("/school/123"), Spanish ones under "/es" ("/es/school/123").
// A server page says its language once with setLang("es") before it renders; every t() call below it in the same
// request then answers in that language (React's per-request cache holds it, so two pages rendering at once never mix).
// Client components can't see that, so they get `lang` as a prop and use translator(lang).
import { cache } from "react";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

export type Lang = "en" | "es";
export const LANGS: readonly Lang[] = ["en", "es"];
export const DEFAULT_LANG: Lang = "en";

type Vars = Record<string, string | number>;

const CATALOGS: Record<Lang, unknown> = { en, es };
// es-US: Spanish as written in the US ("20 nov 2026", "1,387"), which is what California families read.
export const LOCALE: Record<Lang, string> = { en: "en-US", es: "es-US" };

export function isLang(value: unknown): value is Lang {
  return value === "en" || value === "es";
}

const requestLang = cache((): { lang: Lang } => ({ lang: DEFAULT_LANG }));

/** Called once at the top of a Spanish page, layout or metadata function. */
export function setLang(lang: Lang): void {
  requestLang().lang = lang;
}

/** The language of the page being rendered on the server (English unless the page said otherwise). */
export function getLang(): Lang {
  return requestLang().lang;
}

function lookupIn(catalog: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((node, part) => {
    if (node && typeof node === "object" && part in node) {
      return (node as Record<string, unknown>)[part];
    }
    return undefined;
  }, catalog);
}

// A key the Spanish file doesn't have yet shows the English text instead of breaking the page;
// tests/ui/i18n-es.test.ts keeps the two files in step.
function lookup(lang: Lang, key: string): unknown {
  const value = lookupIn(CATALOGS[lang], key);
  return value === undefined && lang !== DEFAULT_LANG ? lookupIn(CATALOGS[DEFAULT_LANG], key) : value;
}

function fill(text: string, vars: Vars): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

// Paths that are files or APIs, not pages: the same in both languages.
const SHARED_PATH = /^\/(api|data\/[^/?#]+\.(json|csv)|search-index\.json)(\/|$|\?|#)/;

/** The same page in `lang`: "/map" → "/es/map", "/es/map" → "/map". Hashes, files and outside links are left alone. */
export function pathIn(lang: Lang, path: string): string {
  if (!path.startsWith("/") || path.startsWith("//") || SHARED_PATH.test(path)) return path;
  // Drop a leading "/es"; what's left always starts with "/" ("/es?x=1" → "/?x=1").
  const rest = path.replace(/^\/es(?=[/?#]|$)/, "");
  const bare = rest === "" || /^[?#]/.test(rest) ? `/${rest}` : rest;
  if (lang === DEFAULT_LANG) return bare;
  // "/" → "/es", "/?x=1" → "/es?x=1", "/map" → "/es/map".
  return /^\/([?#]|$)/.test(bare) ? `/es${bare.slice(1)}` : `/es${bare}`;
}

/** The page's language as read from its path. */
export function langOfPath(path: string): Lang {
  return /^\/es(\/|$|\?|#)/.test(path) ? "es" : DEFAULT_LANG;
}

export interface Translator {
  lang: Lang;
  /** A plain message, e.g. t("school.page", { page: 9 }). Throws on a missing key so typos fail the build. */
  t(key: string, vars?: Vars): string;
  /** A message list, e.g. the steps on /method. */
  tList(key: string): string[];
  /** A counted message with "one" / "other" forms; {n} is filled in with thousands separators ("1,387"). */
  tCount(key: string, n: number, vars?: Vars): string;
  /** 1387 → "1,387". */
  formatNumber(n: number): string;
  /** "Nov 20, 2026" / "20 nov 2026", in California time. */
  formatDate(iso: string): string;
  /** An app path in this language ("/map" → "/es/map"). */
  href(path: string): string;
}

const translators = new Map<Lang, Translator>();

export function translator(lang: Lang): Translator {
  const known = translators.get(lang);
  if (known) return known;
  const locale = LOCALE[lang];
  const plural = new Intl.PluralRules(locale);
  const number = new Intl.NumberFormat(locale);
  const self: Translator = {
    lang,
    t(key, vars = {}) {
      const value = lookup(lang, key);
      if (typeof value !== "string") throw new Error(`Missing message: ${key}`);
      return fill(value, vars);
    },
    tList(key) {
      const value = lookup(lang, key);
      if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) {
        throw new Error(`Missing message list: ${key}`);
      }
      return value;
    },
    tCount(key, n, vars = {}) {
      const form = plural.select(n) === "one" ? "one" : "other";
      return self.t(`${key}.${form}`, { ...vars, n: number.format(n) });
    },
    formatNumber: (n) => number.format(n),
    formatDate(iso) {
      // A bare date ("2026-11-20") is a calendar day: format it as written, not shifted by time zone.
      const bareDay = /^\d{4}-\d{2}-\d{2}$/.test(iso);
      return new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: bareDay ? "UTC" : "America/Los_Angeles",
      }).format(new Date(iso));
    },
    href: (path) => pathIn(lang, path),
  };
  translators.set(lang, self);
  return self;
}

/** The current page's translator (server components). */
export function i18n(): Translator {
  return translator(getLang());
}

/** True when the current language (or English, as the fallback) has a message for this key. */
export function hasMessage(key: string): boolean {
  return typeof lookup(getLang(), key) === "string";
}

export function t(key: string, vars: Vars = {}): string {
  return i18n().t(key, vars);
}

export function tList(key: string): string[] {
  return i18n().tList(key);
}

export function tCount(key: string, n: number, vars: Vars = {}): string {
  return i18n().tCount(key, n, vars);
}

export function formatNumber(n: number): string {
  return i18n().formatNumber(n);
}

export function formatDate(iso: string): string {
  return i18n().formatDate(iso);
}

/** An app path in the current page's language. */
export function href(path: string): string {
  return i18n().href(path);
}

/** A rule card's own wording ({ en, es }) in `lang`; English when the Spanish line hasn't been written yet. */
export function cardText(text: { en: string; es?: string }, lang: Lang): { text: string; lang: Lang } {
  const spanish = text.es?.trim();
  return lang === "es" && spanish ? { text: spanish, lang: "es" } : { text: text.en, lang: "en" };
}

/** Keeps a short last word ("Payson CUSD 1", "Quincy SD 172") on the same line as the word before it. */
export function keepShortEnding(name: string): string {
  return name.replace(/ (\S{1,3})$/, "\u00a0$1");
}

/**
 * A finding's plain-words note (written in English on the law cards) in the page's language: the cards' notes are
 * matched word for word to messages "findingNote", so /es shows the Spanish. A note with no entry stays English.
 */
export function noteText(note: string, lang: Lang = getLang()): { text: string; lang: Lang } {
  const enNotes = en.findingNote as Record<string, string>;
  const key = Object.keys(enNotes).find((k) => enNotes[k] === note.trim());
  if (!key) return { text: note, lang: "en" };
  const pool = (lang === "es" ? es.findingNote : enNotes) as Record<string, string>;
  return { text: pool[key] ?? note, lang: pool[key] ? lang : "en" };
}
