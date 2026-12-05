// Crawl Live: everything the page shows, built from run.log events (and "being read now" pings from the HTTP
// cache). Pure: no file or network access here, so it is easy to test.
import type { School } from "@/lib/schema";
import type { District } from "../directory/parse";
import { buildTargets, targetKey } from "../find/targets";
import type { LogEvent, SiteStatus } from "./parse";

/** Dot colors, one character per school in Snapshot.codes. */
export const CODE = { waiting: "0", reading: "1", found: "2", blocked: "3", nothing: "4" } as const;
/** A site counts as "being read now" this long after its last page was saved. */
export const READING_MS = 6000;
/** The crawl counts as stopped when run.log hasn't changed for this long. */
export const STALE_MS = 2 * 60 * 1000;
const SPEED_WINDOW_MS = 10 * 60 * 1000;
const FEED_SIZE = 15;

type TargetInfo = { name: string; schools: number[]; host: string; counties: Set<string> };
type SiteResult = { status: SiteStatus; candidates: number; pages: number };

export type FeedItem = { at: number; tone: "found" | "blocked" | "nothing" | "info" | "file"; title: string; text: string };
export type Phase = "waiting" | "crawling" | "downloading" | "finished" | "failed";

export type Snapshot = {
  codes: string;
  phase: Phase;
  running: boolean;
  lastLogAt: number | null;
  sitesTotal: number;
  sitesDone: number;
  schoolsInRun: number;
  pagesRead: number;
  sitesWithLinks: number;
  sitesBlocked: number;
  sitesPerMinute: number | null;
  minutesLeft: number | null;
  pagesPerMinute: number;
  files: { chosen: number; toTry: number; done: number; read: number };
  feed: FeedItem[];
};

