// Minnesota data lives in its own subfolder of the shared DATA_DIR: $DATA_DIR/states/mn/.
import path from "node:path";
import { dataDir } from "../../lib/paths";

const baseDataDir = dataDir();

export const MN_DIR = path.join(baseDataDir.replace(/\/states\/mn\/?$/, ""), "states", "mn");

export const mnPaths = {
  schools: () => path.join(MN_DIR, "schools.jsonl"),
  districts: () => path.join(MN_DIR, "districts.jsonl"),
  report: () => path.join(MN_DIR, "report.json"),
};

export function pointPipelineAtMn(): void {
  process.env.DATA_DIR = MN_DIR;
}
