// npx tsx research/suspension/build-disability.ts → public-data/live/suspension/ca-disability.json
// Same saved CDE file (SHA-256 checked) and same schools as ca.json, but the "students with disabilities" rows.
// Then run build-disability-summary.ts for ca-disability-summary.json.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { assertSavedDownload, buildDisabilityData } from "./site-data";

async function main() {
  const dataDir = process.env.DATA_DIR ?? join(homedir(), "Hackathons/GenHacks/data");
  const resultsDir = "public-data/live/results";
  const outputDir = "public-data/live/suspension";
  const files = (await readdir(resultsDir)).filter((file) => file.endsWith(".json"));
  const results = await Promise.all(
    files.map(async (file) => JSON.parse(await readFile(join(resultsDir, file), "utf8")) as unknown),
  );

  const raw = await readFile(join(dataDir, "suspension-study", "suspension26.txt"));
  assertSavedDownload(raw);
  const data = buildDisabilityData(new TextDecoder("windows-1252").decode(raw), results);
  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, "ca-disability.json"), `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Wrote ${data.rows.length} California school rows to ${outputDir}/ca-disability.json`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