export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export class LiveState {
  private readonly targets = new Map<string, TargetInfo>();
  private readonly byHost = new Map<string, string[]>();
  private readonly schoolTargets: string[][];
  private readonly results = new Map<string, SiteResult>();
  /** "scope url" (what a log line names) → target keys. Two districts can list one website; each is crawled in turn. */
  private readonly byLogName = new Map<string, string[]>();
  private readonly readingHosts = new Map<string, number>();
  private readonly pagePings: number[] = [];
  private feed: FeedItem[] = [];
  private run = this.freshRun(0);
  /** Sites of the counties in the current run (from its "run start" line), so counts survive restarts. */
  private runKeys = new Set<string>();

  constructor(private readonly schools: School[], districts: District[]) {
    const index = new Map(schools.map((s, i) => [s.cds, i]));
    const districtName = new Map(districts.map((d) => [d.cds, d.name]));
    this.schoolTargets = schools.map(() => []);
    for (const t of buildTargets(schools, districts)) {
      const key = targetKey(t, t.url);
      const logName = `${t.scope} ${t.url}`;
      if (!(this.byLogName.get(logName) ?? []).includes(key)) this.byLogName.set(logName, [...(this.byLogName.get(logName) ?? []), key]);
      const members =
        t.scope === "school"
          ? t.cds.flatMap((c) => (index.has(c) ? [index.get(c)!] : []))
          : schools.flatMap((s, i) => (!s.charter && s.districtCds === t.districtCds ? [i] : []));
      const first = t.scope === "school" ? schools[members[0]]?.name : districtName.get(t.districtCds);
      const name = t.scope === "school" && members.length > 1 ? `${first} and ${members.length - 1} more` : (first ?? hostOf(t.url));
      const prev = this.targets.get(key);
      const counties = new Set([...(prev?.counties ?? []), ...members.map((i) => schools[i].county)]);
      const info = prev
        ? { ...prev, schools: [...new Set([...prev.schools, ...members])], counties }
        : { name, schools: members, host: hostOf(t.url), counties };
      this.targets.set(key, info);
      if (!prev) this.byHost.set(info.host, [...(this.byHost.get(info.host) ?? []), key]);
      for (const i of members) if (!this.schoolTargets[i].includes(key)) this.schoolTargets[i].push(key);
    }
  }

  private freshRun(at: number) {
    return {
      startedAt: at, sitesTotal: 0, schools: 0, progressBase: 0, sinceProgress: 0, pages: 0, withLinks: 0, blocked: 0,
      siteTimes: [] as number[], phase: "waiting" as Phase, chosen: 0, toTry: 0, fetchDone: 0, filesRead: 0,
    };
  }

  /** Name to show for a site line: the school or district behind it. */
  nameFor(scope: string, url: string): string {
    const key = this.byLogName.get(`${scope} ${url}`)?.[0];
    return (key && this.targets.get(key)?.name) || hostOf(url);
  }

  /** The target a site line is about: the first one with that address that has no result yet (else the first). */
  private keyForLine(scope: string, url: string): string {
    const keys = this.byLogName.get(`${scope} ${url}`) ?? [];
    return keys.find((k) => !this.results.has(k)) ?? keys[0] ?? `${scope} ${url}`;
  }

  apply(e: LogEvent): void {
    if (e.kind === "other") return;
    const r = this.run;
    switch (e.kind) {
      case "runStart":
        this.run = { ...this.freshRun(e.at), sitesTotal: e.sites, schools: e.schools, phase: "crawling" };
        this.runKeys = new Set([...this.targets].filter(([, t]) => e.countyNames.some((c) => t.counties.has(c))).map(([k]) => k));
        this.push({ at: e.at, tone: "info", title: "Crawl started", text: `${plural(e.schools, "school")} on ${plural(e.sites, "website")}` });
        return;
      case "findStart":
        // pipeline/find/run.ts run on its own (no "run start" line)
        if (r.phase !== "crawling") this.run = { ...this.freshRun(e.at), sitesTotal: e.sites, schools: e.schools, phase: "crawling" };
        return;
      case "findProgress":
        if (e.total === r.sitesTotal || r.sitesTotal === 0) this.run = { ...r, sitesTotal: e.total, progressBase: e.done, sinceProgress: 0 };
        return;
      case "site": {
        const key = this.keyForLine(e.scope, e.url);
        this.results.set(key, { status: e.status, candidates: e.candidates, pages: e.pages });
        this.readingHosts.delete(hostOf(e.url));
        this.run = {
          ...r,
          sinceProgress: r.sinceProgress + 1,
          pages: r.pages + e.pages,
          withLinks: r.withLinks + (e.status === "ok" && e.candidates > 0 ? 1 : 0),
          blocked: r.blocked + (e.status === "blocked" || e.status === "robots" ? 1 : 0),
          siteTimes: [...r.siteTimes.filter((t) => t > e.at - SPEED_WINDOW_MS), e.at],
        };
        this.push({ at: e.at, ...siteWords(e), title: this.targets.get(key)?.name ?? hostOf(e.url) });
        return;
      }
      case "fetchStart":
        this.run = { ...r, phase: "downloading", chosen: e.chosen, toTry: e.toTry, fetchDone: 0 };
        this.push({ at: e.at, tone: "info", title: "Crawl finished", text: `Downloading ${plural(e.toTry, "picked file")} (${e.alreadyDone.toLocaleString("en-US")} already saved)` });
        return;
      case "fetchProgress":
        this.run = { ...r, fetchDone: e.done };
        return;
      case "fileRead":
        this.run = { ...r, filesRead: r.filesRead + 1, fetchDone: r.fetchDone + 1 };
        this.push({ at: e.at, tone: "file", title: hostOf(e.url), text: `Read a ${e.fileKind === "html" ? "web" : e.fileKind.toUpperCase()} handbook, ${plural(e.pages, "page")}${e.year ? `, ${e.year}` : ""}` });
        return;
      case "fileFailed":
        this.run = { ...r, fetchDone: r.fetchDone + 1 };
        this.push({ at: e.at, tone: "blocked", title: hostOf(e.url), text: `Couldn't get a file (${fileReason(e.reason)})` });
        return;
      case "runDone":
        this.run = { ...r, phase: "finished" };
        this.push({ at: e.at, tone: "info", title: "Run finished", text: `Took ${plural(e.minutes, "minute")}` });
        return;
      case "coverage":
        this.push({ at: e.at, tone: "info", title: "Coverage counted", text: e.text.replace(/ · /g, ", ") });
        return;
      case "failed":
        this.run = { ...r, phase: "failed" };
        this.push({ at: e.at, tone: "blocked", title: `The ${e.stage} step stopped with an error`, text: e.message.slice(0, 160) });
        return;
      default:
        return;
    }
  }

  /** A page from this URL was just saved to the HTTP cache: its site is being read now. */
  noteReading(url: string, at: number): void {
    const host = hostOf(url);
    if (host) this.readingHosts.set(host, at);
    this.pagePings.push(at);
    while (this.pagePings.length > 0 && this.pagePings[0] < at - 60_000) this.pagePings.shift();
  }

  private push(item: FeedItem): void {
    this.feed = [...this.feed, item].slice(-FEED_SIZE);
  }

  private codeOf(i: number, reading: Set<string>): string {
    const keys = this.schoolTargets[i];
    if (keys.length === 0) return CODE.nothing; // no website in the state file
    const res = keys.map((k) => this.results.get(k));
    if (res.some((x) => x?.status === "ok" && x.candidates > 0)) return CODE.found;
    if (keys.some((k) => reading.has(k))) return CODE.reading;
    if (res.some((x) => !x)) return CODE.waiting;
    const refused = res.some((x) => x!.status === "blocked" || x!.status === "robots");
    return refused && !res.some((x) => x!.status === "ok") ? CODE.blocked : CODE.nothing;
  }

  snapshot(now: number, logChangedAt: number | null): Snapshot {
    const reading = new Set<string>();
    for (const [host, at] of this.readingHosts) {
      if (now - at <= READING_MS) for (const k of this.byHost.get(host) ?? []) if (!this.results.has(k)) reading.add(k);
    }
    const r = this.run;
    // Whole-run counts from each site's latest result (they include sites finished before a restart).
    const done = [...this.runKeys].flatMap((k) => (this.results.has(k) ? [this.results.get(k)!] : []));
    const byLog = r.progressBase + r.sinceProgress;
    const sitesDone = r.phase === "crawling" ? Math.min(r.sitesTotal, Math.max(byLog, done.length)) : r.sitesTotal;
    const whole = this.runKeys.size > 0;
    const pagesRead = whole ? done.reduce((n, x) => n + x.pages, 0) : r.pages;
    const sitesWithLinks = whole ? done.filter((x) => x.status === "ok" && x.candidates > 0).length : r.withLinks;
    const sitesBlocked = whole ? done.filter((x) => x.status === "blocked" || x.status === "robots").length : r.blocked;
    const recent = r.siteTimes.filter((t) => t > now - SPEED_WINDOW_MS);
    const windowMin = Math.max(1, Math.min(SPEED_WINDOW_MS, now - r.startedAt) / 60_000);
    const sitesPerMinute = r.phase === "crawling" && recent.length >= 5 ? recent.length / windowMin : null;
    const minutesLeft = sitesPerMinute ? (r.sitesTotal - sitesDone) / sitesPerMinute : null;
    return {
      codes: this.schools.map((_, i) => this.codeOf(i, reading)).join(""),
      phase: r.phase,
      running: logChangedAt != null && now - logChangedAt < STALE_MS && r.phase !== "finished",
      lastLogAt: logChangedAt,
      sitesTotal: r.sitesTotal,
      sitesDone,
      schoolsInRun: r.schools,
      pagesRead,
      sitesWithLinks,
      sitesBlocked,
      sitesPerMinute,
      minutesLeft,
      pagesPerMinute: this.pagePings.filter((t) => t > now - 60_000).length,
      files: { chosen: r.chosen, toTry: r.toTry, done: r.fetchDone, read: r.filesRead },
      feed: [...this.feed].reverse(),
    };
  }
}

