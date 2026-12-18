import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { assertSavedDownload, buildSuspensionData } from "./site-data";

async function main() {
  const dataDir = process.env.DATA_DIR ?? join(homedir(), "Hackathons/GenHacks/data");
  const resultsDir = "public-data/live/results";
  const outputDir = "public-data/live/suspension";
  const files = (await readdir(resultsDir)).filter((file) => file.endsWith(".json"));
  const results = [];
  for (const file of files) {
    results.push(JSON.parse(await readFile(join(resultsDir, file), "utf8")) as unknown);
  }

  const raw = await readFile(join(dataDir, "suspension-study", "suspension26.txt"));
  assertSavedDownload(raw);
  const data = buildSuspensionData(new TextDecoder("windows-1252").decode(raw), results);
  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, "ca.json"), `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Wrote ${data.rows.length} California school rows to ${outputDir}/ca.json`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
