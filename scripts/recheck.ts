// Re-check every handbook that has a CLEAR finding: download the same link again (robots.txt, 1 request/second per
// site, a fresh cache so nothing comes from yesterday's copy), compare the words, and decide each finding.
// Usage: npx tsx scripts/recheck.ts [--mode replay|live] [--workers 6] [--doc-ids a,b]
//   live mode needs ANTHROPIC_API_KEY + AI_BUDGET_USD (the TOTAL ledger cap, as for run-engine) and the PAID-API LOCK.
// Writes: DATA_DIR/recheck/state.json (RecheckState) · DATA_DIR/recheck/links.jsonl (new versions) ·
//         new versions' Doc lines appended to DATA_DIR/documents.jsonl · their text in DATA_DIR/text/.
// Rules (engine/recheck.ts): unchanged → lastChecked only · changed → engine on the new version, then per finding
// still-there / fixed / replaced · newer school year → a NEW document beside the old one, never a fix ·
// 404/410 → sourceMissing, never a fix · any other failure → nothing changes.
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DocSchema, FindingSchema, PassageSchema, RecheckStateSchema, type Doc, type Passage, type RecheckDoc, type RecheckFinding, type RecheckState } from "@/lib/schema";
import { readCurrentDocLinks, readRecheckLinks, type CurrentDocLink } from "@/engine/current-picks";
import { isLikelyHandbook } from "@/engine/handbook";
import { classifyDownload, decideFinding, isGoneStatus, type DownloadOutcome } from "@/engine/recheck";

const DEFAULT_DATA_DIR = "data";

export type LedgerLine = {
  url: string;
  downloadUrl: string;
  ok: boolean;
  doc: Doc | null;
  targets?: { scope: "school" | "district"; cds: string[]; districtCds: string; site: string }[];
  book?: boolean;
};
/** Downloads one old file again and reads it. Injected so tests never touch the network. */
export type Downloader = (oldDoc: Doc, ledger: LedgerLine | null, links: CurrentDocLink[]) => Promise<DownloadOutcome>;
export type EngineRunner = (docIds: string[]) => Promise<void>;
export type RecheckOptions = { dataDir: string; now: string; download: Downloader; runEngine: EngineRunner; docIds?: string[]; workers?: number };
export type RecheckSummary = { counts: Record<RecheckDoc["outcome"], number>; findings: Record<RecheckFinding["outcome"], number>; docIds: string[]; costUsd: number };
type FreshVersion = { oldDoc: Doc; newDoc: Doc; pages: Passage[]; replaces: boolean };

async function readJsonl<T>(path: string): Promise<T[]> {
  try { return (await readFile(path, "utf8")).split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
}

export async function readState(dataDir: string): Promise<RecheckState> {
  try { return RecheckStateSchema.parse(JSON.parse(await readFile(join(dataDir, "recheck/state.json"), "utf8"))); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return { docs: {}, findings: {}, runs: [] }; throw error; }
}

export async function readPages(dataDir: string, docId: string): Promise<Passage[]> {
  return (await readJsonl<{ page: number; text: string }>(join(dataDir, "text", `${docId}.jsonl`))).map((row) => PassageSchema.parse({ docId, ...row }));
}

async function ledgerSpend(dataDir: string): Promise<number> {
  return (await readJsonl<{ costUsd?: unknown }>(join(dataDir, "ai-ledger.jsonl"))).reduce((sum, row) => sum + (typeof row.costUsd === "number" ? row.costUsd : 0), 0);
}

async function pool<T>(items: T[], workers: number, run: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.max(1, workers) }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await run(item);
  }));
}

