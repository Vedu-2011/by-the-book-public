// Stages 3 + 4: download the top candidates, fingerprint them, read their text.
// Usage: npx tsx pipeline/fetch/run.ts                 (top 3 per school site and per district site)
//        npx tsx pipeline/fetch/run.ts --url <u> [--cds <14-digit school code>]   (one file by hand)
// Writes: $DATA_DIR/raw/<id>.<ext> · $DATA_DIR/text/<id>.jsonl · $DATA_DIR/documents.jsonl (Doc contract)
//         $DATA_DIR/raw/doc-links.jsonl (which schools/districts each doc belongs to)
//         $DATA_DIR/raw/fetch-ledger.jsonl (one line per URL tried; makes reruns skip finished work)
import fs from "node:fs";
import path from "node:path";
import { DocSchema, type Doc } from "@/lib/schema";
import { bookRootOf, fetchBook, type BookPage } from "./book";
import { contentScore } from "./pick";
import { CANDIDATE_MIN_SCORE } from "../find/score";
import { districtCdsOf } from "../directory/parse";
import { pageKey } from "../find/crawl";
import type { CandidateLine } from "../find/run";
import { targetKey } from "../find/targets";
import { PoliteClient, sha256, type HttpResult } from "../lib/http";
import { argValue, log, readJsonl, writeFileAtomic } from "../lib/log";
import { dataDir, paths } from "../lib/paths";
import { MIN_DOC_CHARS, PART_CHARS, extractDocx, extractHtml, extractPdf, guessLang, splitParts, textStatusOf, type Extracted } from "../text/extract";
import { detectSchoolYear, fileNameOf } from "./year";

/** Files kept per site (they become doc-links). */
export const TOP_N = 3;
/** Files downloaded per site, so picking can look at their titles and first pages. */
export const FETCH_POOL = 6;
type Kind = Doc["kind"];

export type FetchTarget = {
  scope: "school" | "district";
  cds: string[];
  districtCds: string;
  site: string;
  /** The link's score on that site (the best one, for a book). */
  score?: number;
};

export type FetchItem = {
  url: string; // the link as found (what the site shows people); for a book, the book's root path
  kind: CandidateLine["kind"];
  text: string;
  targets: FetchTarget[];
  /** A multi-page web handbook: every candidate page under root becomes one document. */
  book?: { root: string; seeds: string[] };
};

export type LedgerEntry = {
  url: string;
  downloadUrl: string;
  at: string;
  ok: boolean;
  reason: string | null;
  detail: string | null;
  doc: Doc | null;
  /** Every school/district site this URL was chosen for (older ledger lines may lack it). */
  targets?: FetchTarget[];
  /** true when this line is a joined multi-page handbook (url = the book's root). */
  book?: boolean;
  /** BOOK_FORMAT the book was built with; older books are rebuilt (from the cache) on the next run. */
  bookFormat?: number;
};

/** Bump when the way books are joined changes (2: pages in path order when a table of contents is missing). */
export const BOOK_FORMAT = 4; // 3: long web pages split into parts; title from the handbook's path

/** Ledger lines are per URL, and per "book or not": a page fetched alone and the book it starts are different. */
export const ledgerKey = (e: { url: string; book?: unknown }): string => `${e.book ? "book " : ""}${e.url}`;

export type DocLink = { docId: string; scope: "school" | "district"; cds: string[]; districtCds: string; site: string; url: string };

const ledgerFile = () => path.join(dataDir(), "raw", "fetch-ledger.jsonl");
const linksFile = () => path.join(dataDir(), "raw", "doc-links.jsonl");

/** Reasons that won't change on a rerun. Network errors and timeouts are tried again next time. */
const PERMANENT = new Set(["robots", "http", "blocked", "too_large", "bad_url", "not_a_document", "redirects"]);

/**
 * The top FETCH_POOL candidates of every site, one item per distinct URL (a URL can serve several sites).
 * Web pages under one handbook path ("…/student-handbook/chapter-5…") are one slot: a book.
 */
