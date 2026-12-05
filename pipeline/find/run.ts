// Stage 2: crawl school + district sites in the chosen counties, write $DATA_DIR/candidates.jsonl.
// Usage: npx tsx pipeline/find/run.ts [--counties "Alameda,Marin"] [--sample 20] [--seed 1] [--workers 8]
// Resumable: each site's result is saved in $DATA_DIR/raw/sites/ as soon as it finishes; a rerun skips those.
import fs from "node:fs";
import path from "node:path";
import type { School } from "@/lib/schema";
import { loadDirectory } from "../directory/run";
import { PoliteClient } from "../lib/http";
import { argValue, log, readJsonl, writeFileAtomic } from "../lib/log";
import { BAY_AREA_COUNTIES, paths, dataDir } from "../lib/paths";
import { sha256 } from "../lib/http";
import { crawlSite, type SiteResult } from "./crawl";
import { currentSchoolStartYear } from "./score";
import { buildTargets, targetKey, type Target } from "./targets";

export type CandidateLine = {
  scope: "school" | "district";
  cds: string[];
  districtCds: string;
  site: string;
  rank: number;
  url: string;
  text: string;
  kind: string;
  score: number;
  reasons: string[];
  foundOn: string;
};

export type SiteRecord = Target & { result: SiteResult };

export const sitesDir = (): string => path.join(dataDir(), "raw", "sites");
const siteFile = (t: Target) => path.join(sitesDir(), `${sha256(targetKey(t, t.url)).slice(0, 20)}.json`);

export function readSiteRecord(t: Target): SiteRecord | null {
  const f = siteFile(t);
  if (!fs.existsSync(f)) return null;
  try {
    return JSON.parse(fs.readFileSync(f, "utf8")) as SiteRecord;
  } catch {
    return null;
  }
}

/** Seeded pick of n schools, so a dry run can be repeated exactly. */
export function sampleSchools(schools: School[], n: number, seed: number): School[] {
  let s = seed % 2147483647 || 1;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pool = [...schools];
  const out: School[] = [];
  while (out.length < n && pool.length > 0) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

export async function selectSchools(): Promise<{ schools: School[]; targets: Target[] }> {
  const { schools, districts } = await loadDirectory();
  // --counties "A,B" · default: the nine Bay Area counties · "rest": every other county in California
  const arg = argValue("--counties");
  const inRun =
    arg === "rest"
      ? (county: string) => !(BAY_AREA_COUNTIES as readonly string[]).includes(county)
      : (county: string) => (arg ?? BAY_AREA_COUNTIES.join(",")).split(",").map((c) => c.trim()).includes(county);
  let chosen = schools.filter((s) => inRun(s.county));
  const sample = argValue("--sample");
  if (sample) chosen = sampleSchools(chosen, Number(sample), Number(argValue("--seed") ?? "1"));
  return { schools: chosen, targets: buildTargets(chosen, districts) };
}

async function crawlGroup(group: Target[], client: PoliteClient, startYear: number, done: () => void): Promise<void> {
  for (const t of group) {
    // Finished sites are skipped on a rerun; "unreachable" ones (network trouble) get another try.
    const saved = readSiteRecord(t);
    if (saved && saved.result.status !== "unreachable" && !process.argv.includes("--refresh")) {
      done();
      continue;
    }
    let result: SiteResult;
    try {
      result = await crawlSite(t.url, client, new Date(), startYear);
    } catch (err: unknown) {
      result = {
        startUrl: t.url,
        finalUrl: null,
        siteKey: t.siteKey,
        status: "unreachable",
        detail: `crash: ${err instanceof Error ? err.message : String(err)}`,
        pagesVisited: 0,
        sitemapUrls: 0,
        candidates: [],
        crawledAt: new Date().toISOString(),
      };
    }
    writeFileAtomic(siteFile(t), JSON.stringify({ ...t, result }));
    log(`find ${result.status.padEnd(11)} ${String(result.candidates.length).padStart(3)} cand ${String(result.pagesVisited).padStart(2)} pages  ${t.scope.padEnd(8)} ${t.url}${result.detail ? `  (${result.detail})` : ""}`);
    done();
  }
}

/** Crawls every target (skipping finished ones), several sites at once but one lane per site. */
export async function crawlTargets(targets: Target[], workers: number): Promise<void> {
  const client = new PoliteClient({ cacheDir: paths.httpCache() });
  const startYear = currentSchoolStartYear(new Date());
  const groups = new Map<string, Target[]>();
  for (const t of targets) groups.set(t.siteKey, [...(groups.get(t.siteKey) ?? []), t]);
  // Biggest groups first so one large district doesn't finish last on its own.
  const queue = [...groups.values()].sort((a, b) => b.length - a.length);
  let finished = 0;
  const done = () => {
    finished += 1;
    if (finished % 25 === 0) log(`find progress ${finished}/${targets.length} sites`);
  };
  await Promise.all(
    Array.from({ length: Math.min(workers, queue.length) }, async () => {
      for (let g = queue.shift(); g; g = queue.shift()) await crawlGroup(g, client, startYear, done);
    }),
  );
  log(`find done: ${targets.length} sites, ${client.networkRequests} network requests this run`);
}

/** Rebuilds candidates.jsonl from every saved site result for these targets. */
export function writeCandidates(targets: Target[]): CandidateLine[] {
  const lines: CandidateLine[] = [];
  for (const t of targets) {
    const rec = readSiteRecord(t);
    if (!rec) continue;
    rec.result.candidates.forEach((c, i) =>
      lines.push({ scope: t.scope, cds: t.cds, districtCds: t.districtCds, site: t.url, rank: i + 1, ...c }),
    );
  }
  // Keep candidates from earlier runs for sites outside this selection.
  const keys = new Set(targets.map((t) => targetKey(t, t.url)));
  const kept = readJsonl<CandidateLine>(paths.candidates()).filter((l) => !keys.has(targetKey(l, l.site)));
  const all = [...kept, ...lines];
  writeFileAtomic(paths.candidates(), all.map((l) => JSON.stringify(l)).join("\n") + (all.length ? "\n" : ""));
  return lines;
}

async function main(): Promise<void> {
  const { schools, targets } = await selectSchools();
  log(`find start: ${schools.length} schools, ${targets.length} sites`);
  await crawlTargets(targets, Number(argValue("--workers") ?? "8"));
  const lines = writeCandidates(targets);

  // Found / not found, per school (own site or district site).
  const withCand = new Set<string>();
  const districtsWith = new Set(lines.filter((l) => l.scope === "district").map((l) => l.districtCds));
  for (const l of lines) for (const c of l.cds) withCand.add(c);
  let own = 0;
  let viaDistrict = 0;
  for (const s of schools) {
    if (withCand.has(s.cds)) own += 1;
    else if (!s.charter && districtsWith.has(s.districtCds)) viaDistrict += 1;
  }
  log(
    `find summary: ${schools.length} schools · own-site candidate ${own} · district candidate only ${viaDistrict} · none ${schools.length - own - viaDistrict} · ${lines.length} candidate lines`,
  );
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err: unknown) => {
    log(`find failed: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
    process.exit(1);
  });
}
