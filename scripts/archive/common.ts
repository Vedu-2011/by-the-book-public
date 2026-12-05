// Shared by the time-machine steps: file locations, the findings reader, small JSON helpers.
import fs from "node:fs";
import path from "node:path";
import type { Snapshot } from "@/engine/archive/cdx";
import type { CopyCheck } from "@/engine/archive/timeline";
import { dataDir, REPO_ROOT } from "@/pipeline/lib/paths";

export type FindingRow = { id: string; cds: string; docId: string; ruleId: string; level: string; quote: string; sourceUrl: string };
export type LinkSnapshots = { link: string; ok: boolean; detail: string | null; snapshots: Snapshot[] };
export type SnapshotsFile = { generatedAt: string; links: LinkSnapshots[] };
export type CopyRead = { timestamp: string; digest: string; readable: boolean; detail: string | null };
export type ChecksFile = {
  generatedAt: string;
  /** true only when the check step reached the end; build refuses a half-finished file. */
  complete: boolean;
  reads: Record<string, CopyRead[]>; // by link
  findings: Record<string, CopyCheck[]>; // by finding id
};

const archiveDir = () => path.join(dataDir(), "archive");
export const files = {
  snapshots: () => path.join(archiveDir(), "snapshots.json"),
  checks: () => path.join(archiveDir(), "checks.json"),
  cache: () => path.join(archiveDir(), "cache"),
  log: () => path.join(archiveDir(), "run.log"),
  publicDir: () => path.join(REPO_ROOT, "public-data", "archive"),
};

export function log(line: string): void {
  process.stdout.write(`${line}\n`);
  fs.mkdirSync(archiveDir(), { recursive: true });
  fs.appendFileSync(files.log(), `${new Date().toISOString()} ${line}\n`);
}

export function readJson<T>(p: string): T {
  if (!fs.existsSync(p)) throw new Error(`Missing ${p} — run the earlier step first`);
  return JSON.parse(fs.readFileSync(p, "utf8")) as T;
}

export function writeJson(p: string, value: unknown): void {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = `${p}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`);
  fs.renameSync(tmp, p);
}

/** Clear findings only (read-only use of the lead's findings file). */
export function clearFindings(): FindingRow[] {
  const raw = fs.readFileSync(path.join(dataDir(), "findings.jsonl"), "utf8");
  return raw
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => JSON.parse(l) as FindingRow)
    .filter((f) => f.level === "clear");
}
