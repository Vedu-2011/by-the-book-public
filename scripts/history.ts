// Time machine for every finding (docs/HISTORY.md). No AI calls. Safe to stop and start again: every Archive answer
// is cached on disk and never asked twice, and each step saves as it goes.
//   tsx scripts/history.ts cdx     — one exact-link lookup per handbook → $DATA_DIR/history/cdx.json
//   tsx scripts/history.ts check   — read the ≤5 picked copies per row → $DATA_DIR/history/checks.json
//   tsx scripts/history.ts build   — public-data/live/history/<row>.json + index.json
//   tsx scripts/history.ts all     — the three in order
//   tsx scripts/history.ts spot N  — print the first N handbooks' rows to check by hand against the Archive's pages
import fs from "node:fs";
import path from "node:path";
import { cdxQueryUrl, parseCdx, rawCopyUrl, viewCopyUrl, type Snapshot } from "@/engine/archive/cdx";
import { mentionsTopic, quoteInPages } from "@/engine/archive/match";
import { HistoryIndexSchema, HistorySchema, type History, type HistoryCopy, type HistoryIndex, type HistoryMark } from "@/lib/schema";
import { dayOf, pickCopies, verdictOf } from "@/pipeline/history/pick";
import { buildTargets, type HistoryTarget } from "@/pipeline/history/targets";
import { dataDir, REPO_ROOT } from "@/pipeline/lib/paths";
import { ArchiveClient } from "./archive/fetch";
import { readCopy, type CopyText } from "./archive/read-copy";

type LinkCdx = { linkKey: string; link: string; ok: boolean; detail: string | null; snapshots: Snapshot[] };
type CdxFile = { generatedAt: string; links: Record<string, LinkCdx> };
type RowCheck = { copies: HistoryCopy[]; copiesSaved: number; linkUsed: string; otherLink: boolean };
type ChecksFile = { generatedAt: string; rows: Record<string, RowCheck> };

const dir = (): string => path.join(dataDir(), "history");
const files = {
  cdx: () => path.join(dir(), "cdx.json"),
  checks: () => path.join(dir(), "checks.json"),
  log: () => path.join(dir(), "run.log"),
  // shared with scripts/archive: the same Archive answers are never fetched twice
  cache: () => path.join(dataDir(), "archive", "cache"),
  out: () => path.join(REPO_ROOT, "public-data", "live", "history"),
};

function log(line: string): void {
  process.stdout.write(`${line}\n`);
  fs.mkdirSync(dir(), { recursive: true });
  fs.appendFileSync(files.log(), `${new Date().toISOString()} ${line}\n`);
}
function readJson<T>(p: string, fallback: T): T {
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as T) : fallback;
}
function writeJson(p: string, value: unknown): void {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(`${p}.tmp`, `${JSON.stringify(value, null, 2)}\n`);
  fs.renameSync(`${p}.tmp`, p);
}

/** One link per handbook (the first spelling seen). */
function handbookLinks(targets: readonly HistoryTarget[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const t of targets) if (!m.has(t.linkKey)) m.set(t.linkKey, t.sourceUrl);
  return m;
}

async function cdx(client: ArchiveClient, targets: readonly HistoryTarget[]): Promise<void> {
  const links = handbookLinks(targets);
  const state = readJson<CdxFile>(files.cdx(), { generatedAt: "", links: {} });
  const todo = [...links].filter(([k]) => !state.links[k]?.ok);
  log(`cdx: ${links.size} handbooks, ${links.size - todo.length} already done, ${todo.length} to ask`);
  for (const [i, [linkKey, link]] of todo.entries()) {
    const r = await client.get(cdxQueryUrl(link));
    let entry: LinkCdx = { linkKey, link, ok: false, detail: r.ok ? null : r.detail, snapshots: [] };
    if (r.ok) {
      try {
        entry = { ...entry, ok: true, snapshots: parseCdx(r.body.toString("utf8")) };
      } catch (err: unknown) {
        entry = { ...entry, detail: err instanceof Error ? err.message : String(err) };
      }
    }
    state.links[linkKey] = entry;
    state.generatedAt = new Date().toISOString();
    writeJson(files.cdx(), state);
    log(`  [${i + 1}/${todo.length}] ${entry.ok ? `${entry.snapshots.length} copies` : `ERROR ${entry.detail}`} ${link}`);
  }
  log(`cdx: done, ${client.networkRequests} network requests`);
}

