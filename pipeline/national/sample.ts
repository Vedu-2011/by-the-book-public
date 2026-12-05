import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../lib/paths";
import { drawSample, type District } from "./draw";
import { NATIONAL_SAMPLE_SEED } from "./seed";

function csvCell(value: string | number): string { return `"${String(value).replace(/"/g, '""')}"`; }

async function main(): Promise<void> {
  const root = path.join(dataDir(), "national");
  const frameFile = path.join(root, "frame.jsonl");
  const populationFile = path.join(root, "population.json");
  for (const file of [frameFile, populationFile]) {
    if (!fs.existsSync(file)) throw new Error(`Missing ${file}; run pipeline/national/import.ts first.`);
  }
  const frame = fs.readFileSync(frameFile, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as District);
  const { stateCounts, missingEnrollment } = JSON.parse(fs.readFileSync(populationFile, "utf8")) as { stateCounts: Record<string, { districts: number; websites: number }>; missingEnrollment: number };
  const sample = drawSample(frame, NATIONAL_SAMPLE_SEED, 1000, 300);
  fs.writeFileSync(path.join(root, "sample.jsonl"), sample.map((row) => JSON.stringify(row)).join("\n") + "\n");
  const counts = Object.fromEntries([...new Set(sample.map((row) => row.stratum))].map((stratum) => [stratum, {
    frame: frame.filter((row) => row.stratum === stratum).length,
    primary: sample.filter((row) => row.stratum === stratum && !row.reserve).length,
    reserve: sample.filter((row) => row.stratum === stratum && row.reserve).length,
  }]));
  fs.writeFileSync(path.join(root, "sample-summary.json"), JSON.stringify({ seed: NATIONAL_SAMPLE_SEED, counts, stateCounts, missingEnrollment }, null, 2) + "\n");
  const publicRows = sample.filter((row) => !row.reserve).map((row) => [row.leaid, row.state, row.stratum, row.weight.toFixed(6)].map(csvCell).join(","));
  const publicCsv = path.join(process.cwd(), "pipeline/national/sample-public.csv");
  fs.writeFileSync(publicCsv, ["leaid,state,stratum,weight", ...publicRows].join("\n") + "\n");
  process.stdout.write(`Frame: ${frame.length}; primary: ${sample.filter((row) => !row.reserve).length}; reserves: ${sample.filter((row) => row.reserve).length}\n`);
  process.stdout.write(`State stats: ${Object.keys(stateCounts).length} states/jurisdictions\n`);
  process.stdout.write(`Source metadata: ${path.join(root, "source-metadata.json")}\n`);
}

main().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`); process.exitCode = 1; });