export function chooseFetchList(lines: CandidateLine[]): FetchItem[] {
  const bySite = new Map<string, CandidateLine[]>();
  for (const l of lines) {
    const key = targetKey(l, l.site);
    bySite.set(key, [...(bySite.get(key) ?? []), l]);
  }
  const items = new Map<string, FetchItem>();
  for (const siteLines of bySite.values()) {
    const slots = new Map<string, CandidateLine[]>();
    for (const l of [...siteLines].sort((a, b) => a.rank - b.rank)) {
      const root = l.kind === "html" ? bookRootOf(l.url) : null;
      // A web page found as "/x" and "/x/" (or with a query) is one page: fetch it once.
      const key = root ? `book ${pageKey(root)}` : l.kind === "html" ? `html ${pageKey(l.url)}` : l.url;
      if (!slots.has(key) && slots.size >= FETCH_POOL) continue;
      slots.set(key, [...(slots.get(key) ?? []), l]);
    }
    for (const [key, group] of slots) {
      const l = group[0];
      const target: FetchTarget = { scope: l.scope, cds: l.cds, districtCds: l.districtCds, site: l.site, score: Math.max(...group.map((g) => g.score)) };
      const root = key.startsWith("book ") ? bookRootOf(l.url) : null;
      const prev = items.get(key);
      if (prev) {
        prev.targets.push(target);
        if (prev.book) prev.book.seeds = [...new Set([...prev.book.seeds, ...group.map((g) => g.url)])];
      } else if (root) {
        items.set(key, { url: root, kind: "html", text: l.text, targets: [target], book: { root, seeds: group.map((g) => g.url) } });
      } else {
        items.set(key, { url: l.url, kind: l.kind, text: l.text, targets: [target] });
      }
    }
  }
  return [...items.values()];
}

/** Where to actually download from. Google Docs: the PDF export link (keeps real page numbers). */
export function downloadUrlOf(url: string, kind: string): string {
  if (kind === "gdoc") {
    const id = url.match(/\/document\/d\/([\w-]+)/)?.[1];
    if (id) return `https://docs.google.com/document/d/${id}/export?format=pdf`;
  }
  if (kind === "gdrive") {
    const id = url.match(/\/file\/d\/([\w-]+)/)?.[1];
    if (id) return `https://drive.google.com/uc?export=download&id=${id}`; // robots.txt disallows /uc → recorded as robots
  }
  return url;
}

/** What the bytes really are (a ".pdf" link can return a login page). */
export function sniffKind(body: Buffer, contentType: string): Kind | null {
  if (body.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (body.subarray(0, 2).toString("latin1") === "PK" && !contentType.includes("zip")) return "docx";
  if (contentType.includes("html") || /^\s*<(!doctype|html)/i.test(body.subarray(0, 200).toString("utf8"))) return "html";
  return null;
}

const EXT: Record<Kind, string> = { pdf: "pdf", docx: "docx", html: "html", gdoc: "pdf" };

async function read(kind: Kind, body: Buffer): Promise<Extracted> {
  if (kind === "pdf" || kind === "gdoc") return extractPdf(body);
  if (kind === "docx") return extractDocx(body);
  return extractHtml(body);
}

function docFor(item: FetchItem, id: string, now: Date, fields: Pick<Doc, "url" | "title" | "schoolYear" | "kind" | "pages" | "textStatus" | "lang">): Doc {
  const first = item.targets[0];
  return DocSchema.parse({
    id,
    cds: first.scope === "school" ? (first.cds[0] ?? null) : null,
    districtCds: first.districtCds,
    scope: first.scope,
    fetchedAt: now.toISOString(),
    ...fields,
  });
}

/** A whole multi-page web handbook → one document, one page per web page. Never throws. */
export async function fetchBookItem(client: PoliteClient, item: FetchItem & { book: NonNullable<FetchItem["book"]> }, now: Date): Promise<LedgerEntry> {
  const base = { url: item.url, downloadUrl: item.url, at: now.toISOString(), targets: item.targets, book: true, bookFormat: BOOK_FORMAT };
  const { pages: webPages, firstFailure, fetched } = await fetchBook(client, item.book.root, item.book.seeds);
  const pages = splitLongPages(webPages);
  if (pages.length === 0) {
    const reason = firstFailure && !firstFailure.ok ? firstFailure.reason : "not_a_document";
    const detail = firstFailure && !firstFailure.ok ? firstFailure.detail : `no readable pages in ${fetched} tried`;
    return { ...base, ok: false, reason, detail, doc: null };
  }
  const body = Buffer.from(JSON.stringify(pages.map((p) => ({ url: p.url, text: p.text }))));
  const id = sha256(body).slice(0, 16);
  writeBookFiles(id, pages);
  const texts = pages.map((p, i) => ({ page: i + 1, text: p.text }));
  const rootPage = webPages.find((p) => pageKey(p.url) === pageKey(item.book.root));
  // The root can redirect elsewhere (a replaced handbook): then the handbook's own path names it.
  const title = rootPage?.title || nameFromPath(item.book.root) || item.text;
  const doc = docFor(item, id, now, {
    url: rootPage?.url ?? pages[0].url,
    title: title.slice(0, 200),
    schoolYear: detectSchoolYear("", `${item.text} ${title}`, texts.slice(0, 2).map((p) => p.text).join("\n")),
    kind: "html",
    pages: pages.length,
    textStatus: textStatusOf(texts),
    lang: guessLang(texts),
  });
  return { ...base, ok: true, reason: null, detail: `${webPages.length} web pages (${pages.length} pages) of ${fetched} fetched`, doc };
}

/** A very long web page becomes several pages ("parts"), like a single HTML handbook does. */
export function splitLongPages(pages: BookPage[]): BookPage[] {
  return pages.flatMap((p) => {
    if (p.text.length <= PART_CHARS * 1.5) return [p];
    const parts = splitParts(p.text);
    return parts.map((part, i) => ({ ...p, title: `${p.title} (part ${i + 1} of ${parts.length})`, text: part.text }));
  });
}

/** "https://x.org/services/student-family-handbook" → "Student Family Handbook". */
export function nameFromPath(url: string): string {
  try {
    const seg = decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() ?? "");
    return seg.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
  } catch {
    return "";
  }
}