function siteWords(e: Extract<LogEvent, { kind: "site" }>): Pick<FeedItem, "tone" | "text"> {
  if (e.status === "ok" && e.candidates > 0) return { tone: "found", text: `Found ${plural(e.candidates, "handbook link")} in ${plural(e.pages, "page")}` };
  if (e.status === "ok") return { tone: "nothing", text: `Read ${plural(e.pages, "page")}, no handbook link` };
  if (e.status === "robots") return { tone: "blocked", text: "The site asks robots not to visit, so we didn't" };
  if (e.status === "blocked") return { tone: "blocked", text: `The site turned us away (${(e.detail ?? "").replace(/^blocked: /, "") || "blocked"})` };
  const d = e.detail ?? "";
  if (/HTTP 404/.test(d)) return { tone: "nothing", text: "The website address leads nowhere (404)" };
  if (/robots\.txt unreachable/.test(d)) return { tone: "nothing", text: "Couldn't check the site's robots.txt, so we stayed out" };
  if (/address check failed|DNS/i.test(d)) return { tone: "nothing", text: "The website address no longer exists" };
  return { tone: "nothing", text: "Couldn't reach the website" };
}

function fileReason(reason: string): string {
  const words: Record<string, string> = {
    robots: "robots.txt says no", blocked: "the site said no", http: "the link is broken", network: "network trouble",
    not_a_document: "not a document", too_large: "too large", bad_url: "bad link", redirects: "too many redirects",
  };
  return words[reason] ?? reason;
}
