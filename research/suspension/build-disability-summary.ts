// npx tsx research/suspension/build-disability-summary.ts → public-data/live/suspension/ca-disability-summary.json
// Reads only committed files: public-data/live/results/*.json, ca.json and ca-disability.json.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildDisabilitySummary } from "./disability-summary";
import { DisabilityFileSchema, SuspensionFileSchema } from "./site-schema";

async function main() {
  const resultsDir = "public-data/live/results";
  const outputDir = "public-data/live/suspension";
  const files = (await readdir(resultsDir)).filter((file) => file.endsWith(".json"));
  const results = await Promise.all(
    files.map(async (file) => JSON.parse(await readFile(join(resultsDir, file), "utf8")) as unknown),
  );
  const all = SuspensionFileSchema.parse(JSON.parse(await readFile(join(outputDir, "ca.json"), "utf8")));
  const swd = DisabilityFileSchema.parse(JSON.parse(await readFile(join(outputDir, "ca-disability.json"), "utf8")));
  const summary = buildDisabilitySummary(swd, all, results);
  await writeFile(join(outputDir, "ca-disability-summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  console.log(JSON.stringify(summary));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
