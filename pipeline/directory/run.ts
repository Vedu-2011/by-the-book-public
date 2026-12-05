// Stage 1: state school file → public-data/live/schools.json (all of California).
// Usage: npx tsx pipeline/directory/run.ts [--refresh]
// Without --refresh it reuses the newest saved copy in $DATA_DIR/raw/directory/.
import fs from "node:fs";
import path from "node:path";
import { paths, USER_AGENT } from "../lib/paths";
import { countByCounty, parseDirectory, type DirectoryResult } from "./parse";

/** Direct download link for the tab-delimited "Public Schools and Districts" file. */
export const DIRECTORY_URL = "https://www.cde.ca.gov/schooldirectory/report?rid=dl1&tp=txt";

function newestSaved(dir: string): string | null {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => /^pubschls-\d{4}-\d{2}-\d{2}\.txt$/.test(f)).sort();
  return files.length ? path.join(dir, files[files.length - 1]) : null;
}

async function download(dir: string): Promise<string> {
  const res = await fetch(DIRECTORY_URL, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(120_000),
  });
  const text = await res.text();
  if (!res.ok || !text.startsWith("CDSCode\t")) {
    throw new Error(`The state school file did not download (HTTP ${res.status}). The site may be showing a bot check.`);
  }
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `pubschls-${new Date().toISOString().slice(0, 10)}.txt`);
  fs.writeFileSync(file, text);
  return file;
}

/** Loads the newest saved state file (downloading one if none is saved) and parses it. */
export async function loadDirectory(refresh = false): Promise<DirectoryResult & { sourceFile: string }> {
  const dir = paths.directorySource();
  const saved = refresh ? null : newestSaved(dir);
  const sourceFile = saved ?? (await download(dir));
  return { ...parseDirectory(fs.readFileSync(sourceFile, "utf8")), sourceFile };
}

async function main(): Promise<void> {
  const { schools, districts, skipped, sourceFile } = await loadDirectory(process.argv.includes("--refresh"));
  const out = paths.schoolsJson();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify(schools)}\n`);

  const lines = [
    `Source: ${path.basename(sourceFile)}`,
    `Schools kept (active, public, teach any of TK/K–6): ${schools.length}`,
    `Active districts / administrative authorities: ${districts.length}`,
    `Skipped: ${JSON.stringify(skipped)}`,
    "By county:",
    ...countByCounty(schools).map(([county, n]) => `  ${county}: ${n}`),
    `Wrote ${out}`,
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err: unknown) => {
    process.stderr.write(`directory failed: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
