// Resumable Minnesota public elementary school and district handbook crawl. No paid reads.
// Usage: npx tsx pipeline/states/mn/run.ts [--workers 6] [--sample 20 --seed 1] [--report-only]
import { chooseFetchList, fetchAll, writeOutputs } from "../../fetch/run";
import type { CandidateLine } from "../../find/run";
import { readSiteRecord, sampleSchools, sitesDir, writeCandidates } from "../../find/run";
import { crawlMnSite, mnCrawlSiteKey } from "./crawl";
import { buildTargets, targetKey, type Target } from "../../find/targets";
import { currentSchoolStartYear } from "../../find/score";
import { isPrivateAddress, PoliteClient, sha256, type Fetcher } from "../../lib/http";
import { argValue, log, readJsonl, writeFileAtomic } from "../../lib/log";
import { paths } from "../../lib/paths";
import { siteKey } from "../../lib/site";
import path from "node:path";
import { loadMn } from "./load";
import type { MnSchool } from "./parse";
import { MN_DIR, pointPipelineAtMn } from "./paths";
import { writeMnReport } from "./report";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const sharedTurns = new Map<string, Promise<void>>();
const lastStarted = new Map<string, number>();
const crawlDelayBySite = new Map<string, number>();

async function takeSharedTurn(key: string): Promise<void> {
  const previous = sharedTurns.get(key) ?? Promise.resolve();
  let release!: () => void;
  const mine = new Promise<void>((resolve) => (release = resolve));
  sharedTurns.set(key, previous.then(() => mine));
  await previous;
  const wait = Math.max(0, Math.max(1000, crawlDelayBySite.get(key) ?? 0) - (Date.now() - (lastStarted.get(key) ?? 0)));
  if (wait) await new Promise<void>((resolve) => setTimeout(resolve, wait));
  lastStarted.set(key, Date.now());
  release();
}

const sharedPoliteFetcher: Fetcher = async (url, init) => {
  const key = mnCrawlSiteKey(new URL(url).hostname);
  await takeSharedTurn(key);
  return fetch(url, init);
};

async function allowPublicHost(hostname: string): Promise<boolean> {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isIP(host)) return !isPrivateAddress(host);
  try {
    const addresses = await lookup(host, { all: true });
    return addresses.length > 0 && addresses.every((address) => !isPrivateAddress(address.address));
  } catch {
    return false;
  }
}

function mnPoliteClient(): PoliteClient {
  const client = new PoliteClient({ cacheDir: paths.httpCache(), fetcher: sharedPoliteFetcher, allowHost: allowPublicHost });
  const robotsFor = client.robotsFor.bind(client);
  client.robotsFor = async (origin) => {
    const rules = await robotsFor(origin);
    if (rules !== "unreachable") {
      const key = mnCrawlSiteKey(new URL(origin).hostname);
      crawlDelayBySite.set(key, Math.max(crawlDelayBySite.get(key) ?? 0, (rules.crawlDelay ?? 0) * 1000));
    }
    return rules;
  };
  return client;
}

/** Uses the shared crawl and polite HTTP client with Minnesota's correct state-domain boundaries. */
export async function crawlMnTargets(targets: Target[], workers: number): Promise<void> {
  const groups = new Map<string, Target[]>();
  for (const target of targets) {
    const key = mnCrawlSiteKey(new URL(target.url).hostname);
    groups.set(key, [...(groups.get(key) ?? []), target]);
  }
  const queue = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
  const clients = new Map<string, PoliteClient>();
  const startYear = currentSchoolStartYear(new Date());
  let finished = 0;
  let networkRequests = 0;
  const done = () => {
    finished += 1;
    if (finished % 25 === 0) log(`MN find progress ${finished}/${targets.length} sites`);
  };
  await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, async () => {
    for (let group = queue.shift(); group; group = queue.shift()) {
      const [key, groupTargets] = group;
      const client = mnPoliteClient();
      clients.set(key, client);
      for (const target of groupTargets) {
        const saved = readSiteRecord(target);
        if (saved && saved.result.status !== "unreachable" && !process.argv.includes("--refresh")) {
          done();
          continue;
        }
        let result;
        try {
          result = await crawlMnSite(target.url, client, new Date(), startYear);
        } catch (error: unknown) {
          result = {
            startUrl: target.url,
            finalUrl: null,
            siteKey: siteKey(new URL(target.url).hostname),
            status: "unreachable" as const,
            detail: `crash: ${error instanceof Error ? error.message : String(error)}`,
            pagesVisited: 0,
            sitemapUrls: 0,
            candidates: [],
            crawledAt: new Date().toISOString(),
          };
        }
        const hash = sha256(targetKey(target, target.url)).slice(0, 20);
        writeFileAtomic(path.join(sitesDir(), `${hash}.json`), JSON.stringify({ ...target, result }));
        log(`MN find ${result.status.padEnd(11)} ${String(result.candidates.length).padStart(3)} cand ${String(result.pagesVisited).padStart(2)} pages  ${target.scope.padEnd(8)} ${target.url}${result.detail ? `  (${result.detail})` : ""}`);
        done();
      }
    }
  }));
  for (const client of clients.values()) networkRequests += client.networkRequests;
  log(`MN find done: ${targets.length} sites, ${networkRequests} network requests this run`);
}

async function main(): Promise<void> {
  pointPipelineAtMn();
  const started = Date.now();
  const { schools: all, districts } = loadMn();
  const sample = argValue("--sample");
  const schools = sample ? (sampleSchools(all, Number(sample), Number(argValue("--seed") ?? "1")) as MnSchool[]) : all;
  const targets = buildTargets(schools, districts);
  log(`MN run start: ${schools.length} schools, ${targets.length} sites, data in ${MN_DIR}`);
  if (!process.argv.includes("--report-only")) {
    await crawlMnTargets(targets, Number(argValue("--workers") ?? "6"));
    writeCandidates(targets);
    const items = chooseFetchList(readJsonl<CandidateLine>(paths.candidates()));
    await fetchAll(items, 6);
    writeOutputs(items);
  }
  const report = writeMnReport(schools, districts);
  log(`MN report: ${JSON.stringify(report.totals)} · files ${JSON.stringify(report.files)} · est. read cost $${report.estimatedReadCostUsd}`);
  log(`MN run done in ${Math.round((Date.now() - started) / 60000)} min`);
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err: unknown) => {
    log(`MN run failed: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
    process.exit(1);
  });
}
