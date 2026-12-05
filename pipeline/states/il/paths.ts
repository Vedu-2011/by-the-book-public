// Illinois data lives in its own subfolder of the shared DATA_DIR: $DATA_DIR/states/il/.
import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../../lib/paths";

/** The shared DATA_DIR, as set before this lane points the pipeline at the Illinois subfolder. */
const baseDataDir = dataDir();

export const IL_DIR = path.join(baseDataDir.replace(/\/states\/il\/?$/, ""), "states", "il");

export const ilPaths = {
  directoryDir: () => path.join(IL_DIR, "raw", "directory"),
  schools: () => path.join(IL_DIR, "schools.jsonl"),
  districts: () => path.join(IL_DIR, "districts.jsonl"),
  report: () => path.join(IL_DIR, "report.json"),
};

/**
 * The shared pipeline reads DATA_DIR on every call (pipeline/lib/paths.ts), so pointing it here makes the
 * crawler, the HTTP cache, candidates.jsonl, documents.jsonl, raw/, text/ and run.log all land in states/il.
 */
export function pointPipelineAtIl(): void {
  process.env.DATA_DIR = IL_DIR;
}

/** Newest saved TSV made by xls_to_tsv.py. */
export function newestTsv(): string {
  const dir = ilPaths.directoryDir();
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^isbe-public-\d{4}-\d{2}-\d{2}\.tsv$/.test(f)).sort() : [];
  if (!files.length) throw new Error(`No ISBE TSV in ${dir}. See docs/states/il.md → "School list".`);
  return path.join(dir, files[files.length - 1]);
}
