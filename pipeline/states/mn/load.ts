// Reads the Minnesota school + district lists written by import.ts.
import type { District } from "../../directory/parse";
import { readJsonl } from "../../lib/log";
import { MnSchoolSchema, type MnSchool } from "./parse";
import { mnPaths } from "./paths";

export function loadMn(): { schools: MnSchool[]; districts: District[] } {
  const schools = readJsonl<unknown>(mnPaths.schools()).map((school) => MnSchoolSchema.parse(school));
  if (!schools.length) throw new Error("No Minnesota schools yet. Run: npx tsx pipeline/states/mn/import.ts");
  return { schools, districts: readJsonl<District>(mnPaths.districts()) };
}
