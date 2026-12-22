// Writes research/dataset/ca-nces.json: NCES school and district ids for every published California school, from the
// California Department of Education public school file (columns CDSCode, NCESDist, NCESSchool). Kept in the repo so
// the dataset build and its tests run without the private data folder. No network, no AI, $0.
// Run from the repo root:  npx tsx research/dataset/ca-nces.ts [path/to/pubschls-YYYY-MM-DD.txt]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

// The CDE file lives in the private, git-ignored data folder; CDE_DIRECTORY overrides where to look.
const DIRECTORY = process.env.CDE_DIRECTORY ?? path.join(process.cwd(), "data", "raw", "directory");
const OUT = path.join(process.cwd(), "research", "dataset", "ca-nces.json");

function sourceFile(): string {
  if (process.argv[2]) return process.argv[2];
  const name = readdirSync(DIRECTORY).filter((f) => /^pubschls-\d{4}-\d{2}-\d{2}\.txt$/.test(f)).sort().at(-1);
  if (!name) throw new Error(`No pubschls-YYYY-MM-DD.txt in ${DIRECTORY}`);
  return path.join(DIRECTORY, name);
}

function main(): void {
  const file = sourceFile();
  const published = new Set((JSON.parse(readFileSync(path.join(process.cwd(), "public-data/live/schools.json"), "utf8")) as { cds: string }[]).map((s) => s.cds));
  const [header, ...lines] = readFileSync(file, "utf8").split(/\r?\n/);
  const cols = header.split("\t");
  const [cdsAt, distAt, schoolAt] = ["CDSCode", "NCESDist", "NCESSchool"].map((c) => cols.indexOf(c));
  if ([cdsAt, distAt, schoolAt].includes(-1)) throw new Error("CDSCode, NCESDist or NCESSchool column missing");
  const ids: Record<string, { school: string; district: string }> = {};
  for (const line of lines) {
    const cells = line.split("\t");
    const cds = cells[cdsAt];
    if (!published.has(cds)) continue;
    const district = /^\d{7}$/.test(cells[distAt] ?? "") ? cells[distAt] : "";
    const school = district && /^\d{5}$/.test(cells[schoolAt] ?? "") ? `${district}${cells[schoolAt]}` : "";
    if (district || school) ids[cds] = { school, district };
  }
  const sorted = Object.fromEntries(Object.entries(ids).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(OUT, `${JSON.stringify({ source: `California Department of Education public school file (${path.basename(file)})`, ids: sorted })}\n`);
  console.log(`${Object.keys(sorted).length} of ${published.size} published California schools have an NCES id (${Object.values(sorted).filter((v) => v.school).length} with a school id).`);
}

main();