/** raw/<id>.html (all pages, for people), raw/<id>.pages.json (page → web address), text/<id>.jsonl. */
function writeBookFiles(id: string, pages: BookPage[]): void {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const rawFile = path.join(paths.raw(), `${id}.html`);
  if (!fs.existsSync(rawFile)) {
    const html = pages.map((p, i) => `<section data-page="${i + 1}" data-url="${esc(p.url)}"><h1>${esc(p.title)}</h1><pre>${esc(p.text)}</pre></section>`).join("\n");
    writeFileAtomic(rawFile, `<!doctype html><meta charset="utf-8">\n${html}\n`);
  }
  const mapFile = path.join(paths.raw(), `${id}.pages.json`);
  if (!fs.existsSync(mapFile)) writeFileAtomic(mapFile, `${JSON.stringify(pages.map((p, i) => ({ page: i + 1, url: p.url, title: p.title })))}\n`);
  const textFile = path.join(paths.text(), `${id}.jsonl`);
  if (!fs.existsSync(textFile)) writeFileAtomic(textFile, pages.map((p, i) => JSON.stringify({ page: i + 1, text: p.text })).join("\n") + "\n");
}

/** Downloads one item and reads it. Never throws. */
export async function fetchItem(client: PoliteClient, item: FetchItem, now: Date): Promise<LedgerEntry> {
  if (item.book) return fetchBookItem(client, { ...item, book: item.book }, now);
  const downloadUrl = downloadUrlOf(item.url, item.kind);
  const base = { url: item.url, downloadUrl, at: now.toISOString(), targets: item.targets };
  const r: HttpResult = await client.get(downloadUrl);
  if (!r.ok) return { ...base, ok: false, reason: r.reason, detail: r.detail, doc: null };

  const sniffed = sniffKind(r.body, r.contentType);
  const expectsFile = item.kind !== "html";
  if (!sniffed || (expectsFile && sniffed === "html")) {
    return { ...base, ok: false, reason: "not_a_document", detail: `got ${r.contentType || "unknown"}`, doc: null };
  }
  const kind: Kind = item.kind === "gdoc" && sniffed === "pdf" ? "gdoc" : sniffed;
  const id = sha256(r.body).slice(0, 16);
  const rawFile = path.join(paths.raw(), `${id}.${EXT[kind]}`);
  if (!fs.existsSync(rawFile)) writeFileAtomic(rawFile, r.body);

  const textFile = path.join(paths.text(), `${id}.jsonl`);
  const extracted = await read(kind, r.body);
  if (extracted.pages.length > 0 && !fs.existsSync(textFile)) {
    writeFileAtomic(textFile, extracted.pages.map((p) => JSON.stringify(p)).join("\n") + "\n");
  }
  const firstTwo = extracted.pages.slice(0, 2).map((p) => p.text).join("\n");
  const title = (extracted.title || item.text || fileNameOf(item.url)).slice(0, 200);
  const doc = docFor(item, id, now, {
    url: item.url,
    title,
    schoolYear: detectSchoolYear(fileNameOf(item.url), `${item.text} ${extracted.title}`, firstTwo),
    kind,
    pages: extracted.pages.length,
    textStatus: extracted.textStatus,
    lang: guessLang(extracted.pages),
  });
  return { ...base, ok: true, reason: extracted.detail ? "read_problem" : null, detail: extracted.detail, doc };
}

