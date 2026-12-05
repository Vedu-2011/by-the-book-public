import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DocSchema, PassageSchema } from "@/lib/schema";
import { shortlist } from "@/engine/retrieve";
import { passageIdFor } from "@/engine/bench";
import { isLikelyHandbook } from "@/engine/handbook";
import { readCurrentDocIds } from "@/engine/current-picks";
import { loadAllCards } from "@/engine/card-files";

const DEFAULT_DATA_DIR = "data";
const DEFAULT_OUTPUT = join(process.cwd(), "bench/to-label.csv");
const PERSONAL_CONTACT = /[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?\d[\d ().-]{7,}\d)/;

async function readJsonl(path: string): Promise<unknown[]> {
  let source: string;
  try { source = await readFile(path, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  return source.split(/\r?\n/).filter(Boolean).map((line, i) => {
    try { return JSON.parse(line); } catch { throw new Error(`Invalid JSON on line ${i + 1} of ${path}`); }
  });
}

async function readPages(dataDir: string, docId: string) {
  for (const path of [join(dataDir, `text/${docId}.jsonl`), join(dataDir, `text/${docId}.json`), join(dataDir, `manual/text/${docId}.jsonl`), join(dataDir, `manual/text/${docId}.json`)]) {
    try {
      const source = await readFile(path, "utf8");
      const pages: unknown[] = path.endsWith(".jsonl")
        ? source.split(/\r?\n/).filter(Boolean).map((line, i) => { try { return JSON.parse(line); } catch { throw new Error(`Invalid page JSONL row ${i + 1}.`); } })
        : (() => { const raw: unknown = JSON.parse(source); return Array.isArray(raw) ? raw : raw && typeof raw === "object" && "pages" in raw && Array.isArray(raw.pages) ? raw.pages : []; })();
      return pages.map((item, i) => PassageSchema.parse(typeof item === "string" ? { docId, page: i + 1, text: item } : item && typeof item === "object" ? { docId, ...item } : item));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw error;
    }
  }
  return [];
}

function csv(value: string) { return `"${value.replaceAll('"', '""')}"`; }
function shuffle<T>(items: T[], seed: number) {
  let state = seed >>> 0;
  const random = () => { state = (1664525 * state + 1013904223) >>> 0; return state / 0x100000000; };
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Options. `ruleId` = sample only that card's shortlist (drafts allowed, for a new card's bench); default = every "on" card. */
export type SampleOptions = { dataDir?: string; outputPath?: string; count?: number; seed?: number; ruleId?: string; devCount?: number };

/** bench/<first word of the rule id>/to-label.csv for a single rule, e.g. defiance-suspension → bench/defiance/. */
export function ruleBenchDir(ruleId: string): string {
  return join(process.cwd(), "bench", ruleId.split("-")[0]);
}

export async function sampleForLabels(options: SampleOptions = {}) {
  const dataDir = options.dataDir ?? process.env.DATA_DIR ?? DEFAULT_DATA_DIR;
  const outputPath = options.outputPath ?? (options.ruleId ? join(ruleBenchDir(options.ruleId), "to-label.csv") : DEFAULT_OUTPUT);
  const docLines = [...await readJsonl(join(dataDir, "documents.jsonl")), ...await readJsonl(join(dataDir, "manual/documents.jsonl"))];
  const manualDocIds = new Set((await readJsonl(join(dataDir, "manual/documents.jsonl"))).map((row) => DocSchema.parse(row).id));
  const currentDocIds = await readCurrentDocIds(dataDir);
  const docs = docLines.map((row) => DocSchema.parse(row)).filter((doc) => doc.textStatus === "ok" && (!currentDocIds || currentDocIds.has(doc.id) || manualDocIds.has(doc.id)));
  const cards = (await loadAllCards())
    .filter((card) => options.ruleId ? card.id === options.ruleId : card.status === "on");
  if (options.ruleId && cards.length === 0) throw new Error(`No rule card with id ${options.ruleId} in engine/cards.`);
  const candidates = new Map<string, { passageId: string; docId: string; page: number; text: string }>();
  for (const doc of docs) {
    const pages = await readPages(dataDir, doc.id);
    if (!isLikelyHandbook(doc, pages)) continue;
    // One rule's bench: skip files the engine skips on purpose for that law (school years before it applies).
    if (options.ruleId && doc.schoolYear && cards.every((card) => doc.schoolYear!.slice(0, 4) < card.appliesFrom.slice(0, 4))) continue;
    for (const page of pages) {
      for (const card of cards) {
        for (const passage of shortlist(page, card)) {
          if (PERSONAL_CONTACT.test(passage.text)) continue;
          const passageId = passageIdFor(passage, card.id);
          candidates.set(passageId, { passageId, docId: doc.id, page: passage.page, text: passage.text });
        }
      }
    }
  }
  const count = options.count ?? 150;
  const chosen = shuffle([...candidates.values()], options.seed ?? Date.now()).slice(0, count);
  if (chosen.length < count) throw new Error(`Only ${chosen.length} unique passages are available; ${count} requested.`);
  const devCount = Math.min(options.devCount ?? 50, chosen.length);
  const split = { dev: chosen.slice(0, devCount).map((row) => row.passageId), frozen: chosen.slice(devCount).map((row) => row.passageId) };
  const lines = ["passageId,docId,page,text,label,labeler,date", ...chosen.map((row) => [row.passageId, row.docId, String(row.page), row.text, "", "", ""].map(csv).join(","))];
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${lines.join("\n")}\n`, "utf8");
  await writeFile(join(dirname(outputPath), "split.json"), `${JSON.stringify(split, null, 2)}\n`, "utf8");
  return { selected: chosen.length, dev: split.dev.length, frozen: split.frozen.length, outputPath };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const value = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
  sampleForLabels({
    dataDir: value("--data-dir"), outputPath: value("--output"), ruleId: value("--rule"),
    count: value("--count") ? Number(value("--count")) : undefined, seed: value("--seed") ? Number(value("--seed")) : undefined,
    devCount: value("--dev") ? Number(value("--dev")) : undefined,
  })
    .then((result) => console.log(`Selected ${result.selected} passages (${result.dev} dev, ${result.frozen} frozen) → ${result.outputPath}`))
    .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
