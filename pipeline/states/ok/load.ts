import type { District } from "../../directory/parse";
import { readJsonl } from "../../lib/log";
import { OkSchoolSchema, type OkSchool } from "./parse";
import { okPaths } from "./paths";

export function loadOk(): { schools: OkSchool[]; districts: District[] } {
  const schools = readJsonl<unknown>(okPaths.schools()).map((s) => OkSchoolSchema.parse(s));
  if (!schools.length) throw new Error("No Oklahoma schools yet. Run: npx tsx pipeline/states/ok/import.ts");
  return { schools, districts: readJsonl<District>(okPaths.districts()) };
}
