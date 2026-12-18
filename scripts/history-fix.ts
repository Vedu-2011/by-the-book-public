// "Did schools fix it?" data (docs/HISTORY-FIX.md). Reads the time machine's checked copies; no network, no AI.
//   npx tsx scripts/history-fix.ts          — write public-data/live/history-fix/{ca,il,summary}.json
//   npx tsx scripts/history-fix.ts --check  — rebuild in memory and fail if the saved files differ
// Needs $DATA_DIR/history/checks.json (scripts/history.ts check) — one row for every current clear finding.
import fs from "node:fs";
import path from "node:path";
import { buildHistoryFix, type CheckedRow } from "@/pipeline/history-fix/build";
import { buildTargets } from "@/pipeline/history/targets";
import { dataDir, REPO_ROOT } from "@/pipeline/lib/paths";

const OUT = path.join(REPO_ROOT, "public-data", "live", "history-fix");
/** States that have published clear findings but are not in the time machine (it covers California and Illinois). */
const OTHER_STATE_RESULTS: Record<string, string> = { MN: path.join("states", "mn", "results"), OK: path.join("states", "ok", "results") };

function statesNotCovered(): string[] {
  const live = path.join(REPO_ROOT, "public-data", "live");
  return Object.entries(OTHER_STATE_RESULTS)
    .filter(([, dir]) => {
      const abs = path.join(live, dir);
      if (!fs.existsSync(abs)) return false;
      return fs.readdirSync(abs).some((f) => f.endsWith(".json") && JSON.stringify(JSON.parse(fs.readFileSync(path.join(abs, f), "utf8"))).includes('"level":"clear"'));
    })
    .map(([state]) => state)
    .sort();
}

const text = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

function main(): void {
  const checksPath = path.join(dataDir(), "history", "checks.json");
  const checks = JSON.parse(fs.readFileSync(checksPath, "utf8")) as { generatedAt: string; rows: Record<string, CheckedRow> };
  const { states, summary } = buildHistoryFix(buildTargets(REPO_ROOT), checks.rows, checks.generatedAt, statesNotCovered());
  const files = [...states.map((s) => [`${s.state.toLowerCase()}.json`, text(s)] as const), ["summary.json", text(summary)] as const];
  if (process.argv.includes("--check")) {
    const stale = files.filter(([name, body]) => !fs.existsSync(path.join(OUT, name)) || fs.readFileSync(path.join(OUT, name), "utf8") !== body);
    if (stale.length) throw new Error(`history-fix files out of date: ${stale.map(([n]) => n).join(", ")} — run npx tsx scripts/history-fix.ts`);
    process.stdout.write("history-fix: files match the checked copies\n");
    return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, body] of files) fs.writeFileSync(path.join(OUT, name), body);
  process.stdout.write(`history-fix: ${JSON.stringify(summary.counts)}\n`);
}

try {
  main();
} catch (err: unknown) {
  process.stderr.write(`FAILED: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
}
