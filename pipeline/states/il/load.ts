// Reads the Illinois school + district lists that import.ts wrote.
import type { District } from "../../directory/parse";
import { readJsonl } from "../../lib/log";
import { IlSchoolSchema, type IlSchool } from "./parse";
import { ilPaths } from "./paths";

export function loadIl(): { schools: IlSchool[]; districts: District[] } {
  const schools = readJsonl<unknown>(ilPaths.schools()).map((s) => IlSchoolSchema.parse(s));
  if (schools.length === 0) throw new Error("No Illinois schools yet. Run: npx tsx pipeline/states/il/import.ts");
  return { schools, districts: readJsonl<District>(ilPaths.districts()) };
}
