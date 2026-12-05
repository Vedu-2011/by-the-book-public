import fs from "node:fs";
import type { District } from "../../directory/parse";
import type { WvSchool } from "./parse";
import { wvPaths } from "./paths";

const read = <T>(path: string): T[] => fs.readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T);
export function loadWv(): { schools: WvSchool[]; districts: District[] } {
  const schools = read<WvSchool>(wvPaths.schools());
  if (!schools.length) throw new Error("No WV schools imported. Run pipeline/states/wv/import.ts first.");
  return { schools, districts: read<District>(wvPaths.districts()) };
}
