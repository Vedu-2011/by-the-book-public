// What the engine called on every passage it read, for each live law: clear / worth a look / can't tell / none.
// $0: no AI calls. Reads the engine's saved labels ($DATA_DIR/bench-predictions.jsonl) and the AI reader's saved
// answers ($DATA_DIR/recordings), for California and Illinois.
// Usage: npx tsx scripts/calls.ts [--data-dir <DATA_DIR>] [--out public-data/live/calls.json]
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { CallsFileSchema, countCalls, type CallsLaw, type Prediction, type ReaderVerdict } from "@/lib/ui/calls";

const DEFAULT_DATA_DIR = process.env.DATA_DIR ?? "data";
const DEFAULT_OUT = join(process.cwd(), "public-data/live/calls.json");

/** The laws the live site publishes findings for, and the data folder each one's reads are in. */
export const LIVE_LAWS: { ruleId: string; state: string; dir: (dataDir: string) => string }[] = [
  { ruleId: "recess-punishment", state: "CA", dir: (d) => d },
  { ruleId: "defiance-suspension", state: "CA", dir: (d) => d },
  { ruleId: "il-recess", state: "IL", dir: (d) => join(d, "states/il") },
  { ruleId: "mn-recess", state: "MN", dir: (d) => join(d, "states/mn") },
  { ruleId: "ok-recess", state: "OK", dir: (d) => join(d, "states/ok") },
];

interface PredictionRow {
  passageId: string;
  docId: string;
  page: number;
  ruleId: string;
  prediction: Prediction;
}

async function readPredictions(dir: string): Promise<PredictionRow[]> {
  const text = await readFile(join(dir, "bench-predictions.jsonl"), "utf8");
  return text.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as PredictionRow);
}

/** The reader's saved verdict for one passage (same key run-engine.ts records under), or null if none is saved. */
async function readVerdict(dir: string, names: Set<string>, row: PredictionRow): Promise<ReaderVerdict> {
  const name = `${encodeURIComponent(`${row.docId}:${row.page}:${row.ruleId}:${row.passageId}`)}.json`;
  if (!names.has(name)) return null;
  const saved = JSON.parse(await readFile(join(dir, "recordings", name), "utf8")) as { reading?: { verdict?: string } };
  const verdict = saved.reading?.verdict;
  return verdict === "conflict" || verdict === "no_conflict" || verdict === "unclear" ? verdict : null;
}

export async function buildCalls(dataDir: string): Promise<CallsLaw[]> {
  const laws: CallsLaw[] = [];
  for (const law of LIVE_LAWS) {
    const dir = law.dir(dataDir);
    const names = new Set(await readdir(join(dir, "recordings")));
    const rows = (await readPredictions(dir)).filter((r) => r.ruleId === law.ruleId);
    const joined = await Promise.all(rows.map(async (r) => ({ prediction: r.prediction, verdict: await readVerdict(dir, names, r) })));
    laws.push(countCalls(law.ruleId, law.state, joined));
  }
  return laws;
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (flag: string) => {
    const at = args.indexOf(flag);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const dataDir = arg("--data-dir") ?? DEFAULT_DATA_DIR;
  const out = arg("--out") ?? DEFAULT_OUT;
  const file = CallsFileSchema.parse({
    generatedAt: new Date().toISOString(),
    basis:
      "Every passage the engine's AI reader read for each live law (its saved label in bench-predictions.jsonl joined to the reader's saved answer in recordings/). One row per passage; a passage read for several schools counts once.",
    laws: await buildCalls(dataDir),
  });
  await writeFile(out, `${JSON.stringify(file, null, 2)}\n`, "utf8");
  for (const l of file.laws) {
    console.log(`${l.state} ${l.ruleId}: read ${l.read} · clear ${l.clear} · possible ${l.possible} · can't tell ${l.cantTell} (${l.cantTellShown} shown) · none ${l.none} (no saved answer ${l.noSavedAnswer})`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
