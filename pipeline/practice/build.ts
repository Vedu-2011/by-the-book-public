import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildDefianceData } from "./defiance";

async function main() {
  const repo = process.cwd();
  const dataDir = process.env.DATA_DIR ?? "data";
  const rawDir = join(dataDir, "practice");
  const resultsDir = join(repo, "public-data/live/results");
  const readJson = async (path: string) => JSON.parse(await readFile(path, "utf8")) as unknown;
  const resultFiles = (await readdir(resultsDir)).filter((name) => name.endsWith(".json"));
  const results = await Promise.all(resultFiles.map((name) => readJson(join(resultsDir, name))));
  const [newestText, beforeText] = await Promise.all([
    readFile(join(rawDir, "suspension26.txt"), "utf8"),
    readFile(join(rawDir, "suspension22-v2.txt"), "utf8"),
  ]);
  const data = buildDefianceData({
    newest: "2025-26",
    beforeChange: "2021-22",
    newestText,
    beforeText,
    results,
    generatedAt: new Date().toISOString(),
    dateRead: new Date().toISOString().slice(0, 10),
  });
  await writeFile(join(repo, "public-data/live/practice/defiance.json"), `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Wrote ${data.rows.length} entity/year rows for ${new Set(data.rows.map((row) => row.cds)).size} entities.`);
  console.log(JSON.stringify(data.statewide));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