/** Latest ledger entry per ledgerKey (URL, or "book " + root). */
export function latestByUrl(entries: LedgerEntry[]): Map<string, LedgerEntry> {
  const m = new Map<string, LedgerEntry>();
  for (const e of entries) m.set(ledgerKey(e), e);
  return m;
}

/** How many times a downloaded file may fail to read before we stop trying (retries come from the cache). */
const MAX_READ_TRIES = 2;

export function isFinished(e: LedgerEntry | undefined, readTries = 1): boolean {
  if (!e) return false;
  if (e.book && e.bookFormat !== BOOK_FORMAT) return false;
  if (e.ok) return e.reason !== "read_problem" || readTries >= MAX_READ_TRIES;
  return e.reason != null && PERMANENT.has(e.reason);
}

type PoolEntry = { doc: Doc; url: string; target: FetchTarget; score: number; reasons: string[] };

export type DocText = { firstPages: string; chars: number };

/** First two pages and total length of a stored document's text (for picking). */
function docTextOf(docId: string): DocText {
  const file = path.join(paths.text(), `${docId}.jsonl`);
  if (!fs.existsSync(file)) return { firstPages: "", chars: 0 };
  const pages = readJsonl<{ page: number; text: string }>(file);
  return { firstPages: pages.slice(0, 2).map((p) => p.text).join("\n"), chars: pages.reduce((n, p) => n + p.text.length, 0) };
}

/** Text we can't use: a failed read, or a web page / Word file with almost no text (read before that rule existed). */
const unusable = (d: Doc, t: DocText): boolean => d.textStatus === "failed" || (d.kind !== "pdf" && d.kind !== "gdoc" && t.chars < MIN_DOC_CHARS);

/**
 * Picks up to TOP_N documents per site by link score + content score, dropping files that score below
 * CANDIDATE_MIN_SCORE once their content is seen (forms, logs, minutes …).
 * Sites in this run use this run's items; sites not in this run (other counties) keep what the ledger says.
 */
export function pickDocs(items: FetchItem[], ledger: LedgerEntry[], readText: (id: string) => DocText = docTextOf): PoolEntry[] {
  const latest = latestByUrl(ledger);
  const groupKey = (t: FetchTarget) => `${targetKey(t, t.site)} ${t.cds.join(",")}`;
  const inRun = new Set(items.flatMap((i) => i.targets.map(groupKey)));
  const content = new Map<string, ReturnType<typeof contentScore> | null>();
  const scoreOf = (d: Doc) => {
    if (!content.has(d.id)) {
      const t = readText(d.id);
      content.set(d.id, unusable(d, t) ? null : contentScore(d.title, t.firstPages));
    }
    return content.get(d.id)!;
  };
  const pools = new Map<string, PoolEntry[]>();
  const add = (e: LedgerEntry, t: FetchTarget) => {
    if (!e.ok || !e.doc) return;
    const c = scoreOf(e.doc);
    if (!c) return;
    const entry = { doc: e.doc, url: e.url, target: t, score: (t.score ?? CANDIDATE_MIN_SCORE) + c.score, reasons: c.reasons };
    pools.set(groupKey(t), [...(pools.get(groupKey(t)) ?? []), entry]);
  };
  for (const i of items) {
    const e = latest.get(ledgerKey(i));
    if (e) for (const t of i.targets) add(e, t);
  }
  for (const e of latest.values()) for (const t of e.targets ?? []) if (!inRun.has(groupKey(t))) add(e, t);

  const picked: PoolEntry[] = [];
  for (const pool of pools.values()) {
    const ids = new Set<string>();
    for (const p of [...pool].sort((a, b) => b.score - a.score)) {
      if (ids.size >= TOP_N || ids.has(p.doc.id) || p.score < CANDIDATE_MIN_SCORE) continue;
      ids.add(p.doc.id);
      picked.push(p);
    }
  }
  return picked;
}

