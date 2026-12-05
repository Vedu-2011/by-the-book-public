import fs from "node:fs";
import { writeFileAtomic } from "../../lib/log";
import { newestTsv, okPaths } from "./paths";
import { parseOkDirectory } from "./parse";

const schoolsFile = newestTsv("schools");
const districtsFile = newestTsv("districts");
const result = parseOkDirectory(fs.readFileSync(schoolsFile, "utf8"), fs.readFileSync(districtsFile, "utf8"));
writeFileAtomic(okPaths.schools(), result.schools.map((x) => JSON.stringify(x)).join("\n") + "\n");
writeFileAtomic(okPaths.districts(), result.districts.map((x) => JSON.stringify(x)).join("\n") + "\n");
process.stdout.write([
  `Schools kept (public, any of K–5): ${result.schools.length}`,
  `Districts: ${result.districts.length}`,
  `School website fields using district sites: ${result.website.districtFallback}`,
  `Schools with no district website: ${result.website.missing}`,
  `Skipped: ${JSON.stringify(result.skipped)}`,
].join("\n") + "\n");