/** Download (or take from the cache) and read one saved copy. */
async function readSnapshot(client: ArchiveClient, snap: Snapshot): Promise<CopyText> {
  const r = await client.get(rawCopyUrl(snap));
  return r.ok ? readCopy(r.body, r.contentType) : { pages: [], readable: false, detail: r.detail };
}

function markOf(t: HistoryTarget, read: CopyText): { mark: HistoryMark; note: string | null } {
  if (!read.readable) return { mark: "could not read", note: read.detail };
  if (t.topicTerms.length && !mentionsTopic(read.pages, t.topicTerms))
    return { mark: "could not read", note: `never mentions "${t.topicTerms.join(", ")}": a link page or a different file, not the handbook text` };
  return quoteInPages(t.quote, read.pages) ? { mark: "present", note: null } : { mark: "not present", note: null };
}

type LinkResult = { copies: HistoryCopy[]; copiesSaved: number };

/** Saved-copy text, kept for the last few copies so rows of the same handbook don't re-read the same file. */
const MEMO_SIZE = 12;
const memo = new Map<string, CopyText>();
async function readMemo(client: ArchiveClient, snap: Snapshot): Promise<CopyText> {
  const key = rawCopyUrl(snap);
  const have = memo.get(key);
  if (have) return have;
  const read = await readSnapshot(client, snap);
  memo.set(key, read);
  if (memo.size > MEMO_SIZE) memo.delete(memo.keys().next().value as string);
  return read;
}

async function checkLink(client: ArchiveClient, t: HistoryTarget, snaps: readonly Snapshot[]): Promise<LinkResult> {
  const copies: HistoryCopy[] = [];
  for (const { snapshot, picks } of pickCopies(snaps, t.lawStart)) {
    const { mark, note } = markOf(t, await readMemo(client, snapshot));
    copies.push({ date: dayOf(snapshot.timestamp), timestamp: snapshot.timestamp, archiveUrl: viewCopyUrl(snapshot), picks, mark, note });
  }
  return { copies, copiesSaved: snaps.length };
}

const anyReadable = (r: LinkResult): boolean => r.copies.some((c) => c.mark !== "could not read");

async function check(client: ArchiveClient, targets: readonly HistoryTarget[]): Promise<void> {
  const cdxState = readJson<CdxFile>(files.cdx(), { generatedAt: "", links: {} });
  const failed = [...handbookLinks(targets).keys()].filter((k) => !cdxState.links[k]?.ok);
  if (failed.length) throw new Error(`${failed.length} handbook lookups missing or failed — run the cdx step again first`);
  const state = readJson<ChecksFile>(files.checks(), { generatedAt: "", rows: {} });
  // same handbook next to each other, so its copies are read once (memo)
  const todo = targets.filter((t) => !state.rows[t.id]).sort((a, b) => a.linkKey.localeCompare(b.linkKey));
  log(`check: ${targets.length} rows, ${targets.length - todo.length} already done, ${todo.length} to check`);
  for (const [i, t] of todo.entries()) {
    let result = await checkLink(client, t, cdxState.links[t.linkKey].snapshots);
    let linkUsed = t.sourceUrl;
    // The row's own link has no readable copy: try the same school's other published handbook links, in order.
    if (!anyReadable(result)) {
      for (const o of t.otherLinks) {
        const snaps = cdxState.links[o.linkKey]?.snapshots ?? [];
        if (snaps.length === 0) continue;
        const other = await checkLink(client, t, snaps);
        if (anyReadable(other)) {
          result = other;
          linkUsed = o.sourceUrl;
          break;
        }
      }
    }
    state.rows[t.id] = { ...result, linkUsed, otherLink: linkUsed !== t.sourceUrl };
    state.generatedAt = new Date().toISOString();
    writeJson(files.checks(), state);
    const marks = result.copies.map((c) => c.mark[0]).join("") || "no copies";
    log(`  [${i + 1}/${todo.length}] ${result.copiesSaved} saved · ${marks}${linkUsed !== t.sourceUrl ? " (other link)" : ""} · ${t.id}`);
  }
  log(`check: done, ${client.networkRequests} network requests`);
}

