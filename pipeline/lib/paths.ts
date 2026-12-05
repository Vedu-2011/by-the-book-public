// Where the pipeline reads and writes. DATA_DIR is shared by every lane (docs/SETUP.md).
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** Repo root (the lane folder). */
export const REPO_ROOT = path.resolve(here, "..", "..");

/** The documented shared folder. Used only when DATA_DIR is not set in the environment. */
const DEFAULT_DATA_DIR = "data";

export function dataDir(): string {
  return process.env.DATA_DIR?.trim() || DEFAULT_DATA_DIR;
}

export const paths = {
  raw: () => path.join(dataDir(), "raw"),
  directorySource: () => path.join(dataDir(), "raw", "directory"),
  httpCache: () => path.join(dataDir(), "raw", "cache"),
  text: () => path.join(dataDir(), "text"),
  candidates: () => path.join(dataDir(), "candidates.jsonl"),
  documents: () => path.join(dataDir(), "documents.jsonl"),
  runLog: () => path.join(dataDir(), "run.log"),
  schoolsJson: () => path.join(REPO_ROOT, "public-data", "live", "schools.json"),
  coverageJson: () => path.join(REPO_ROOT, "public-data", "live", "coverage.json"),
  coverageMd: () => path.join(REPO_ROOT, "docs", "COVERAGE.md"),
};

/** The nine Bay Area counties, spelled as the state file spells them. */
export const BAY_AREA_COUNTIES = [
  "Alameda",
  "Contra Costa",
  "Marin",
  "Napa",
  "San Francisco",
  "San Mateo",
  "Santa Clara",
  "Solano",
  "Sonoma",
] as const;

/** Public page that explains the bot. Sent in the User-Agent. No email, on purpose. */
export const USER_AGENT = "ByTheBookBot/0.1 (+https://getbythebook.vercel.app/method)";
