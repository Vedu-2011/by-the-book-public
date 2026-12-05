// Law audit, step 3: would a published headline number move if some findings were dropped?
// Runs the site's own counting code (scripts/build-public-data.ts) on a throwaway copy of DATA_DIR in which
// findings.jsonl lacks the listed finding ids, and writes to a throwaway output folder. Reads only; changes nothing.
//   npx tsx docs/law-audit/headline.ts <ca|il> [ids.json]   (ids.json: { "<label>": ["<finding id>", ...], ... })
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildPublicData } from "@/scripts/build-public-data";
import { dataDir } from "@/pipeline/lib/paths";

type Counts = { schools: number; handbooksRead: number; handbooksWithConflict: number; handbooksFixed: number };

async function countsWithout(sourceDir: string, drop: ReadonlySet<string>): Promise<Counts> {
  const work = mkdtempSync(join(tmpdir(), "law-audit-"));
  const data = join(work, "data");
  try {
    mkdirSync(data);
    // every entry points at the real data, except findings.jsonl, which is a filtered copy
    for (const entry of readdirSync(sourceDir)) {
      if (entry !== "findings.jsonl") symlinkSync(join(sourceDir, entry), join(data, entry));
    }
    const kept = readFileSync(join(sourceDir, "findings.jsonl"), "utf8")
      .split("\n")
      .filter((line) => line.trim() !== "" && !drop.has((JSON.parse(line) as { id: string }).id));
    writeFileSync(join(data, "findings.jsonl"), `${kept.join("\n")}\n`);
    const { index } = await buildPublicData({ dataDir: data, outputDir: join(work, "out"), now: "2026-11-29T00:00:00.000Z" });
    return index.counts;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  const [state, idsFile] = process.argv.slice(2);
  if (state !== "ca" && state !== "il") throw new Error("Usage: tsx docs/law-audit/headline.ts <ca|il> [ids.json]");
  const sourceDir = state === "ca" ? dataDir() : join(dataDir(), "states", "il");
  const groups = idsFile ? (JSON.parse(readFileSync(idsFile, "utf8")) as Record<string, string[]>) : {};
  const rows: Record<string, Counts & { dropped: number }> = { "as published": { ...(await countsWithout(sourceDir, new Set())), dropped: 0 } };
  for (const [label, ids] of Object.entries(groups)) rows[label] = { ...(await countsWithout(sourceDir, new Set(ids))), dropped: ids.length };
  process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`);
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`);
  process.exitCode = 1;
});
