// Stage 6: how much did we actually get? Per county, every school lands in exactly ONE bucket:
//   readableSchool   – a file linked from the school's own site was read (text ok)
//   readableDistrict – no own file read, but the district's was (district-run schools only; charters don't inherit)
//   scanned          – nothing read, but at least one file was image-only ("can't read yet")
//   blocked          – nothing read; the site said no (robots.txt, HTTP 401/403/429, bot check) for every try
//   none             – everything else: no website, no candidate, or candidates that failed for other reasons
// tried = all of the above. withCandidate (overlaps the buckets) = schools with any candidate link.
// No rounding: these are raw counts.
import path from "node:path";
import { CoverageSchema, type Coverage, type CountyCoverage, type Doc, type School } from "@/lib/schema";
import type { DocLink, LedgerEntry } from "./fetch/run";
import type { CandidateLine, SiteRecord } from "./find/run";
import { readJsonl, writeFileAtomic } from "./lib/log";
import { dataDir, paths } from "./lib/paths";

export type CoverageInput = {
  schools: School[];
  sites: SiteRecord[];
  candidates: CandidateLine[];
  ledger: LedgerEntry[];
  docs: Doc[];
  links: DocLink[];
};

export type Bucket = "readableSchool" | "readableDistrict" | "scanned" | "blocked" | "none";

const BLOCK_REASONS = new Set(["robots", "blocked"]);

function pushTo<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  m.set(k, [...(m.get(k) ?? []), v]);
}

export function computeCoverage(input: CoverageInput, now: Date): { coverage: Coverage; buckets: Map<string, Bucket> } {
  const docById = new Map(input.docs.map((d) => [d.id, d]));
  const latest = new Map<string, LedgerEntry>();
  for (const e of input.ledger) latest.set(e.url, e);

  const ownDocs = new Map<string, Doc[]>();
  const districtDocs = new Map<string, Doc[]>();
  for (const l of input.links) {
    const d = docById.get(l.docId);
    if (!d) continue;
    if (l.scope === "school") for (const c of l.cds) pushTo(ownDocs, c, d);
    else pushTo(districtDocs, l.districtCds, d);
  }
  const candBySchool = new Map<string, string[]>();
  const candByDistrict = new Map<string, string[]>();
  for (const c of input.candidates) {
    if (c.scope === "school") for (const cds of c.cds) pushTo(candBySchool, cds, c.url);
    else pushTo(candByDistrict, c.districtCds, c.url);
  }
  const ownSite = new Map<string, SiteRecord>();
  const districtSite = new Map<string, SiteRecord>();
  for (const s of input.sites) {
    if (s.scope === "school") for (const c of s.cds) ownSite.set(c, s);
    else districtSite.set(s.districtCds, s);
  }
  const siteBlocked = (s: SiteRecord | undefined) => !!s && BLOCK_REASONS.has(s.result.status);
  /** Every candidate that was tried failed because the site said no. */
  const candsBlocked = (urls: string[] | undefined) =>
    !!urls && urls.length > 0 && urls.some((u) => latest.has(u)) &&
    urls.filter((u) => latest.has(u)).every((u) => BLOCK_REASONS.has(latest.get(u)?.reason ?? ""));

  const buckets = new Map<string, Bucket>();
  const byCounty = new Map<string, CountyCoverage>();
  for (const s of input.schools) {
    const inherits = !s.charter;
    const own = ownDocs.get(s.cds) ?? [];
    const dist = inherits ? (districtDocs.get(s.districtCds) ?? []) : [];
    let bucket: Bucket;
    if (own.some((d) => d.textStatus === "ok")) bucket = "readableSchool";
    else if (dist.some((d) => d.textStatus === "ok")) bucket = "readableDistrict";
    else if ([...own, ...dist].some((d) => d.textStatus === "scanned")) bucket = "scanned";
    else {
      // Blocked only if every place we could look said no: the school's own site (if it has one) and the
      // district's site (if the school inherits the district handbook and the district has a site).
      const sources: boolean[] = [];
      const ownRec = ownSite.get(s.cds);
      if (ownRec) sources.push(siteBlocked(ownRec) || candsBlocked(candBySchool.get(s.cds)));
      const dsite = inherits ? districtSite.get(s.districtCds) : undefined;
      if (dsite) sources.push(siteBlocked(dsite) || candsBlocked(candByDistrict.get(s.districtCds)));
      bucket = sources.length > 0 && sources.every(Boolean) ? "blocked" : "none";
    }
    buckets.set(s.cds, bucket);
    const row = byCounty.get(s.county) ?? {
      county: s.county, tried: 0, withCandidate: 0, readableSchool: 0, readableDistrict: 0, scanned: 0, none: 0, blocked: 0,
    };
    const withCandidate = candBySchool.has(s.cds) || (inherits && candByDistrict.has(s.districtCds));
    byCounty.set(s.county, {
      ...row,
      tried: row.tried + 1,
      withCandidate: row.withCandidate + (withCandidate ? 1 : 0),
      [bucket]: row[bucket] + 1,
    });
  }
  const coverage = CoverageSchema.parse({
    generatedAt: now.toISOString(),
    counties: [...byCounty.values()].sort((a, b) => a.county.localeCompare(b.county)),
  });
  return { coverage, buckets };
}

export function totals(c: Coverage): CountyCoverage {
  const zero: CountyCoverage = { county: "Total", tried: 0, withCandidate: 0, readableSchool: 0, readableDistrict: 0, scanned: 0, none: 0, blocked: 0 };
  return c.counties.reduce(
    (t, r) => ({
      county: "Total",
      tried: t.tried + r.tried,
      withCandidate: t.withCandidate + r.withCandidate,
      readableSchool: t.readableSchool + r.readableSchool,
      readableDistrict: t.readableDistrict + r.readableDistrict,
      scanned: t.scanned + r.scanned,
      none: t.none + r.none,
      blocked: t.blocked + r.blocked,
    }),
    zero,
  );
}

export function coverageTable(c: Coverage): string {
  const head = "| County | Schools tried | With any candidate | Readable: school's own | Readable: district's only | Scanned | Blocked | None |";
  const sep = "|---|---:|---:|---:|---:|---:|---:|---:|";
  const row = (r: CountyCoverage, b = "") =>
    `| ${b}${r.county}${b} | ${b}${r.tried}${b} | ${b}${r.withCandidate}${b} | ${b}${r.readableSchool}${b} | ${b}${r.readableDistrict}${b} | ${b}${r.scanned}${b} | ${b}${r.blocked}${b} | ${b}${r.none}${b} |`;
  return [head, sep, ...c.counties.map((r) => row(r)), row(totals(c), "**")].join("\n");
}

/** Loads everything from $DATA_DIR for the given schools and their crawl results. */
export function loadCoverageInput(schools: School[], sites: SiteRecord[]): CoverageInput {
  return {
    schools,
    sites,
    candidates: readJsonl<CandidateLine>(paths.candidates()),
    ledger: readJsonl<LedgerEntry>(path.join(dataDir(), "raw", "fetch-ledger.jsonl")),
    docs: readJsonl<Doc>(paths.documents()),
    links: readJsonl<DocLink>(path.join(dataDir(), "raw", "doc-links.jsonl")),
  };
}

export function writeCoverageJson(c: Coverage): void {
  writeFileAtomic(paths.coverageJson(), `${JSON.stringify(c, null, 2)}\n`);
}
