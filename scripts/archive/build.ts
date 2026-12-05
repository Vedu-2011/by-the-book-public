// Step 4: checks → public-data/archive/<finding>.json (one timeline each) + index.json, then the short report.
import fs from "node:fs";
import path from "node:path";
import { sameLinkKey, timestampToDate } from "@/engine/archive/cdx";
import {
  ArchiveIndexSchema,
  lawStartOf,
  storyScore,
  summarize,
  timelineFileName,
  TimelineSchema,
  type ArchiveIndex,
  type Timeline,
} from "@/engine/archive/timeline";
import { matchForm } from "@/engine/archive/match";
import { REPO_ROOT } from "@/pipeline/lib/paths";
import { clearFindings, files as paths, readJson, type ChecksFile, type SnapshotsFile } from "./common";

const BEST_STORIES = 3;

function lawStartFor(ruleId: string): string {
  const p = path.join(REPO_ROOT, "engine", "cards", `${ruleId}.json`);
  return lawStartOf(JSON.parse(fs.readFileSync(p, "utf8")) as { effectiveDate: string | null; appliesFrom?: string | null });
}

type PublishedFinding = { id: string; ruleId: string; quote: string };

/** Findings the live site shows, by school (read-only: public-data/live/results/<cds>.json). */
function publishedFindings(): Map<string, PublishedFinding[]> {
  const dir = path.join(REPO_ROOT, "public-data", "live", "results");
  const out = new Map<string, PublishedFinding[]>();
  if (!fs.existsSync(dir)) return out;
  const walk = (o: unknown, acc: PublishedFinding[]): void => {
    if (Array.isArray(o)) o.forEach((v) => walk(v, acc));
    else if (o && typeof o === "object") {
      const r = o as Record<string, unknown>;
      if (typeof r.id === "string" && typeof r.ruleId === "string" && typeof r.quote === "string") acc.push({ id: r.id, ruleId: r.ruleId, quote: r.quote });
      Object.values(r).forEach((v) => walk(v, acc));
    }
  };
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const acc: PublishedFinding[] = [];
    walk(JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")), acc);
    out.set(file.replace(/\.json$/, ""), acc);
  }
  return out;
}

