// Re-check the school year of files already crawled, from their saved text (no network, no AI).
// A newer year on the cover wins over the saved one (pipeline/fetch/year.ts → recheckSchoolYear).
// Dry run by default; --write appends the corrected Doc rows to DATA_DIR/documents.jsonl (the newest row wins).
//   npx tsx scripts/recheck-years.ts [--data-dir <dir>] [--write]
import { appendFile, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DocSchema, type Doc } from "@/lib/schema";
import { readCurrentDocIds } from "@/engine/current-picks";
import { recheckSchoolYear } from "@/pipeline/fetch/year";

const DEFAULT_DATA_DIR = "data";
const FIRST_PAGES = 2;

export type YearChange = { docId: string; url: string; from: string | null; to: string | null };

async function readOptional(path: string): Promise<string | null> {
  try { return await readFile(path, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}

/** The current files whose saved year the cover corrects. With write, appends the corrected rows. */
export async function recheckYears(options: { dataDir?: string; write?: boolean } = {}): Promise<YearChange[]> {
  const dataDir = options.dataDir ?? process.env.DATA_DIR ?? DEFAULT_DATA_DIR;
  const latest = new Map<string, Doc>();
  for (const line of ((await readOptional(join(dataDir, "documents.jsonl"))) ?? "").split(/\r?\n/).filter(Boolean)) {
    const doc = DocSchema.parse(JSON.parse(line));
    latest.set(doc.id, doc);
  }
  const current = await readCurrentDocIds(dataDir);
  const changes: YearChange[] = [];
  const rows: Doc[] = [];
  for (const doc of latest.values()) {
    if (current && !current.has(doc.id)) continue;
    const text = await readOptional(join(dataDir, "text", `${doc.id}.jsonl`));
    if (text === null) continue;
    const firstPages = text.split(/\r?\n/).filter(Boolean).slice(0, FIRST_PAGES).map((line) => String(JSON.parse(line).text ?? "")).join("\n");
    const year = recheckSchoolYear(doc.schoolYear, firstPages);
    if (year === doc.schoolYear) continue;
    changes.push({ docId: doc.id, url: doc.url, from: doc.schoolYear, to: year });
    rows.push({ ...doc, schoolYear: year });
  }
  if (options.write && rows.length) await appendFile(join(dataDir, "documents.jsonl"), rows.map((row) => JSON.stringify(row)).join("\n") + "\n", "utf8");
  return changes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const value = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
  const write = process.argv.includes("--write");
  recheckYears({ dataDir: value("--data-dir"), write })
    .then((changes) => {
      for (const c of changes) console.log(`${c.from ?? "unknown"} → ${c.to}  ${c.docId}  ${c.url}`);
      console.log(`${changes.length} school years ${write ? "corrected" : "would change (dry run; add --write)"}.`);
    })
    .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
