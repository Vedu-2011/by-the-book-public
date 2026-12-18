// npx tsx research/suspension/build-summary.ts → public-data/live/suspension/summary.json (read by /method).
// Reads only committed files: public-data/live/results/*.json and public-data/live/suspension/ca.json.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SuspensionFileSchema } from "./site-schema";
import { buildSuspensionSummary } from "./summary";

async function main() {
  const resultsDir = "public-data/live/results";
  const outputDir = "public-data/live/suspension";
  const files = (await readdir(resultsDir)).filter((file) => file.endsWith(".json"));
  const results = await Promise.all(
    files.map(async (file) => JSON.parse(await readFile(join(resultsDir, file), "utf8")) as unknown),
  );
  const data = SuspensionFileSchema.parse(JSON.parse(await readFile(join(outputDir, "ca.json"), "utf8")));
  const summary = buildSuspensionSummary(data, results);
  await writeFile(join(outputDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify(summary));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
