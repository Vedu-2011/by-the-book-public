import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../../lib/paths";

const baseDataDir = dataDir();
export const OK_DIR = path.join(baseDataDir.replace(/\/states\/ok\/?$/, ""), "states", "ok");
export const okPaths = {
  directoryDir: () => path.join(OK_DIR, "raw", "directory"),
  schools: () => path.join(OK_DIR, "schools.jsonl"),
  districts: () => path.join(OK_DIR, "districts.jsonl"),
  documents: () => path.join(OK_DIR, "documents.jsonl"),
  links: () => path.join(OK_DIR, "raw", "doc-links.jsonl"),
  report: () => path.join(OK_DIR, "report.json"),
};
export function pointPipelineAtOk(): void { process.env.DATA_DIR = OK_DIR; }
export function newestTsv(kind: "schools" | "districts"): string {
  const prefix = kind === "schools" ? "osde-schools-" : "osde-districts-";
  const files = fs.existsSync(okPaths.directoryDir()) ? fs.readdirSync(okPaths.directoryDir()).filter((f) => f.startsWith(prefix) && f.endsWith(".tsv")).sort() : [];
  if (!files.length) throw new Error(`No OSDE ${kind} TSV in ${okPaths.directoryDir()}. See docs/states/ok.md.`);
  return path.join(okPaths.directoryDir(), files.at(-1)!);
}
