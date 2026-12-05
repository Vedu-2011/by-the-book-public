// Crawl Live: the log parser, the live state and the read-only promise. Made-up schools and sites only;
// one test also reads the real $DATA_DIR/run.log when it exists on this computer.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { School } from "@/lib/schema";
import type { District } from "@/pipeline/directory/parse";
import { parseLine, type LogEvent } from "@/pipeline/live/parse";
import { CODE, LiveState, STALE_MS } from "@/pipeline/live/state";

const T = "2026-11-25T22:00:00.000Z";
const LINES: [string, LogEvent["kind"]][] = [
  [`${T} run start: 3 schools in 1 counties (Madeup 3), 3 sites`, "runStart"],
  [`${T} find start: 3 schools, 3 sites`, "findStart"],
  [`${T} find ok            6 cand 40 pages  district https://www.madeup-usd.example.org/`, "site"],
  [`${T} find ok            0 cand 14 pages  school   https://maple.example.org/`, "site"],
  [`${T} find unreachable   0 cand  0 pages  school   https://oak.example.org/lincoln  (http: HTTP 404)`, "site"],
  [`${T} find blocked       0 cand  0 pages  school   https://pine.example.org/  (blocked: bot check page)`, "site"],
  [`${T} find robots        0 cand  0 pages  school   https://elm.example.org/  (robots: robots.txt disallows)`, "site"],
  [`${T} find progress 25/4063 sites`, "findProgress"],
  [`${T} find done: 26 sites, 743 network requests this run`, "findDone"],
  [`${T} find summary: 20 schools · own-site candidate 7 · district candidate only 5 · none 8 · 122 candidate lines`, "findSummary"],
  [`${T} fetch start: 36 files chosen, 0 already done, 36 to try`, "fetchStart"],
  [`${T} fetch ok   html 2p ok 2026-27 375e5f98122c30d1  https://maple.example.org/handbook/`, "fileRead"],
  [`${T} fetch ok   pdf 15p scanned year? 7934e14d0acbcd1a  https://maple.example.org/h.pdf`, "fileRead"],
  [`${T} fetch FAIL robots: robots.txt disallows  https://files.example.org/x.pdf`, "fileFailed"],
  [`${T} fetch FAIL not_a_document: got text/html  https://maple.example.org/files/login.pdf`, "fileFailed"],
  [`${T} fetch progress 25/36`, "fetchProgress"],
  [`${T} fetch done: 16 network requests this run`, "fetchDone"],
  [`${T} fetch summary: 33 documents (ok 33, scanned 0, failed 0), 38 links`, "fetchSummary"],
  [`${T} fetch manual ok {"id":"ee1de6430465204f"}`, "fetchManual"],
  [`${T} coverage: tried 3 · candidate 2 · own 1 · district 0 · scanned 0 · blocked 1 · none 1`, "coverage"],
  [`${T} run done in 109 min`, "runDone"],
  [`${T} run failed: Error: disk full`, "failed"],
  [`    at main (pipeline/run.ts:12:3)`, "other"],
];

describe("parseLine", () => {
  it("knows every kind of line the pipeline writes", () => {
    for (const [line, kind] of LINES) expect(parseLine(line).kind, line).toBe(kind);
  });

  it("reads the details out of a site line and a file line", () => {
    expect(parseLine(LINES[4][0])).toMatchObject({ status: "unreachable", candidates: 0, pages: 0, scope: "school", url: "https://oak.example.org/lincoln", detail: "http: HTTP 404" });
    expect(parseLine(LINES[2][0])).toMatchObject({ status: "ok", candidates: 6, pages: 40, scope: "district", detail: null });
    expect(parseLine(LINES[12][0])).toMatchObject({ fileKind: "pdf", pages: 15, textStatus: "scanned", year: null, docId: "7934e14d0acbcd1a" });
    expect(parseLine(LINES[0][0])).toMatchObject({ schools: 3, countyNames: ["Madeup"], sites: 3 });
  });

  const realLog = path.join(process.env.DATA_DIR ?? "data", "run.log");
  it.skipIf(!fs.existsSync(realLog))("handles every line in the real run.log (no unknown messages)", () => {
    const lines = fs.readFileSync(realLog, "utf8").split("\n").filter(Boolean);
    const unknown = lines.filter((l) => /^\d{4}-\d\d-\d\dT/.test(l) && parseLine(l).kind === "note");
    expect(unknown).toEqual([]);
    expect(lines.filter((l) => parseLine(l).kind === "site").length).toBeGreaterThan(0);
  });
});

const D = "99000010000000";
const school = (n: number, over: Partial<School> = {}): School => ({
  cds: `9900001000000${n}`, name: `Test School ${n}`, district: "Madeup Unified", districtCds: D, county: "Madeup",
  city: "Faketown", gradeLow: "K", gradeHigh: "5", charter: true, website: `https://s${n}.example.org/`, lat: 37, lng: -121, ...over,
});
const districts: District[] = [{ cds: D, name: "Madeup Unified", county: "Madeup", website: "https://d.example.org/" }];
const site = (status: string, cand: number, scope: string, url: string, detail = "") =>
  parseLine(`${T} find ${status.padEnd(11)} ${String(cand).padStart(3)} cand 10 pages  ${scope.padEnd(8)} ${url}${detail ? `  (${detail})` : ""}`);

