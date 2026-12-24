import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { hasWord, quoteInText, seededPick } from "@/engine/bench/baseline";
import { allocate, gradesOverlap, hexIds } from "@/engine/bench/whole-v2";
import { loadCard } from "@/engine/card-files";
import { DATA_DIR, readPages, type Page } from "@/scripts/baseline-data";
import { skippedDocReasons } from "@/scripts/bench";

// Step 1 of job 081b: the held-out handbooks ($0). Never reads any system's answer except By the Book's published clear
// findings, which only decide the stratum ("known" = has a verified clear finding, "clean" = has none).

export const SEED = "whole-v2-2026-12-23";
/** The job asked for ~40 known + ~60 clean. Known is capped by what is held out; clean fills the rest up to 100. */
export const TARGET = { total: 100, known: 40 };
/**
 * Files in bench/ that are NOT a labeled or scored set: the logic check's run over every live clear/possible page, with no
 * answer key ("labels": {}). It lists every handbook By the Book flags, so counting it would leave no "known" handbook.
 */
export const UNLABELED_RUNS = ["logic/results-live.jsonl"];
export const STATES = {
  CA: { ruleId: "recess-punishment", results: "public-data/live/results", schools: "public-data/live/schools.json", dataDir: DATA_DIR, text: join(DATA_DIR, "text") },
  IL: { ruleId: "il-recess", results: "public-data/live/states/il/results", schools: "public-data/live/states/il/schools.json", dataDir: join(DATA_DIR, "states/il"), text: join(DATA_DIR, "states/il/text") },
} as const;
export type StateCode = keyof typeof STATES;

export type KnownQuote = { page: number; quote: string };
export type PickedDoc = {
  docId: string; state: StateCode; ruleId: string; stratum: "known" | "clean"; title: string; url: string; schoolYear: string | null;
  pages: number; schools: number; grades: string[]; known: KnownQuote[];
};
export type Picked = {
  seed: string; generatedAt: string; target: typeof TARGET; excludedIds: number;
  pools: Record<StateCode, { inScope: number; known: number; clean: number; skipped: number; noText: number }>;
  allocation: { known: Record<string, number>; clean: Record<string, number> };
  docs: PickedDoc[];
};

type ResultFile = { cds: string; docs?: Array<{ id: string; title: string; url: string; schoolYear?: string | null }>; findings?: Array<{ docId: string; ruleId: string; level: string; quote: string; page: number }> };
type School = { cds: string; gradeLow: string | null; gradeHigh: string | null };

/** Every 16-hex id in every file under bench/: the handbooks and passages earlier tuning or tests used. */
export async function excludedIds(root = join(process.cwd(), "bench")): Promise<Set<string>> {
  const ids = new Set<string>();
  const skip = new Set(UNLABELED_RUNS.map((f) => join(root, f)));
  const walk = async (dir: string): Promise<void> => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (!skip.has(path)) for (const id of hexIds(await readFile(path, "utf8"))) ids.add(id);
    }
  };
  await walk(root);
  return ids;
}