/**
 * documents.jsonl: APPEND ONLY (the engine lane reads it while we run) — new picked documents, and new versions
 * of records whose details changed, are added at the end; nothing is rewritten or reordered. Last line per id wins. doc-links.jsonl (ours) is rebuilt: it is the list of picks.
 * candidates.jsonl lines get picked / contentScore / contentReasons.
 */
export function writeOutputs(items: FetchItem[]): { docs: Doc[]; links: DocLink[]; appended: number } {
  const picked = pickDocs(items, readJsonl<LedgerEntry>(ledgerFile()));
  const links: DocLink[] = [];
  const seen = new Set<string>();
  for (const p of picked) {
    const key = `${p.doc.id} ${targetKey(p.target, p.target.site)} ${p.target.cds.join(",")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const t = p.target;
    links.push({ docId: p.doc.id, scope: t.scope, cds: t.cds, districtCds: t.districtCds, site: t.site, url: p.url });
  }
  // Links made by hand (--url) are kept from earlier runs.
  for (const l of readJsonl<DocLink>(linksFile())) {
    const key = `${l.docId} ${targetKey(l, l.site)} ${l.cds.join(",")}`;
    if (l.site === "manual" && !seen.has(key)) {
      seen.add(key);
      links.push(l);
    }
  }
  const existing = readJsonl<Doc>(paths.documents());
  // The engine keeps the LAST line per id, so a changed record is appended again (never rewritten in place).
  const sameRecord = (a: Doc, b: Doc) => JSON.stringify({ ...a, fetchedAt: "" }) === JSON.stringify({ ...b, fetchedAt: "" });
  const lastById = new Map(existing.map((d) => [d.id, d]));
  const manualIds = new Set(links.filter((l) => l.site === "manual").map((l) => l.docId));
  const latest = latestByUrl(readJsonl<LedgerEntry>(ledgerFile()));
  const manualDocs = [...latest.values()].flatMap((e) => (e.ok && e.doc && manualIds.has(e.doc.id) ? [e.doc] : []));
  const fresh = new Map<string, Doc>();
  for (const d of [...picked.map((p) => p.doc), ...manualDocs]) {
    const last = lastById.get(d.id);
    if (!fresh.has(d.id) && (!last || !sameRecord(last, d))) fresh.set(d.id, d);
  }
  if (fresh.size > 0) fs.appendFileSync(paths.documents(), [...fresh.values()].map((d) => `${JSON.stringify(d)}\n`).join(""));
  writeFileAtomic(linksFile(), links.map((l) => JSON.stringify(l)).join("\n") + (links.length ? "\n" : ""));
  annotateCandidates(items, picked);
  return { docs: [...new Map([...existing, ...fresh.values()].map((d) => [d.id, d])).values()], links, appended: fresh.size };
}

/** Writes the picking result next to each candidate, so candidates.jsonl explains what was kept and why. */
function annotateCandidates(items: FetchItem[], picked: PoolEntry[]): void {
  const lines = readJsonl<CandidateLine>(paths.candidates());
  if (lines.length === 0) return;
  const latest = latestByUrl(readJsonl<LedgerEntry>(ledgerFile()));
  const itemOf = new Map<string, FetchItem>();
  for (const i of items) for (const u of i.book ? i.book.seeds : [i.url]) itemOf.set(u, i);
  const pickedKeys = new Set(picked.map((p) => `${p.doc.id} ${targetKey(p.target, p.target.site)}`));
  const out = lines.map((l) => {
    const item = itemOf.get(l.url);
    const e = item ? latest.get(ledgerKey(item)) : undefined;
    if (!item || !e?.doc) return { ...l, picked: false, contentScore: null, contentReasons: [] as string[], bookRoot: item?.book?.root ?? null };
    const t = docTextOf(e.doc.id);
    const c = unusable(e.doc, t) ? { score: null, reasons: ["almost no text"] } : contentScore(e.doc.title, t.firstPages);
    return { ...l, picked: pickedKeys.has(`${e.doc.id} ${targetKey(l, l.site)}`), contentScore: c.score, contentReasons: c.reasons, bookRoot: item.book?.root ?? null };
  });
  writeFileAtomic(paths.candidates(), out.map((l) => JSON.stringify(l)).join("\n") + "\n");
}

export async function fetchAll(
  items: FetchItem[],
  workers = 6,
  client: PoliteClient = new PoliteClient({ cacheDir: paths.httpCache() }),
): Promise<{ downloaded: number; skipped: number }> {
  fs.mkdirSync(path.dirname(ledgerFile()), { recursive: true });
  const ledger = readJsonl<LedgerEntry>(ledgerFile());
  const latest = latestByUrl(ledger);
  const readTries = new Map<string, number>();
  for (const e of ledger) if (e.reason === "read_problem") readTries.set(ledgerKey(e), (readTries.get(ledgerKey(e)) ?? 0) + 1);
  const todo = items.filter((i) => !isFinished(latest.get(ledgerKey(i)), readTries.get(ledgerKey(i)) ?? 0));
  log(`fetch start: ${items.length} files chosen, ${items.length - todo.length} already done, ${todo.length} to try`);
  const queue = [...todo];
  let n = 0;
  await Promise.all(
    Array.from({ length: Math.min(workers, queue.length) }, async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        const e = await fetchItem(client, item, new Date());
        fs.appendFileSync(ledgerFile(), `${JSON.stringify(e)}\n`);
        n += 1;
        const what = e.doc ? `${e.doc.kind} ${e.doc.pages}p ${e.doc.textStatus} ${e.doc.schoolYear ?? "year?"} ${e.doc.id}` : `${e.reason}: ${e.detail}`;
        log(`fetch ${e.ok ? "ok  " : "FAIL"} ${what}  ${item.url}`);
        if (n % 25 === 0) log(`fetch progress ${n}/${todo.length}`);
      }
    }),
  );
  log(`fetch done: ${client.networkRequests} network requests this run`);
  return { downloaded: client.networkRequests, skipped: items.length - todo.length };
}

async function main(): Promise<void> {
  fs.mkdirSync(path.join(dataDir(), "raw"), { recursive: true });
  const manualUrl = argValue("--url");
  if (manualUrl) {
    const cds = argValue("--cds");
    const kind = /docs\.google\.com\/document/.test(manualUrl) ? "gdoc" : /\.docx(\?|$)/i.test(manualUrl) ? "docx" : /\.pdf(\?|$)/i.test(manualUrl) ? "pdf" : "html";
    const item: FetchItem = {
      url: manualUrl,
      kind,
      text: "",
      targets: [{ scope: "school", cds: cds ? [cds] : [], districtCds: cds ? districtCdsOf(cds) : "manual", site: "manual" }],
    };
    const client = new PoliteClient({ cacheDir: paths.httpCache() });
    const e = await fetchItem(client, item, new Date());
    fs.appendFileSync(ledgerFile(), `${JSON.stringify(e)}\n`);
    if (e.doc) fs.appendFileSync(linksFile(), `${JSON.stringify({ docId: e.doc.id, ...item.targets[0], url: manualUrl })}\n`);
    log(`fetch manual ${e.ok ? "ok" : "FAIL"} ${JSON.stringify(e.doc ?? { reason: e.reason, detail: e.detail })}`);
    writeOutputs(chooseFetchList(readJsonl<CandidateLine>(paths.candidates())));
    return;
  }
  const items = chooseFetchList(readJsonl<CandidateLine>(paths.candidates()));
  await fetchAll(items, Number(argValue("--workers") ?? "6"));
  const { docs, links, appended } = writeOutputs(items);
  const by = (s: string) => docs.filter((d) => d.textStatus === s).length;
  log(`fetch summary: ${docs.length} documents (ok ${by("ok")}, scanned ${by("scanned")}, failed ${by("failed")}), ${links.length} links, ${appended} new in documents.jsonl`);
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err: unknown) => {
    log(`fetch failed: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
    process.exit(1);
  });
}