describe("LiveState", () => {
  const schools = [school(1), school(2), school(3), school(4), school(5, { charter: false, website: null }), school(6, { website: null })];
  const now = Date.parse(T) + 1000;

  it("colors each school by what happened on its sites", () => {
    const s = new LiveState(schools, districts);
    s.apply(parseLine(`${T} run start: 6 schools in 1 counties (Madeup 6), 5 sites`));
    s.apply(site("ok", 3, "school", "https://s1.example.org/"));
    s.apply(site("blocked", 0, "school", "https://s2.example.org/", "blocked: bot check page"));
    s.apply(site("ok", 0, "school", "https://s3.example.org/"));
    s.noteReading("https://s4.example.org/page", now);
    const snap = s.snapshot(now, now);
    // 5 is district-run with no website of its own: it waits for the district site. 6 is a charter with no website.
    expect(snap.codes).toBe([CODE.found, CODE.blocked, CODE.nothing, CODE.reading, CODE.waiting, CODE.nothing].join(""));
    expect(snap).toMatchObject({ phase: "crawling", running: true, sitesTotal: 5, sitesDone: 3, sitesWithLinks: 1, sitesBlocked: 1, pagesRead: 30 });
    expect(snap.feed[0]).toMatchObject({ title: "Test School 3", text: "Read 10 pages, no handbook link" });
    expect(snap.feed.find((f) => f.title === "Test School 2")!.text).toBe("The site turned us away (bot check page)");
  });

  it("names a district site by its district and lights its schools", () => {
    const s = new LiveState(schools, districts);
    s.apply(site("ok", 2, "district", "https://d.example.org/"));
    const snap = s.snapshot(now, now);
    expect(snap.codes[4]).toBe(CODE.found);
    expect(snap.feed[0].title).toBe("Madeup Unified");
  });

  it("keeps two districts that list the same website apart", () => {
    const D2 = "99000020000000";
    const two = [school(1, { charter: false, website: null }), school(2, { charter: false, website: null, districtCds: D2, cds: "99000020000002" })];
    const ds: District[] = [...districts, { cds: D2, name: "Second District", county: "Madeup", website: "https://d.example.org/" }];
    const s = new LiveState(two, ds);
    s.apply(site("ok", 2, "district", "https://d.example.org/"));
    expect(s.snapshot(now, now).codes).toBe(CODE.found + CODE.waiting);
    s.apply(site("ok", 0, "district", "https://d.example.org/"));
    expect(s.snapshot(now, now).codes).toBe(CODE.found + CODE.nothing);
  });

  it("keeps whole-run counts across a restart of the crawl", () => {
    const s = new LiveState(schools, districts);
    s.apply(parseLine(`${T} run start: 6 schools in 1 counties (Madeup 6), 5 sites`));
    s.apply(site("ok", 3, "school", "https://s1.example.org/"));
    s.apply(site("ok", 1, "school", "https://s2.example.org/"));
    s.apply(parseLine(`${T} run start: 6 schools in 1 counties (Madeup 6), 5 sites`)); // restarted
    s.apply(site("ok", 0, "school", "https://s3.example.org/"));
    expect(s.snapshot(now, now)).toMatchObject({ sitesDone: 3, sitesWithLinks: 2, pagesRead: 30 });
  });

  it("says the crawl is not running when run.log hasn't changed for 2 minutes, and when it finished", () => {
    const s = new LiveState(schools, districts);
    s.apply(parseLine(`${T} run start: 6 schools in 1 counties (Madeup 6), 5 sites`));
    expect(s.snapshot(now, now - STALE_MS - 1000).running).toBe(false);
    expect(s.snapshot(now, now - 30_000).running).toBe(true);
    s.apply(parseLine(`${T} run done in 3 min`));
    expect(s.snapshot(now, now)).toMatchObject({ phase: "finished", running: false });
  });

  it("switches to the download count once the crawl part is done", () => {
    const s = new LiveState(schools, districts);
    s.apply(parseLine(`${T} run start: 6 schools in 1 counties (Madeup 6), 5 sites`));
    s.apply(parseLine(`${T} fetch start: 9 files chosen, 4 already done, 5 to try`));
    s.apply(parseLine(`${T} fetch ok   pdf 15p ok 2026-27 7934e14d0acbcd1a  https://s1.example.org/h.pdf`));
    expect(s.snapshot(now, now)).toMatchObject({ phase: "downloading", files: { chosen: 9, toTry: 5, done: 1, read: 1 } });
  });
});

describe("read-only promise", () => {
  it("the live page code never writes files, starts processes or signals the crawl, and only listens on this computer", () => {
    const dir = path.join(process.cwd(), "pipeline/live");
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".ts"))) {
      const src = fs.readFileSync(path.join(dir, f), "utf8");
      expect(src, f).not.toMatch(/writeFile|appendFile|createWriteStream|rmSync|unlink|mkdir|renameSync|child_process|process\.kill|"w"|'w'/);
    }
    expect(fs.readFileSync(path.join(dir, "server.ts"), "utf8")).toMatch(/\.listen\(PORT, "127\.0\.0\.1"/);
  });
});
