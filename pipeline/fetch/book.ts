// Multi-page web handbooks ("books"): some districts publish the handbook as many web pages, one per chapter
// or section, all under one path like /student-family-handbook/... . We follow the chapter links (same site,
// same path prefix, at most BOOK_MAX_PAGES pages) and join them into ONE document in reading order,
// one page per web page. Pages about behavior and discipline are fetched first, so they survive the cap.
import { pageKey } from "../find/crawl";
import { extractLinks, extractTitle } from "../find/html";
import type { HttpResult, PoliteClient } from "../lib/http";
import { htmlMainText } from "../text/extract";

export const BOOK_MAX_PAGES = 60;
/** Web pages with less text than this are tables of contents; they are followed but not kept as pages. */
const MIN_PAGE_CHARS = 120;
/** A path segment that names a handbook. */
const BOOK_SEGMENT = /(handbook|code-of-conduct|guidebook|student-manual|family-manual|parent-manual)/i;
/** Link text or path words that point at the chapters we need most, then the ones we need next. */
const RULE_WORDS = /(behavio|conduct|disciplin|suspen|expul|recess|detention|consequence)/i;
const NEAR_RULE_WORDS = /(rights|responsib|uniform|dress|attendance|safety|policies)/i;
const NOT_A_CHAPTER = /(search|print|login|sign-?in|translate)/i;
const FILE_EXT = /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|zip|mp4)$/i;

export type BookPage = { url: string; title: string; text: string };
export type BookResult = { pages: BookPage[]; firstFailure: HttpResult | null; fetched: number };

/** "https://x.org/families/student-handbook" for any page at or under that handbook path, else null. */
export function bookRootOf(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (FILE_EXT.test(u.pathname)) return null;
  const segs = u.pathname.split("/").filter(Boolean);
  const i = segs.findIndex((s) => BOOK_SEGMENT.test(s));
  if (i < 0) return null;
  return `${u.origin}/${segs.slice(0, i + 1).join("/")}`;
}

/** Is this link a page of the book that starts at root? */
export function isUnder(root: string, url: string): boolean {
  let r: URL;
  let u: URL;
  try {
    r = new URL(root);
    u = new URL(url);
  } catch {
    return false;
  }
  // Same host and port (a "www." difference is fine); only web pages.
  if (u.host.replace(/^www\./, "") !== r.host.replace(/^www\./, "")) return false;
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  const p = u.pathname.replace(/\/+$/, "").toLowerCase();
  const rp = r.pathname.replace(/\/+$/, "").toLowerCase();
  if (p !== rp && !p.startsWith(`${rp}/`)) return false;
  const last = p.split("/").pop() ?? "";
  return !FILE_EXT.test(p) && !NOT_A_CHAPTER.test(last);
}

/** root, root/a, root/a/b … down to url: the table-of-contents pages that list url's siblings. */
export function pathsBetween(root: string, url: string): string[] {
  const out = [root];
  try {
    const rest = new URL(url).pathname.replace(/\/+$/, "").slice(new URL(root).pathname.replace(/\/+$/, "").length);
    let cur = root.replace(/\/+$/, "");
    for (const seg of rest.split("/").filter(Boolean)) {
      cur = `${cur}/${seg}`;
      out.push(cur);
    }
  } catch {
    // keep just the root
  }
  return out;
}

type Node = { key: string; url: string; depth: number; prio: number; seen: number };

/** Follows the book from its root and from every seed page (the candidate links found on the site). */
export async function fetchBook(client: PoliteClient, root: string, seeds: string[], maxPages = BOOK_MAX_PAGES): Promise<BookResult> {
  const nodes = new Map<string, Node>();
  const children = new Map<string, string[]>();
  const done = new Map<string, BookPage | null>();
  let seen = 0;
  const add = (url: string, depth: number, prio: number): string => {
    const key = pageKey(url);
    const prev = nodes.get(key);
    if (prev) {
      if (prio < prev.prio) nodes.set(key, { ...prev, prio });
      return key;
    }
    nodes.set(key, { key, url, depth, prio, seen: seen++ });
    return key;
  };
  for (const s of [root, ...seeds]) for (const [d, u] of pathsBetween(root, s).entries()) add(u, d, 0);

  let firstFailure: HttpResult | null = null;
  let fetched = 0;
  const next = () =>
    [...nodes.values()]
      .filter((n) => !done.has(n.key))
      .sort((a, b) => a.prio - b.prio || a.depth - b.depth || a.seen - b.seen)[0];
  for (let n = next(); n && fetched < maxPages; n = next()) {
    done.set(n.key, null);
    fetched += 1;
    const r = await client.get(n.url);
    if (!r.ok) {
      firstFailure ??= r;
      continue;
    }
    if (!isUnder(root, r.url) || !/html/i.test(r.contentType || "text/html")) continue; // moved out of the book
    const html = r.body.toString("utf8");
    const text = htmlMainText(html);
    if (text.length >= MIN_PAGE_CHARS) done.set(n.key, { url: r.url, title: extractTitle(html), text });
    const kids: string[] = [];
    for (const l of extractLinks(html, r.url)) {
      if (!isUnder(root, l.url)) continue;
      const words = `${l.text} ${l.url}`;
      const k = add(l.url, n.depth + 1, RULE_WORDS.test(words) ? 1 : NEAR_RULE_WORDS.test(words) ? 2 : 3);
      if (k !== n.key && !kids.includes(k)) kids.push(k);
    }
    children.set(n.key, kids);
  }
  return { pages: readingOrder(nodes, children, done), firstFailure, fetched };
}

/** Depth-first in the order each table of contents lists its pages; pages no fetched page linked come after, by path. */
function readingOrder(nodes: Map<string, Node>, children: Map<string, string[]>, done: Map<string, BookPage | null>): BookPage[] {
  const out: BookPage[] = [];
  const visited = new Set<string>();
  const walk = (key: string): void => {
    if (visited.has(key)) return;
    visited.add(key);
    const page = done.get(key);
    if (page) out.push(page);
    for (const k of children.get(key) ?? []) walk(k);
  };
  // Path order puts a parent before its children and chapter-3/… before chapter-4/… even when a table of contents is missing.
  const byPath = [...nodes.values()].sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true }));
  for (const n of byPath) walk(n.key);
  return out;
}
