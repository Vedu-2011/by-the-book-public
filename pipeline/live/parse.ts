// Crawl Live: turns one line of $DATA_DIR/run.log into a typed event. Pure, no I/O.
// Every line the pipeline writes has a kind here; anything else (a stack trace line, a new message) is "other"
// or "note", so the page never breaks on a line it doesn't know.

export type SiteStatus = "ok" | "unreachable" | "blocked" | "robots";

export type LogEvent =
  | { kind: "site"; at: number; status: SiteStatus; candidates: number; pages: number; scope: "school" | "district"; url: string; detail: string | null }
  | { kind: "findProgress"; at: number; done: number; total: number }
  | { kind: "findStart"; at: number; schools: number; sites: number }
  | { kind: "findDone"; at: number; sites: number; requests: number }
  | { kind: "findSummary"; at: number; text: string }
  | { kind: "fileRead"; at: number; fileKind: string; pages: number; textStatus: string; year: string | null; docId: string; url: string }
  | { kind: "fileFailed"; at: number; reason: string; detail: string; url: string }
  | { kind: "fetchProgress"; at: number; done: number; total: number }
  | { kind: "fetchStart"; at: number; chosen: number; alreadyDone: number; toTry: number }
  | { kind: "fetchDone"; at: number; requests: number }
  | { kind: "fetchSummary"; at: number; text: string }
  | { kind: "fetchManual"; at: number; ok: boolean }
  | { kind: "runStart"; at: number; schools: number; counties: number; countyNames: string[]; sites: number }
  | { kind: "runDone"; at: number; minutes: number }
  | { kind: "coverage"; at: number; text: string }
  | { kind: "failed"; at: number; stage: string; message: string }
  | { kind: "note"; at: number; text: string }
  | { kind: "other"; text: string };

const SITE = /^find (ok|unreachable|blocked|robots)\s+(\d+) cand\s+(\d+) pages\s+(school|district)\s+(\S+)(?:\s+\((.*)\))?\s*$/;
const FILE_OK = /^fetch ok\s+(\S+) (\d+)p (\S+) (\S+) ([0-9a-f]{16})\s+(\S+)\s*$/;
const FILE_FAIL = /^fetch FAIL (\w+): (.*?)\s{2,}(\S+)\s*$/;

export function parseLine(line: string): LogEvent {
  const m = line.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z) (.*)$/);
  if (!m) return { kind: "other", text: line };
  const at = Date.parse(m[1]);
  const msg = m[2];
  let r: RegExpMatchArray | null;
  if ((r = msg.match(SITE))) {
    return { kind: "site", at, status: r[1] as SiteStatus, candidates: Number(r[2]), pages: Number(r[3]), scope: r[4] as "school" | "district", url: r[5], detail: r[6] ?? null };
  }
  if ((r = msg.match(/^find progress (\d+)\/(\d+) sites/))) return { kind: "findProgress", at, done: Number(r[1]), total: Number(r[2]) };
  if ((r = msg.match(/^find start: (\d+) schools, (\d+) sites/))) return { kind: "findStart", at, schools: Number(r[1]), sites: Number(r[2]) };
  if ((r = msg.match(/^find done: (\d+) sites, (\d+) network requests/))) return { kind: "findDone", at, sites: Number(r[1]), requests: Number(r[2]) };
  if ((r = msg.match(/^find summary: (.*)$/))) return { kind: "findSummary", at, text: r[1] };
  if ((r = msg.match(FILE_OK))) {
    return { kind: "fileRead", at, fileKind: r[1], pages: Number(r[2]), textStatus: r[3], year: r[4] === "year?" ? null : r[4], docId: r[5], url: r[6] };
  }
  if ((r = msg.match(FILE_FAIL))) return { kind: "fileFailed", at, reason: r[1], detail: r[2], url: r[3] };
  if ((r = msg.match(/^fetch progress (\d+)\/(\d+)/))) return { kind: "fetchProgress", at, done: Number(r[1]), total: Number(r[2]) };
  if ((r = msg.match(/^fetch start: (\d+) files chosen, (\d+) already done, (\d+) to try/))) {
    return { kind: "fetchStart", at, chosen: Number(r[1]), alreadyDone: Number(r[2]), toTry: Number(r[3]) };
  }
  if ((r = msg.match(/^fetch done: (\d+) network requests/))) return { kind: "fetchDone", at, requests: Number(r[1]) };
  if ((r = msg.match(/^fetch summary: (.*)$/))) return { kind: "fetchSummary", at, text: r[1] };
  if ((r = msg.match(/^fetch manual (ok|FAIL)\b/))) return { kind: "fetchManual", at, ok: r[1] === "ok" };
  if ((r = msg.match(/^run start: (\d+) schools in (\d+) counties(?: \((.*)\))?, (\d+) sites\s*$/))) {
    const countyNames = (r[3] ?? "").split(", ").map((c) => c.replace(/ \d+$/, "").trim()).filter(Boolean);
    return { kind: "runStart", at, schools: Number(r[1]), counties: Number(r[2]), countyNames, sites: Number(r[4]) };
  }
  if ((r = msg.match(/^run done in (\d+) min/))) return { kind: "runDone", at, minutes: Number(r[1]) };
  if ((r = msg.match(/^coverage: (.*)$/))) return { kind: "coverage", at, text: r[1] };
  if ((r = msg.match(/^(\w+) failed: (.*)$/))) return { kind: "failed", at, stage: r[1], message: r[2] };
  return { kind: "note", at, text: msg };
}
