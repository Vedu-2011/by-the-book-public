import fs from "node:fs";
import { writeFileAtomic } from "../../lib/log";
import { parseWvDirectory } from "./parse";
import { wvPaths } from "./paths";

async function main(): Promise<void> {
  const source = process.argv.includes("--stdin") ? fs.readFileSync(0, "utf8") : "";
  if (!source) throw new Error("Usage: pipe the current WVDE CSV to this script with --stdin");
  const result = parseWvDirectory(source);
  writeFileAtomic(wvPaths.schools(), result.schools.map((row) => JSON.stringify(row)).join("\n") + "\n");
  writeFileAtomic(wvPaths.districts(), result.districts.map((row) => JSON.stringify(row)).join("\n") + "\n");
  process.stdout.write(`WV schools: ${result.schools.length}; districts: ${result.districts.length}; schools with websites: ${result.schools.filter((school) => school.website).length}; skipped: ${JSON.stringify(result.skipped)}\n`);
}
main().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exit(1); });
