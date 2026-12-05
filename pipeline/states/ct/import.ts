import fs from "node:fs";
import { writeFileAtomic } from "../../lib/log";
import { ctPaths } from "./paths";
import { parseCtDirectory } from "./parse";

const result = parseCtDirectory(fs.readFileSync(ctPaths.directory(), "utf8"));
writeFileAtomic(ctPaths.schools(), result.schools.map((row) => JSON.stringify(row)).join("\n") + "\n");
writeFileAtomic(ctPaths.districts(), result.districts.map((row) => JSON.stringify(row)).join("\n") + "\n");
process.stdout.write([
  `Open public elementary schools with any K–5 grade: ${result.schools.length}`,
  `Districts: ${result.districts.length}`,
  `Schools with websites: ${result.schools.filter((school) => school.website).length}`,
  `Skipped: ${JSON.stringify(result.skipped)}`,
].join("\n") + "\n");
