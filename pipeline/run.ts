// The whole pipeline for a set of counties: directory → find → fetch + read → coverage.
// Usage: npx tsx pipeline/run.ts [--counties "Alameda,Marin"] [--workers 10] [--coverage-only]
// Safe to stop at any time (Ctrl-C or tmux kill): every finished site and file is saved as it completes,
// files are written atomically, and a rerun skips everything already done (and the HTTP cache answers repeats).
import fs from "node:fs";
import { loadDirectory } from "./directory/run";
import { countByCounty } from "./directory/parse";
import { chooseFetchList, fetchAll, writeOutputs } from "./fetch/run";
import { crawlTargets, readSiteRecord, selectSchools, writeCandidates } from "./find/run";
import { buildTargets, type Target } from "./find/targets";
import type { District } from "./directory/parse";
import { computeCoverage, coverageTable, loadCoverageInput, totals, writeCoverageJson } from "./coverage";
import { argValue, log, readJsonl, writeFileAtomic } from "./lib/log";
import { paths } from "./lib/paths";
import type { CandidateLine } from "./find/run";
import type { School } from "@/lib/schema";

function blockedSites(targets: Target[]): string[] {
  const out: string[] = [];
  for (const t of targets) {
    const r = readSiteRecord(t)?.result;
    if (r && (r.status === "blocked" || r.status === "robots")) out.push(`${t.url} — ${r.status}: ${r.detail ?? ""}`.trim());
  }
  return out;
}

function unreachableSites(targets: Target[]): number {
  return targets.filter((t) => readSiteRecord(t)?.result.status === "unreachable").length;
}

function writeCoverageMd(opts: {
  statewide: number;
  counties: string[];
  inProgress: string[];
  table: string;
  blocked: string[];
  unreachable: number;
  sites: number;
  docs: { total: number; ok: number; scanned: number; failed: number };
  fetchFails: Record<string, number>;
  generatedAt: string;
}): void {
  const md = `# Coverage — By the Book pipeline
Written by \`pipeline/run.ts\` (claude-b lane). Every number is a raw count from the files in \`$DATA_DIR\`; nothing is rounded.
Last run finished: ${opts.generatedAt}

## The state school list
- Source: the state's "Public Schools and Districts" tab-delimited file (https://www.cde.ca.gov/ds/si/ds/pubschls.asp).
- Kept: active public schools (district-run or charter) whose grade span includes TK/K or any of grades 1–6.
  Preschool-only, adult-education and ROC/ROP records are left out. The state's "P" (prekindergarten) is shown as "TK".
- **${opts.statewide} schools statewide** in \`public-data/live/schools.json\`.
- No phone, fax or administrator-name columns are kept.

## Counties finished (${opts.counties.length}): ${opts.counties.join(", ")}
Still crawling: ${opts.inProgress.length ? opts.inProgress.join(", ") : "none"} (counted once every site in the county is done).
Websites crawled: ${opts.sites} (school sites and district sites, each once). Sites that refused us: ${opts.blocked.length}.
Sites we couldn't reach (network errors, robots.txt server errors): ${opts.unreachable}.
Files read: ${opts.docs.total} (text ok ${opts.docs.ok}, scanned ${opts.docs.scanned}, failed ${opts.docs.failed}).
Files we couldn't get: ${Object.entries(opts.fetchFails).map(([k, v]) => `${k} ${v}`).join(" · ") || "none"}.

${opts.table}

### What each column means (every school is in exactly one of the last five columns)
- **Schools tried**: every kept school in the county, including ones with no website in the state file.
- **With any candidate**: at least one handbook-looking link on the school's site, or (district-run schools) the district's.
- **Readable: school's own**: a file linked from the school's own site was turned into text.
- **Readable: district's only**: nothing from the school's own site, but a file from its district's site was read.
  Charter schools never get a district file.
- **Scanned**: the only files we got are image-only PDFs ("can't read yet"; reading them needs OCR, a later step).
- **Blocked**: every place we could look said no (robots.txt, HTTP 401/403/429 or a bot-check page). We don't retry around blocks.
- **None**: no website, no handbook-looking link, or links that failed for other reasons (404, not a document).
- "Readable" means we have the text of a handbook-looking file. It does not mean a person checked it is the handbook.

## Sites that refused us
${opts.blocked.length ? opts.blocked.map((b) => `- ${b}`).join("\n") : "- none"}
`;
  writeFileAtomic(paths.coverageMd(), md);
}