async function statePools(code: StateCode, excluded: Set<string>) {
  const s = STATES[code];
  const card = await loadCard(s.ruleId);
  const schools = new Map((JSON.parse(await readFile(join(process.cwd(), s.schools), "utf8")) as School[]).map((x) => [x.cds, x] as const));
  const docs = new Map<string, { title: string; url: string; schoolYear: string | null; schools: Set<string>; grades: Set<string>; inScope: boolean }>();
  const clear = new Map<string, KnownQuote[]>();
  const anyFinding = new Set<string>();
  for (const name of (await readdir(join(process.cwd(), s.results))).filter((n) => n.endsWith(".json")).sort()) {
    const r = JSON.parse(await readFile(join(process.cwd(), s.results, name), "utf8")) as ResultFile;
    const school = schools.get(r.cds);
    const inScope = Boolean(school && gradesOverlap(school.gradeLow, school.gradeHigh, card.scope.gradeLow, card.scope.gradeHigh));
    for (const d of r.docs ?? []) {
      const row = docs.get(d.id) ?? { title: d.title, url: d.url, schoolYear: d.schoolYear ?? null, schools: new Set<string>(), grades: new Set<string>(), inScope: false };
      row.schools.add(r.cds);
      if (school) row.grades.add(`${school.gradeLow}-${school.gradeHigh}`);
      row.inScope ||= inScope;
      docs.set(d.id, row);
    }
    for (const f of r.findings ?? []) {
      if (f.ruleId !== s.ruleId) continue;
      anyFinding.add(f.docId);
      if (f.level !== "clear") continue;
      const list = clear.get(f.docId) ?? [];
      if (!list.some((k) => k.page === f.page && k.quote === f.quote)) list.push({ page: f.page, quote: f.quote });
      clear.set(f.docId, list);
    }
  }
  const skipped = await skippedDocReasons(s.dataDir, card.appliesFrom);
  const known: string[] = [], clean: string[] = [];
  const pagesOf = new Map<string, Page[]>();
  let skippedCount = 0, noText = 0, inScopeCount = 0;
  for (const [id, d] of [...docs].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!d.inScope || excluded.has(id)) continue;
    if (skipped.has(id)) { skippedCount += 1; continue; }
    const pages = await readPages(s.text, id);
    if (!pages || pages.length === 0) { noText += 1; continue; }
    inScopeCount += 1;
    pagesOf.set(id, pages);
    const quotes = clear.get(id);
    if (quotes) {
      if (quotes.some((k) => quoteInText(k.quote, pages.find((p) => p.page === k.page)?.text ?? ""))) known.push(id);
    } else if (!anyFinding.has(id) && pages.some((p) => hasWord(p.text, "recess"))) clean.push(id);
  }
  return { code, ruleId: s.ruleId, docs, clear, pagesOf, known, clean, stats: { inScope: inScopeCount, known: known.length, clean: clean.length, skipped: skippedCount, noText } };
}

export async function pickHeldOut(): Promise<Picked> {
  const excluded = await excludedIds();
  const pools = await Promise.all((Object.keys(STATES) as StateCode[]).map((c) => statePools(c, excluded)));
  const knownAlloc = allocate(TARGET.known, Object.fromEntries(pools.map((p) => [p.code, p.known.length])));
  const knownTotal = Object.values(knownAlloc).reduce((n, k) => n + k, 0);
  const cleanAlloc = allocate(TARGET.total - knownTotal, Object.fromEntries(pools.map((p) => [p.code, p.clean.length])));
  const docs: PickedDoc[] = [];
  for (const p of pools) {
    for (const [stratum, ids, n] of [["known", p.known, knownAlloc[p.code]], ["clean", p.clean, cleanAlloc[p.code]]] as const) {
      for (const id of seededPick(ids, (x) => x, `${SEED}:${p.code}:${stratum}`, n)) {
        const d = p.docs.get(id)!;
        const pages = p.pagesOf.get(id)!;
        docs.push({ docId: id, state: p.code, ruleId: p.ruleId, stratum, title: d.title, url: d.url, schoolYear: d.schoolYear,
          pages: pages.length, schools: d.schools.size, grades: [...d.grades].sort(),
          known: stratum === "known" ? (p.clear.get(id) ?? []).filter((k) => quoteInText(k.quote, pages.find((pg) => pg.page === k.page)?.text ?? "")).sort((a, b) => a.page - b.page) : [] });
      }
    }
  }
  return { seed: SEED, generatedAt: new Date().toISOString(), target: TARGET, excludedIds: excluded.size,
    pools: Object.fromEntries(pools.map((p) => [p.code, p.stats])) as Picked["pools"],
    allocation: { known: knownAlloc, clean: cleanAlloc }, docs };
}
