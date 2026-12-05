import path from "node:path";
import { dataDir } from "../../lib/paths";

const configuredDataDir = path.resolve(dataDir());
// DATA_DIR normally names the shared root; also accept a CT-scoped value for direct crawl runs.
const isCtDataDir = path.basename(configuredDataDir) === "ct" && path.basename(path.dirname(configuredDataDir)) === "states";
export const CT_DIR = isCtDataDir ? configuredDataDir : path.join(configuredDataDir, "states", "ct");
export const ctPaths = {
  directory: () => path.join(CT_DIR, "raw", "directory", "ccd_sch_029_2425_w_1a_073025.csv"),
  schools: () => path.join(CT_DIR, "schools.jsonl"),
  districts: () => path.join(CT_DIR, "districts.jsonl"),
};

export function pointPipelineAtCt(): void {
  process.env.DATA_DIR = CT_DIR;
}
