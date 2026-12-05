import type { District } from "../../directory/parse";
import { readJsonl } from "../../lib/log";
import { CtSchoolSchema, type CtSchool } from "./parse";
import { ctPaths } from "./paths";

export function loadCt(): { schools: CtSchool[]; districts: District[] } {
  const schools = readJsonl<unknown>(ctPaths.schools()).map((row) => CtSchoolSchema.parse(row));
  if (!schools.length) throw new Error("No Connecticut schools yet. Run: npx tsx pipeline/states/ct/import.ts");
  return { schools, districts: readJsonl<District>(ctPaths.districts()) };
}