/** Counties where every school and district site has been crawled: only these go in the coverage table. */
export function finishedCounties(all: School[], districts: District[]): { finished: string[]; inProgress: string[] } {
  const finished: string[] = [];
  const inProgress: string[] = [];
  for (const county of [...new Set(all.map((s) => s.county))].sort()) {
    const targets = buildTargets(all.filter((s) => s.county === county), districts);
    const done = targets.filter((t) => readSiteRecord(t)).length;
    if (targets.length > 0 && done === targets.length) finished.push(county);
    else if (done > 0) inProgress.push(county);
  }
  return { finished, inProgress };
}

export async function reportCoverage(all: School[], districts: District[]): Promise<void> {
  const { finished, inProgress } = finishedCounties(all, districts);
  const schools = all.filter((s) => finished.includes(s.county));
  const targets = buildTargets(schools, districts);
  const counties = finished;
  const statewide = all.length;
  const sites = targets.flatMap((t) => {
    const r = readSiteRecord(t);
    return r ? [r] : [];
  });
  const input = loadCoverageInput(schools, sites);
  const { coverage } = computeCoverage(input, new Date());
  writeCoverageJson(coverage);
  const latest = new Map(input.ledger.map((e) => [e.url, e]));
  const fetchFails: Record<string, number> = {};
  for (const e of latest.values()) if (!e.ok && e.reason) fetchFails[e.reason] = (fetchFails[e.reason] ?? 0) + 1;
  const docsHere = input.docs;
  writeCoverageMd({
    statewide,
    counties,
    inProgress,
    table: coverageTable(coverage),
    blocked: blockedSites(targets),
    unreachable: unreachableSites(targets),
    sites: targets.length,
    docs: {
      total: docsHere.length,
      ok: docsHere.filter((d) => d.textStatus === "ok").length,
      scanned: docsHere.filter((d) => d.textStatus === "scanned").length,
      failed: docsHere.filter((d) => d.textStatus === "failed").length,
    },
    fetchFails,
    generatedAt: coverage.generatedAt,
  });
  const t = totals(coverage);
  log(`coverage: tried ${t.tried} · candidate ${t.withCandidate} · own ${t.readableSchool} · district ${t.readableDistrict} · scanned ${t.scanned} · blocked ${t.blocked} · none ${t.none}`);
}

async function main(): Promise<void> {
  const started = Date.now();
  const { schools: all, districts } = await loadDirectory();
  const { schools, targets } = await selectSchools();
  const counties = [...new Set(schools.map((s) => s.county))].sort();
  if (!fs.existsSync(paths.schoolsJson())) writeFileAtomic(paths.schoolsJson(), `${JSON.stringify(all)}\n`);
  log(`run start: ${schools.length} schools in ${counties.length} counties (${countByCounty(schools).map(([c, n]) => `${c} ${n}`).join(", ")}), ${targets.length} sites`);

  if (!process.argv.includes("--coverage-only")) {
    await crawlTargets(targets, Number(argValue("--workers") ?? "10"));
    writeCandidates(targets);
    const items = chooseFetchList(readJsonl<CandidateLine>(paths.candidates()));
    await fetchAll(items, 6);
    writeOutputs(items);
  }
  await reportCoverage(all, districts);
  log(`run done in ${Math.round((Date.now() - started) / 60000)} min`);
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err: unknown) => {
    log(`run failed: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
    process.exit(1);
  });
}
