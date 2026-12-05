import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

type Doc = { id: string; url: string; title: string; schoolYear?: string; textStatus?: string; kind?: string; fetchedAt?: string };
type ResultDoc = { id: string; url: string; title: string; schoolYear?: string; textStatus?: string; kind?: string; fetchedAt?: string };
type Hit = { law: string; pattern: string; id: string; title: string; year: string; page: number; url: string; quote: string };
const DATA = process.env.DATA_DIR ?? "data";
const ROOT = process.cwd();
const SEED = 20261129;
const RULES = [
  { id: "il-hair", state: "IL", effective: "2022-01-01", patterns: [
    ["protective style near restriction", /\b(?:braids?|locks?|locs?|twists?|dreadlocks?|afros?|cornrows?|bantu knots?|hair|hairstyles?)\b.{0,120}\b(?:prohibit\w*|not allowed|must not|shall not|banned|restricted|disciplin\w*|cut|shav\w*)\b|\b(?:prohibit\w*|not allowed|must not|shall not|banned|restricted|disciplin\w*|cut|shav\w*)\b.{0,120}\b(?:braids?|locks?|locs?|twists?|dreadlocks?|afros?|cornrows?|bantu knots?|hair|hairstyles?)\b/gi],
  ] },
  { id: "ca-meal-debt", state: "CA", effective: "2019-10-12", patterns: [
    ["meal restriction or debt language", /\b(?:meal|lunch|breakfast|cafeteria|food account)\b.{0,120}\b(?:negative balance|debt|unpaid|alternate meal|cheese sandwich|denied|will not be served|cannot (?:get|receive|purchase)|may not (?:get|receive|purchase)|collect|collection|pay|payment)\b|\b(?:negative balance|debt|unpaid|alternate meal|cheese sandwich|denied|will not be served|cannot (?:get|receive|purchase)|may not (?:get|receive|purchase)|collect|collection|pay|payment)\b.{0,120}\b(?:meal|lunch|breakfast|cafeteria|food account)\b/gi],
  ] },
  { id: "ca-fees", state: "CA", effective: "2013-01-01", patterns: [
    ["payment tied to class or activity", /\b(?:fee|fees|deposit|donation|must pay|required purchase|charged|payment)\b.{0,110}\b(?:class|course|lab|uniform|suppl(?:y|ies)|activity|sport|team|materials|equipment|participat\w*)\b|\b(?:class|course|lab|uniform|suppl(?:y|ies)|activity|sport|team|materials|equipment|participat\w*)\b.{0,110}\b(?:fee|fees|deposit|donation|must pay|required purchase|charged|payment)\b/gi],
  ] },
  { id: "ca-hair", state: "CA", effective: "2025-01-01", patterns: [
    ["protective style near restriction", /\b(?:braids?|locs?|locks?|twists?|afros?|cornrows?|bantu knots?|hair texture|hair|hairstyles?)\b.{0,120}\b(?:prohibit\w*|not allowed|must not|shall not|banned|restricted|disciplin\w*|cut|shav\w*)\b|\b(?:prohibit\w*|not allowed|must not|shall not|banned|restricted|disciplin\w*|cut|shav\w*)\b.{0,120}\b(?:braids?|locs?|locks?|twists?|afros?|cornrows?|bantu knots?|hair texture|hair|hairstyles?)\b/gi],
  ] },
] as const;
const readLines = async <T>(path: string): Promise<T[]> => {
  try { return (await readFile(path, "utf8")).split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
};
export const yearStart = (year: string) => /^(\d{4})/.exec(year)?.[1] ?? "";
export const eligible = (schoolYear: string | undefined, effective: string) => {
  const year = Number(yearStart(schoolYear ?? ""));
  const lawYear = Number(effective.slice(0, 4));
  if (!Number.isFinite(year) || year < lawYear) return false;
  // School-year start alone cannot show that a same-calendar-year edition post-dates a non-January effective date.
  if (year === lawYear && effective.slice(5) !== "01-01") return false;
  return true;
};
export const excerpt = (text: string, index: number, length: number) => text.slice(Math.max(0, index - 90), Math.min(text.length, index + length + 90))
  .replace(/\s+/g, " ").trim().slice(0, 500)
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email redacted]")
  .replace(/(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}/g, "[phone redacted]");
