// Step 3: ISBE TSV → $DATA_DIR/states/il/schools.jsonl (+ districts.jsonl for the crawler).
// Usage: npx tsx pipeline/states/il/import.ts
import fs from "node:fs";
import path from "node:path";
import { writeFileAtomic } from "../../lib/log";
import { parseIlDirectory } from "./parse";
import { ilPaths, newestTsv } from "./paths";

function main(): void {
  const src = newestTsv();
  const { schools, districts, skipped } = parseIlDirectory(fs.readFileSync(src, "utf8"));
  writeFileAtomic(ilPaths.schools(), schools.map((s) => JSON.stringify(s)).join("\n") + "\n");
  writeFileAtomic(ilPaths.districts(), districts.map((d) => JSON.stringify(d)).join("\n") + "\n");
  const withSite = schools.filter((s) => s.website).length;
  const dById = new Map(districts.map((d) => [d.cds, d]));
  const sameAsDistrict = schools.filter((s) => s.website && s.website === dById.get(s.districtCds)?.website).length;
  const lines = [
    `Source: ${path.basename(src)}`,
    `Schools kept (public, district-run or charter, any of K–5): ${schools.length} (charters ${schools.filter((s) => s.charter).length})`,
    `  with a website in the file: ${withSite} · same website as their district: ${sameAsDistrict}`,
    `Districts: ${districts.length} (with a website: ${districts.filter((d) => d.website).length})`,
    `Skipped: ${JSON.stringify(skipped)}`,
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
}

main();