function build(targets: readonly HistoryTarget[]): HistoryIndex {
  const checks = readJson<ChecksFile>(files.checks(), { generatedAt: "", rows: {} });
  const missing = targets.filter((t) => !checks.rows[t.id]);
  if (missing.length) throw new Error(`${missing.length} rows not checked yet — run the check step first`);
  const out = files.out();
  fs.rmSync(out, { recursive: true, force: true }); // this folder is ours alone; rebuilt whole every time
  fs.mkdirSync(out, { recursive: true });
  const checkedAt = checks.generatedAt;
  const histories = targets.map((t) => {
    const c = checks.rows[t.id];
    const h: History = HistorySchema.parse({
      id: t.id, kind: t.kind, state: t.state, ruleId: t.ruleId, docId: t.docId, sourceUrl: t.sourceUrl, page: t.page, quote: t.quote,
      lawStart: t.lawStart, findingIds: t.findingIds, cds: t.cds, linkUsed: c.linkUsed, otherLink: c.otherLink,
      copiesSaved: c.copiesSaved, copies: c.copies,
      ...verdictOf(c.copies, t.lawStart), checkedAt,
    });
    writeJson(path.join(out, t.file), h);
    return { t, h };
  });
  const rows: HistoryIndex["rows"] = histories.map(({ t, h }) => ({
    file: t.file, id: h.id, kind: h.kind, state: h.state, ruleId: h.ruleId, docId: h.docId, cds: h.cds, findingIds: h.findingIds,
    linkUsed: h.linkUsed, otherLink: h.otherLink, copiesSaved: h.copiesSaved, checked: h.copies.length, firstSeen: h.firstSeen, lastSeen: h.lastSeen,
    thereBeforeLaw: h.thereBeforeLaw, newestCopy: h.newestCopy, removedInLaterCopy: h.removedInLaterCopy,
  }));
  const withCopy = histories.filter(({ h }) => h.copiesSaved > 0);
  const index: HistoryIndex = HistoryIndexSchema.parse({
    generatedAt: checkedAt,
    counts: {
      rows: rows.length,
      handbooks: new Set(targets.map((t) => t.linkKey)).size,
      handbooksWithCopies: new Set(withCopy.map(({ h }) => h.linkUsed)).size,
      rowsWithHistory: withCopy.length,
      rowsWithNoCopy: rows.length - withCopy.length,
      rowsFromOtherLink: histories.filter(({ h }) => h.otherLink).length,
      rowsAllUnreadable: withCopy.filter(({ h }) => h.copies.every((c) => c.mark === "could not read")).length,
      presentBeforeLaw: rows.filter((r) => r.thereBeforeLaw === "yes").length,
      stillInNewest: rows.filter((r) => r.newestCopy === "present").length,
      removedInLaterCopy: rows.filter((r) => r.removedInLaterCopy).length,
      findingsCovered: rows.reduce((n, r) => n + r.findingIds.length, 0),
      findingsWithNoCopy: rows.filter((r) => r.copiesSaved === 0).reduce((n, r) => n + r.findingIds.length, 0),
    },
    rows,
  });
  writeJson(path.join(out, "index.json"), index);
  log(`build: ${JSON.stringify(index.counts)}`);
  return index;
}

function spot(targets: readonly HistoryTarget[], n: number): void {
  const checks = readJson<ChecksFile>(files.checks(), { generatedAt: "", rows: {} });
  const cdxState = readJson<CdxFile>(files.cdx(), { generatedAt: "", links: {} });
  const links = [...handbookLinks(targets).keys()].filter((k) => (cdxState.links[k]?.snapshots.length ?? 0) > 0).slice(0, n);
  for (const k of links) {
    process.stdout.write(`\n${cdxState.links[k].link} — ${cdxState.links[k].snapshots.length} saved\n`);
    for (const t of targets.filter((x) => x.linkKey === k)) {
      process.stdout.write(`  ${t.id} law ${t.lawStart} "${t.quote.slice(0, 70)}…"\n`);
      for (const c of checks.rows[t.id]?.copies ?? [])
        process.stdout.write(`    ${c.date} ${c.mark.padEnd(14)} ${c.picks.join(",")} ${c.archiveUrl}${c.note ? ` (${c.note})` : ""}\n`);
    }
  }
}

async function main(): Promise<void> {
  const [step, arg] = process.argv.slice(2);
  const targets = buildTargets(REPO_ROOT);
  const client = new ArchiveClient(files.cache(), log);
  if (step === "cdx") await cdx(client, targets);
  else if (step === "check") await check(client, targets);
  else if (step === "build") build(targets);
  else if (step === "all") {
    await cdx(client, targets);
    await check(client, targets);
    build(targets);
  } else if (step === "spot") spot(targets, Number(arg ?? 20));
  else throw new Error("Usage: tsx scripts/history.ts cdx|check|build|all|spot [N]");
}

main().catch((err: unknown) => {
  log(`FAILED: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
  process.exitCode = 1;
});
