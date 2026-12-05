// Time machine: for each handbook link with a CLEAR finding, look at the Internet Archive's saved copies and check
// whether the finding's exact sentence is in each one. No AI calls. Steps (run in order; each saves its result):
//   tsx scripts/archive/run.ts selftest  — the matcher must find every quote in today's stored text (no network)
//   tsx scripts/archive/run.ts cdx       — one exact-link CDX lookup per link → $DATA_DIR/archive/snapshots.json
//   tsx scripts/archive/run.ts check     — download each copy (links with 2+ copies) → $DATA_DIR/archive/checks.json
//   tsx scripts/archive/run.ts build     — public-data/archive/<finding>.json + index.json, and a report
import fs from "node:fs";
import path from "node:path";
import { cdxQueryUrl, parseCdx, rawCopyUrl, sameLinkKey, timestampToDate, viewCopyUrl, type Snapshot } from "@/engine/archive/cdx";
import { mentionsTopic, quoteInPages } from "@/engine/archive/match";
import { type CopyCheck, type QuotePresent } from "@/engine/archive/timeline";
import { dataDir, REPO_ROOT } from "@/pipeline/lib/paths";
import { buildPublic } from "./build";
import { clearFindings, files, log, readJson, writeJson, type ChecksFile, type CopyRead, type FindingRow, type LinkSnapshots, type SnapshotsFile } from "./common";
import { ArchiveClient } from "./fetch";
import { readCopy } from "./read-copy";

const mustTerms = new Map<string, string[]>();
/** The rule card's "must" words: a copy has to mention them to count as the handbook text. */
function mustTermsFor(ruleId: string): string[] {
  const have = mustTerms.get(ruleId);
  if (have) return have;
  const card = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "engine", "cards", `${ruleId}.json`), "utf8")) as { find: { must: string[] } };
  mustTerms.set(ruleId, card.find.must);
  return card.find.must;
}

const linksOf = (findings: FindingRow[]) => [...new Set(findings.map((f) => f.sourceUrl))].sort();

function selftest(): void {
  const findings = clearFindings();
  let found = 0;
  const missing: string[] = [];
  for (const f of findings) {
    const p = path.join(dataDir(), "text", `${f.docId}.jsonl`);
    if (!fs.existsSync(p)) {
      missing.push(`${f.id} (no text file)`);
      continue;
    }
    const pages = fs.readFileSync(p, "utf8").split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l) as { text: string });
    if (quoteInPages(f.quote, pages)) found += 1;
    else missing.push(f.id);
  }
  log(`selftest: ${found}/${findings.length} clear quotes found in today's stored text`);
  for (const m of missing) log(`  not found: ${m}`);
  if (missing.length) process.exitCode = 1;
}

async function cdx(client: ArchiveClient): Promise<void> {
  const links = linksOf(clearFindings());
  const prior = fs.existsSync(files.snapshots()) ? readJson<SnapshotsFile>(files.snapshots()).links : [];
  const done = new Map(prior.filter((l) => l.ok).map((l) => [l.link, l]));
  const out: LinkSnapshots[] = [];
  log(`cdx: ${links.length} links (${done.size} already done)`);
  for (const [i, link] of links.entries()) {
    const have = done.get(link);
    if (have) {
      out.push(have);
      continue;
    }
    const r = await client.get(cdxQueryUrl(link));
    if (!r.ok) {
      out.push({ link, ok: false, detail: r.detail, snapshots: [] });
      log(`  [${i + 1}/${links.length}] ERROR ${r.detail} ${link}`);
    } else {
      let snapshots: Snapshot[] = [];
      let detail: string | null = null;
      try {
        snapshots = parseCdx(r.body.toString("utf8"));
      } catch (err: unknown) {
        detail = err instanceof Error ? err.message : String(err);
      }
      out.push({ link, ok: detail === null, detail, snapshots });
      log(`  [${i + 1}/${links.length}] ${snapshots.length} copies ${link}${detail ? ` (${detail})` : ""}`);
    }
    const notYet = links.slice(i + 1).flatMap((l) => done.get(l) ?? []);
    writeJson(files.snapshots(), { generatedAt: new Date().toISOString(), links: [...out, ...notYet] } satisfies SnapshotsFile);
  }
  writeJson(files.snapshots(), { generatedAt: new Date().toISOString(), links: out });
  log(`cdx: done, ${client.networkRequests} network requests`);
}