export const uniquePassages = <T extends { id: string; page: number; quote: string }>(items: T[]): T[] => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${item.id}\u0000${item.page}\u0000${item.quote}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const seededShuffle = <T,>(items: T[], seed: number): T[] => {
  let state = seed >>> 0;
  const next = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 0x100000000; };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [copy[i], copy[j]] = [copy[j]!, copy[i]!]; }
  return copy;
};
async function loadedDocs(state: string): Promise<Doc[]> {
  const directory = state === "IL" ? join(ROOT, "public-data/live/states/il/results") : join(ROOT, "public-data/live/results");
  const byId = new Map<string, Doc>();
  for (const file of await readdir(directory)) {
    if (!file.endsWith(".json")) continue;
    const result = JSON.parse(await readFile(join(directory, file), "utf8")) as { docs?: ResultDoc[] };
    for (const doc of result.docs ?? []) if (doc.textStatus === "ok") byId.set(doc.id, doc);
  }
  return [...byId.values()];
}
async function collect(law: typeof RULES[number], docs: Doc[]): Promise<{ perPattern: Record<string, number>; candidates: Map<string, Hit[]> }> {
  const candidates = new Map<string, Hit[]>();
  const perPattern: Record<string, Set<string>> = Object.fromEntries(law.patterns.map(([name]) => [name, new Set<string>()]));
  for (const doc of docs) {
    if (!eligible(doc.schoolYear, law.effective)) continue;
    const stateData = law.state === "IL" ? join(DATA, "states/il") : DATA;
    const path = join(stateData, "text", `${doc.id}.jsonl`);
    const pages = await readLines<{ page: number; text: string }>(path);
    let htmlLinks: { page: number; url: string }[] = [];
    if (doc.kind === "html") {
      try { htmlLinks = JSON.parse(await readFile(join(stateData, "raw", `${doc.id}.pages.json`), "utf8")) as { page: number; url: string }[]; }
      catch { /* fall back to the source URL if no page map was saved */ }
    }
    for (const [name, regex] of law.patterns) for (const page of pages) {
      regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(page.text))) {
        perPattern[name].add(doc.id);
        const rows = candidates.get(doc.id) ?? [];
        rows.push({ law: law.id, pattern: name, id: doc.id, title: doc.title, year: doc.schoolYear ?? "unknown", page: page.page, url: htmlLinks.find((row) => row.page === page.page)?.url ?? doc.url, quote: excerpt(page.text, match.index, match[0].length) });
        candidates.set(doc.id, rows);
        if (!match[0].length) regex.lastIndex++;
      }
    }
  }
  return { perPattern: Object.fromEntries(Object.entries(perPattern).map(([name, ids]) => [name, ids.size])), candidates };
}
export async function runPrecount() {
  const output: Record<string, unknown> = { readDate: "2026-11-29", seed: SEED, measuredUsdPerPassage: 0.00034, rules: [] };
  const rows: unknown[] = [];
  for (const law of RULES) {
    const docs = await loadedDocs(law.state);
    const { perPattern, candidates } = await collect(law, docs);
    const uniqueWindows = uniquePassages([...candidates.values()].flat());
    const passages = seededShuffle(uniqueWindows, SEED + law.id.length).slice(0, 20);
    rows.push({ id: law.id, state: law.state, effective: law.effective, countedHandbooks: docs.filter((doc) => eligible(doc.schoolYear, law.effective)).length, patternCounts: perPattern, candidateHandbooks: candidates.size, passageCandidates: uniqueWindows.length, passages });
  }
  output.rules = rows;
  await writeFile(join(ROOT, "docs/laws/precount-scan.json"), `${JSON.stringify(output, null, 2)}\n`);
  console.log(JSON.stringify(rows.map((row) => { const r = row as { id: string; countedHandbooks: number; patternCounts: Record<string, number>; candidateHandbooks: number; passageCandidates: number }; return { ...r, costAtMeasuredUsdPerPassage: +(r.passageCandidates * 0.00034).toFixed(4) }; }), null, 2));
}
if (process.argv[1]?.endsWith("precount.ts")) void runPrecount();
