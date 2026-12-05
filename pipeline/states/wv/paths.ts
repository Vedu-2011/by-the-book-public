import path from "node:path";
import { dataDir } from "../../lib/paths";

const configured = path.resolve(dataDir());
const direct = path.basename(configured) === "wv" && path.basename(path.dirname(configured)) === "states";
export const WV_DIR = direct ? configured : path.join(configured, "states", "wv");
export const wvPaths = { schools: () => path.join(WV_DIR, "schools.jsonl"), districts: () => path.join(WV_DIR, "districts.jsonl") };
export function pointPipelineAtWv(): void { process.env.DATA_DIR = WV_DIR; }