/** New versions get a Doc line and the old file's links, so the engine and the public build can see them. */
async function registerVersions(dataDir: string, fresh: FreshVersion[], docs: Map<string, Doc>, links: CurrentDocLink[]): Promise<void> {
  await mkdir(join(dataDir, "recheck"), { recursive: true });
  const known = new Set((await readRecheckLinks(dataDir)).map((link) => link.docId));
  const linksByDoc = new Map<string, CurrentDocLink[]>();
  for (const link of links) linksByDoc.set(link.docId, [...(linksByDoc.get(link.docId) ?? []), link]);
  for (const { oldDoc, newDoc, replaces } of fresh) {
    if (!docs.has(newDoc.id)) await appendFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(DocSchema.parse(newDoc))}\n`);
    if (known.has(newDoc.id)) continue;
    const rows = (linksByDoc.get(oldDoc.id) ?? []).map((link) => JSON.stringify({ ...link, docId: newDoc.id, replaces: replaces ? oldDoc.id : null }));
    if (rows.length) await appendFile(join(dataDir, "recheck/links.jsonl"), `${rows.join("\n")}\n`);
  }
}

/** The re-check itself, with downloads and the engine passed in. */
export async function recheck(options: RecheckOptions): Promise<RecheckSummary> {
  const { dataDir, now } = options;
  const day = now.slice(0, 10);
  const docs = new Map((await readJsonl<unknown>(join(dataDir, "documents.jsonl"))).map((raw) => { const doc = DocSchema.parse(raw); return [doc.id, doc] as const; }));
  const findings = (await readJsonl<unknown>(join(dataDir, "findings.jsonl"))).map((raw) => FindingSchema.parse(raw));
  const links = (await readCurrentDocLinks(dataDir)) ?? [];
  const activeIds = new Set(links.map((link) => link.docId));
  const ledger = new Map<string, LedgerLine>();
  for (const line of await readJsonl<LedgerLine>(join(dataDir, "raw/fetch-ledger.jsonl"))) if (line.ok && line.doc) ledger.set(line.doc.id, line);
  const clearDocIds = [...new Set(findings.filter((finding) => finding.level === "clear").map((finding) => finding.docId))]
    .filter((id) => activeIds.has(id) && docs.has(id) && (!options.docIds || options.docIds.includes(id))).sort();
  const state = await readState(dataDir);
  const fresh: FreshVersion[] = [];

  await pool(clearDocIds, options.workers ?? 6, async (docId) => {
    const oldDoc = docs.get(docId)!;
    const result = await options.download(oldDoc, ledger.get(docId) ?? null, links.filter((link) => link.docId === docId));
    const outcome = classifyDownload(oldDoc, await readPages(dataDir, docId), result);
    // A download that failed, or a version too thin to trust, is not a check: lastChecked keeps its old value.
    const read = outcome === "unchanged" || outcome === "changed" || outcome === "newer-year" || outcome === "missing";
    state.docs[docId] = {
      url: oldDoc.url, outcome, lastTried: now, lastChecked: read ? now : state.docs[docId]?.lastChecked ?? null,
      newDocId: result.kind === "ok" && outcome !== "unchanged" ? result.doc.id : null,
      detail: result.kind !== "ok" ? result.detail
        : outcome === "unreadable" ? `new version not readable enough (${result.doc.pages} pages, ${result.doc.textStatus})` : null,
    };
    if (result.kind === "ok" && (outcome === "changed" || outcome === "newer-year")) {
      // The new version belongs to the same school or district as the old file; a newer year is a document of its own.
      fresh.push({ oldDoc, newDoc: { ...result.doc, cds: oldDoc.cds, districtCds: oldDoc.districtCds, scope: oldDoc.scope }, pages: result.pages, replaces: outcome === "changed" });
    }
  });

  await registerVersions(dataDir, fresh, docs, links);
  // The new version was read today too, so its own findings show when it was last checked.
  for (const { newDoc } of fresh) {
    state.docs[newDoc.id] = { url: newDoc.url, outcome: "unchanged", lastTried: now, lastChecked: now, newDocId: null, detail: "first read by the re-check" };
  }
  const spentBefore = await ledgerSpend(dataDir);
  if (fresh.length) await options.runEngine(fresh.map((entry) => entry.newDoc.id));
  const costUsd = Math.max(0, (await ledgerSpend(dataDir)) - spentBefore);

  // Decide each finding of a file that changed within the same school year.
  const after = (await readJsonl<unknown>(join(dataDir, "findings.jsonl"))).map((raw) => FindingSchema.parse(raw));
  for (const { oldDoc, newDoc, pages } of fresh.filter((entry) => entry.replaces)) {
    const newText = pages.map((page) => page.text).join("\n");
    const newFindings = after.filter((finding) => finding.docId === newDoc.id);
    const oldPages = new Map((await readPages(dataDir, oldDoc.id)).map((page) => [page.page, page.text] as const));
    for (const finding of findings.filter((item) => item.docId === oldDoc.id)) {
      const outcome = decideFinding(finding, oldPages.get(finding.page) ?? null, newText, newFindings);
      const before = state.findings[finding.id];
      state.findings[finding.id] = {
        docId: oldDoc.id, outcome, newDocId: newDoc.id, decidedOn: now,
        fixedSeenOn: outcome === "fixed" ? (before?.outcome === "fixed" && before.fixedSeenOn ? before.fixedSeenOn : day) : null,
      };
    }
  }

  const counts = { unchanged: 0, changed: 0, "newer-year": 0, unreadable: 0, missing: 0, failed: 0 } satisfies Record<RecheckDoc["outcome"], number>;
  for (const id of clearDocIds) counts[state.docs[id].outcome] += 1;
  const decided = { "still-there": 0, fixed: 0, replaced: 0 } satisfies Record<RecheckFinding["outcome"], number>;
  for (const entry of Object.values(state.findings)) if (entry.decidedOn === now) decided[entry.outcome] += 1;
  const findingCounts = Object.fromEntries(Object.entries(decided).map(([key, value]) => [`finding-${key}`, value]));
  state.runs.push({ at: now, counts: { ...counts, ...findingCounts }, costUsd });
  await writeFile(join(dataDir, "recheck/state.json"), `${JSON.stringify(RecheckStateSchema.parse(state), null, 2)}\n`);
  return { counts, findings: decided, docIds: clearDocIds, costUsd };
}

/** The real downloader: the pipeline's own fetchItem, with a fresh cache folder for today. */
export async function politeDownloader(dataDir: string, day: string): Promise<Downloader> {
  process.env.DATA_DIR = dataDir; // the pipeline writes raw/ and text/ under DATA_DIR
  const { PoliteClient } = await import("@/pipeline/lib/http");
  const { fetchItem } = await import("@/pipeline/fetch/run");
  const client = new PoliteClient({ cacheDir: join(dataDir, "recheck/cache", day) });
  return async (oldDoc, ledger, links) => {
    // Older ledger lines (and files added by hand) have no targets: the file's current links say whose it is.
    const targets = ledger?.targets?.length ? ledger.targets
      : links.map((link) => ({ scope: link.scope, cds: link.cds, districtCds: link.districtCds, site: "recheck" }));
    if (targets.length === 0) return { kind: "failed", detail: "no school or district is linked to this file" };
    const url = ledger?.url ?? oldDoc.url;
    const kind = ledger?.downloadUrl.includes("drive.google.com/uc") ? "gdrive" : oldDoc.kind;
    const seeds = ledger?.book
      ? (JSON.parse(await readFile(join(dataDir, "raw", `${oldDoc.id}.pages.json`), "utf8").catch(() => "[]")) as { url: string }[]).map((page) => page.url)
      : [];
    const item = { url, kind, text: oldDoc.title, targets, ...(ledger?.book ? { book: { root: url, seeds } } : {}) };
    const entry = await fetchItem(client, item, new Date());
    if (!entry.ok || !entry.doc) {
      const status = Number(entry.detail?.match(/HTTP (\d{3})/)?.[1] ?? Number.NaN);
      return isGoneStatus(Number.isFinite(status) ? status : null)
        ? { kind: "missing", status, detail: entry.detail ?? "not found" }
        : { kind: "failed", detail: `${entry.reason ?? "error"}: ${entry.detail ?? ""}`.trim() };
    }
    const pages = await readPages(dataDir, entry.doc.id);
    return { kind: "ok", doc: entry.doc, pages, likelyHandbook: isLikelyHandbook(entry.doc, pages) };
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
  const dataDir = arg("--data-dir") ?? process.env.DATA_DIR ?? DEFAULT_DATA_DIR;
  const mode = (arg("--mode") ?? "replay") as "live" | "replay";
  const now = new Date().toISOString();
  (async () => {
    if (process.argv.includes("--published-snapshot")) {
      const { runNightlyRecheck } = await import("@/pipeline/recheck/run");
      const rows = await runNightlyRecheck(new Date(now));
      await writeFile(join(process.cwd(), "pipeline/recheck/results.json"), `${JSON.stringify({ checkedAt: now, rows }, null, 2)}\n`);
      console.log(`${rows.length} finding checks written; no AI calls.`);
      return;
    }
    const { runEngine } = await import("@/scripts/run-engine");
    const summary = await recheck({
      dataDir, now, workers: Number(arg("--workers") ?? 6), docIds: arg("--doc-ids")?.split(",").filter(Boolean),
      download: await politeDownloader(dataDir, now.slice(0, 10)),
      runEngine: async (docIds) => { await runEngine({ dataDir, mode, docIds }); },
    });
    console.log(JSON.stringify(summary.counts), JSON.stringify(summary.findings), `${summary.docIds.length} handbooks re-checked, AI spend ${summary.costUsd.toFixed(4)} USD.`);
  })().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
