import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadCard } from "@/engine/card-files";
import { parseKeyCsv, parseLabels, readLevels, skippedDocReasons, type KeyLabel, type Level } from "@/scripts/bench";

// Inputs for the baseline (prompts/baseline-claude.md): the published reads, handbook text, and the three hidden sets.

export const DATA_DIR = process.env.DATA_DIR ?? "data";

export type PublishedDoc = { id: string; title: string; url: string; schoolYear: string | null };
export type PublishedFinding = { docId: string; ruleId: string; level: string; quote: string; page: number; cds: string };
export type PublishedRead = { state: string; docs: Map<string, PublishedDoc>; findings: PublishedFinding[]; textDir: string };

/** Every handbook and finding in a state's published results folder (public-data/live[/states/xx]/results). */
export async function readPublished(state: "CA" | "IL" | "MN" | "OK"): Promise<PublishedRead> {
  const sub = state.toLowerCase();
  const resultsDir = join(process.cwd(), state === "CA" ? "public-data/live/results" : `public-data/live/states/${sub}/results`);
  const textDir = state === "CA" ? join(DATA_DIR, "text") : join(DATA_DIR, `states/${sub}/text`);
  const docs = new Map<string, PublishedDoc>();
  const findings: PublishedFinding[] = [];
  for (const name of (await readdir(resultsDir)).filter((n) => n.endsWith(".json")).sort()) {
    const result = JSON.parse(await readFile(join(resultsDir, name), "utf8")) as {
      cds: string; docs: Array<{ id: string; title: string; url: string; schoolYear?: string | null }>; findings: PublishedFinding[];
    };
    for (const doc of result.docs) docs.set(doc.id, { id: doc.id, title: doc.title, url: doc.url, schoolYear: doc.schoolYear ?? null });
    for (const f of result.findings) findings.push({ docId: f.docId, ruleId: f.ruleId, level: f.level, quote: f.quote, page: f.page, cds: result.cds });
  }
  return { state, docs, findings, textDir };
}

export type Page = { page: number; text: string };

/** A handbook's pages from <textDir>/<docId>.jsonl, or null when the text was never saved. */
export async function readPages(textDir: string, docId: string): Promise<Page[] | null> {
  try {
    const source = await readFile(join(textDir, `${docId}.jsonl`), "utf8");
    return source.split(/\r?\n/).filter(Boolean).map((line) => {
      const row = JSON.parse(line) as Page;
      return { page: row.page, text: row.text };
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export type HiddenSet = {
  set: string; ruleId: string; benchDir: string; dataDir: string; predictionsPath: string;
};

export const HIDDEN_SETS: HiddenSet[] = [
  { set: "ca-recess-hidden-100", ruleId: "recess-punishment", benchDir: "bench", dataDir: DATA_DIR, predictionsPath: join(DATA_DIR, "bench-predictions.jsonl") },
  { set: "il", ruleId: "il-recess", benchDir: "bench/il", dataDir: join(DATA_DIR, "states/il"), predictionsPath: join(DATA_DIR, "states/il/bench-predictions.jsonl") },
  { set: "defiance2", ruleId: "defiance-suspension", benchDir: "bench/defiance2", dataDir: DATA_DIR, predictionsPath: join(DATA_DIR, "bench-predictions.jsonl") },
];

export type LoadedSet = HiddenSet & {
  lawCite: string;
  /** Hidden passages scored exactly as scripts/bench.ts scores By the Book: frozen, not skipped on purpose, engine decided. */
  scored: Array<{ passageId: string; docId: string; page: number; text: string }>;
  frozen: number;
  keys: Array<{ name: string; key: Map<string, KeyLabel> }>;
  byTheBook: Map<string, Level>;
};

/** Answer keys as scripts/bench.ts reads them: every labels-<name>.csv, with labels-dev-<name>.csv merged into <name>. */
async function readKeys(benchDir: string) {
  const files = (await readdir(benchDir)).filter((name) => /^labels-[\w-]+\.csv$/.test(name)).sort();
  const keyId = (name: string) => name.slice("labels-".length, -".csv".length).replace(/^dev-/, "");
  return Promise.all([...new Set(files.map(keyId))].map(async (name) => {
    const csvs = await Promise.all(files.filter((f) => keyId(f) === name).map((f) => readFile(join(benchDir, f), "utf8")));
    return { name, key: new Map(csvs.flatMap((csv) => [...parseKeyCsv(csv)])) };
  }));
}

export async function loadHiddenSet(spec: HiddenSet): Promise<LoadedSet> {
  const benchDir = join(process.cwd(), spec.benchDir);
  const [labelsCsv, splitText, predictionText, card, keys] = await Promise.all([
    readFile(join(benchDir, "to-label.csv"), "utf8"), readFile(join(benchDir, "split.json"), "utf8"),
    readFile(spec.predictionsPath, "utf8"), loadCard(spec.ruleId), readKeys(benchDir),
  ]);
  const rows = parseLabels(labelsCsv);
  const split = JSON.parse(splitText) as { frozen: string[] };
  const rowIds = new Set(rows.map((row) => row.passageId));
  const byTheBook = new Map([...readLevels(predictionText)].filter(([id]) => rowIds.has(id)));
  const reasons = await skippedDocReasons(spec.dataDir, card.appliesFrom);
  const byId = new Map(rows.map((row) => [row.passageId, row] as const));
  const scored = split.frozen
    .map((id) => byId.get(id))
    .filter((row): row is NonNullable<typeof row> => Boolean(row) && !reasons.has(row!.docId) && byTheBook.has(row!.passageId))
    .map((row) => ({ passageId: row.passageId, docId: row.docId, page: row.page, text: row.text }));
  return { ...spec, lawCite: card.law.cite, scored, frozen: split.frozen.length, keys, byTheBook };
}