export function buildPublic(log: (line: string) => void): void {
  const snaps = readJson<SnapshotsFile>(paths.snapshots());
  const checks = readJson<ChecksFile>(paths.checks());
  if (checks.complete !== true) throw new Error("checks.json is from a check run that did not finish — run the check step again (it reads from the cache)");
  const checkedFiles = new Set(Object.keys(checks.reads).map(sameLinkKey));
  const missing = snaps.links.filter((l) => l.snapshots.length >= 2 && !checkedFiles.has(sameLinkKey(l.link)));
  if (missing.length) throw new Error(`checks.json has no reads for ${missing.length} link(s) with 2+ copies — run the check step again`);
  const findings = clearFindings();
  const generatedAt = new Date().toISOString();
  const lawStarts = new Map<string, string>();
  const lawStart = (ruleId: string) => lawStarts.get(ruleId) ?? lawStarts.set(ruleId, lawStartFor(ruleId)).get(ruleId)!;

  const published = publishedFindings();
  const timelines: Timeline[] = findings
    .filter((f) => checks.findings[f.id])
    .map((f) => {
      const start = lawStart(f.ruleId);
      const copies = checks.findings[f.id];
      const quoteKey = matchForm(f.quote);
      const publishedFindingIds = (published.get(f.cds) ?? [])
        .filter((p) => p.ruleId === f.ruleId && matchForm(p.quote) === quoteKey)
        .map((p) => p.id);
      return TimelineSchema.parse({
        findingId: f.id,
        cds: f.cds,
        ruleId: f.ruleId,
        sourceUrl: f.sourceUrl,
        quote: f.quote,
        quoteKey,
        publishedFindingIds: [...new Set(publishedFindingIds)].sort(),
        lawStart: start,
        generatedAt,
        copies,
        summary: summarize(copies, start),
        source: "Internet Archive Wayback Machine (web.archive.org)",
      });
    });

  // Law start for a file = the earliest start among the rules of its findings.
  const linkStart = (link: string) =>
    findings.filter((f) => sameLinkKey(f.sourceUrl) === sameLinkKey(link)).map((f) => lawStart(f.ruleId)).sort()[0];
  // Links that differ only by a trailing slash (and so on) are one file: count them once, keeping the best answer.
  const groups = new Map<string, SnapshotsFile["links"]>();
  for (const l of snaps.links) groups.set(sameLinkKey(l.link), [...(groups.get(sameLinkKey(l.link)) ?? []), l]);
  const files = [...groups.values()].map((ls) => ({
    link: ls[0].link,
    snapshots: ls.reduce((best, l) => (l.snapshots.length > best.length ? l.snapshots : best), ls[0].snapshots),
  }));
  const withAny = files.filter((l) => l.snapshots.length > 0);
  const index: ArchiveIndex = ArchiveIndexSchema.parse({
    generatedAt,
    note: "Saved copies from the Internet Archive's Wayback Machine. A copy marked true has the finding's exact sentence (ignoring spacing, case and punctuation). No AI was used. This is not legal advice.",
    counts: {
      linksTried: files.length,
      linksWithAnyCopy: withAny.length,
      linksWithTwoPlus: files.filter((l) => l.snapshots.length >= 2).length,
      linksWithCopyBeforeLaw: withAny.filter((l) => l.snapshots.some((s) => timestampToDate(s.timestamp) < linkStart(l.link))).length,
      timelines: timelines.length,
    },
    timelines: timelines.map((t) => ({
      findingId: t.findingId,
      file: timelineFileName(t.findingId),
      cds: t.cds,
      ruleId: t.ruleId,
      sourceUrl: t.sourceUrl,
      quoteKey: t.quoteKey,
      publishedFindingIds: t.publishedFindingIds,
      lawStart: t.lawStart,
      copies: t.summary.copies,
      readable: t.summary.readable,
      story: t.summary.story,
      firstWithQuote: t.summary.firstWithQuote,
      lastWithQuote: t.summary.lastWithQuote,
    })),
  });

  const dir = paths.publicDir();
  fs.rmSync(dir, { recursive: true, force: true }); // this folder is built only by this step
  fs.mkdirSync(dir, { recursive: true });
  for (const t of timelines) fs.writeFileSync(path.join(dir, timelineFileName(t.findingId)), `${JSON.stringify(t, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, "index.json"), `${JSON.stringify(index, null, 2)}\n`);

  const c = index.counts;
  log(`build: ${timelines.length} timelines → public-data/archive/ (${timelines.filter((t) => t.publishedFindingIds.length).length} join a finding on the live site)`);
  log(`report: ${snaps.links.length} link spellings = ${files.length} distinct files`);
  log(`report: links tried ${c.linksTried} · any copy ${c.linksWithAnyCopy} · 2+ copies ${c.linksWithTwoPlus} · a copy before the law ${c.linksWithCopyBeforeLaw}`);
  const stories = new Map<string, string[]>();
  for (const t of timelines) stories.set(t.summary.story, [...(stories.get(t.summary.story) ?? []), t.findingId]);
  for (const [story, ids] of stories) log(`  ${story}: ${ids.length} findings`);

  // Best stories: one per link (a district handbook is shared by many schools), strongest first.
  const bestByLink = new Map<string, Timeline>();
  for (const t of [...timelines].sort((a, b) => storyScore(b.summary) - storyScore(a.summary))) {
    if (!bestByLink.has(sameLinkKey(t.sourceUrl))) bestByLink.set(sameLinkKey(t.sourceUrl), t);
  }
  const best = [...bestByLink.values()].filter((t) => t.summary.story !== "too-few" && t.summary.story !== "never-found").slice(0, BEST_STORIES);
  log(`best ${best.length} stories (one per link):`);
  for (const t of best) {
    const s = t.summary;
    const shared = timelines.filter((x) => sameLinkKey(x.sourceUrl) === sameLinkKey(t.sourceUrl)).length;
    log(`  ${s.story} · ${t.sourceUrl} · ${s.readable}/${s.copies} copies readable · sentence in ${s.beforeLaw.withQuote}/${s.beforeLaw.readable} before ${t.lawStart}, ${s.afterLaw.withQuote}/${s.afterLaw.readable} after · first ${s.firstWithQuote} · last ${s.lastWithQuote} · ${shared} finding(s) share this link`);
  }
}