async function check(client: ArchiveClient): Promise<void> {
  const findings = clearFindings();
  const snaps = readJson<SnapshotsFile>(files.snapshots());
  const reads: Record<string, CopyRead[]> = {};
  const results: Record<string, CopyCheck[]> = {};
  const failed = snaps.links.filter((l) => !l.ok);
  if (failed.length) throw new Error(`${failed.length} CDX lookup(s) failed (e.g. ${failed[0].link}: ${failed[0].detail}) — run the cdx step again first`);
  // One target per file: spellings of the same link (trailing "/", http/https) share the biggest snapshot list.
  const byFile = new Map<string, LinkSnapshots>();
  for (const l of snaps.links) {
    const key = sameLinkKey(l.link);
    const have = byFile.get(key);
    if (!have || l.snapshots.length > have.snapshots.length) byFile.set(key, l);
  }
  const targets = [...byFile.values()].filter((l) => l.snapshots.length >= 2);
  log(`check: ${targets.length} files with 2+ copies, ${targets.reduce((n, l) => n + l.snapshots.length, 0)} copies`);

  for (const target of targets) {
    const linkFindings = findings.filter((f) => sameLinkKey(f.sourceUrl) === sameLinkKey(target.link));
    const linkReads: CopyRead[] = [];
    for (const f of linkFindings) results[f.id] = [];
    for (const snap of target.snapshots) {
      const r = await client.get(rawCopyUrl(snap));
      const read = r.ok ? await readCopy(r.body, r.contentType) : { pages: [], readable: false, detail: r.detail };
      let detail = read.detail;
      for (const f of linkFindings) {
        let quotePresent: QuotePresent = "unreadable";
        let note = read.detail;
        if (read.readable) {
          const terms = mustTermsFor(f.ruleId);
          if (mentionsTopic(read.pages, terms)) quotePresent = quoteInPages(f.quote, read.pages);
          else note = `never mentions "${terms.join(", ")}": a link list or a different page, not the handbook text`;
        }
        detail = note ?? detail;
        results[f.id].push({ date: timestampToDate(snap.timestamp), timestamp: snap.timestamp, quotePresent, archiveUrl: viewCopyUrl(snap), note: quotePresent === "unreadable" ? note : null });
      }
      const marks = [...new Set(linkFindings.map((f) => String(results[f.id].at(-1)!.quotePresent)))];
      const usable = marks.some((m) => m !== "unreadable");
      linkReads.push({ timestamp: snap.timestamp, digest: snap.digest, readable: usable, detail: usable ? null : detail });
      log(`  ${snap.timestamp} ${usable ? "read" : `UNREADABLE (${detail})`} quote=${marks.join("/")} ${target.link}`);
    }
    reads[target.link] = linkReads;
    // Saved after every link as complete:false; a re-run rebuilds the whole file from the cache (no repeat downloads).
    writeJson(files.checks(), { generatedAt: new Date().toISOString(), complete: false, reads, findings: results } satisfies ChecksFile);
  }
  writeJson(files.checks(), { generatedAt: new Date().toISOString(), complete: true, reads, findings: results } satisfies ChecksFile);
  log(`check: done, ${client.networkRequests} network requests`);
}

async function main(): Promise<void> {
  const step = process.argv[2];
  const client = new ArchiveClient(files.cache(), log);
  if (step === "selftest") selftest();
  else if (step === "cdx") await cdx(client);
  else if (step === "check") await check(client);
  else if (step === "build") buildPublic(log);
  else throw new Error("Usage: tsx scripts/archive/run.ts selftest|cdx|check|build");
}

main().catch((err: unknown) => {
  log(`FAILED: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
  process.exitCode = 1;
});
