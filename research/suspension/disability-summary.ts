// The /method "students with disabilities" line: at the California schools whose handbook CLEARLY lists suspension for
// willful defiance, how many reported at least one defiance-only suspension of a student with a disability, how many
// reported none, how many have no state number — and, where the state published both numbers, the raw counts side by
// side. Counts only; no rate is compared and no cause is claimed.
import { DisabilitySummarySchema, type DisabilityFile, type DisabilitySummary, type SuspensionFile } from "./site-schema";
import { flaggedDefianceSchools } from "./summary";

export function buildDisabilitySummary(
  disability: DisabilityFile,
  allStudents: SuspensionFile,
  results: unknown[],
): DisabilitySummary {
  const flagged = flaggedDefianceSchools(results);
  const swdByCds = new Map(disability.rows.map((row) => [row.cds, row]));
  const allByCds = new Map(allStudents.rows.map((row) => [row.cds, row]));
  const totals = { any: 0, none: 0, missing: 0, both: 0, swdEnrolled: 0, allEnrolled: 0, swdDefiance: 0, allDefiance: 0 };
  for (const cds of flagged) {
    const swd = swdByCds.get(cds);
    const all = allByCds.get(cds);
    const swdCount = swd?.defianceOnlySuspensions ?? null;
    if (swdCount === null) totals.missing += 1;
    else if (swdCount > 0) totals.any += 1;
    else totals.none += 1;
    const allCount = all?.defianceOnlySuspensions ?? null;
    if (swd && all && swdCount !== null && allCount !== null && swd.enrollment !== null && all.enrollment !== null) {
      totals.both += 1;
      totals.swdEnrolled += swd.enrollment;
      totals.allEnrolled += all.enrollment;
      totals.swdDefiance += swdCount;
      totals.allDefiance += allCount;
    }
  }
  const years = new Set([...disability.rows, ...allStudents.rows].map((row) => row.year));
  if (years.size !== 1) throw new Error(`Expected one school year in the suspension files, found ${[...years].join(", ")}`);
  return DisabilitySummarySchema.parse({
    year: [...years][0],
    source: disability.source,
    flaggedSchools: flagged.size,
    reportedAny: totals.any,
    reportedNone: totals.none,
    noStateNumber: totals.missing,
    bothPublishedSchools: totals.both,
    disabilityEnrollment: totals.swdEnrolled,
    allStudentsEnrollment: totals.allEnrolled,
    disabilityDefianceOnly: totals.swdDefiance,
    allStudentsDefianceOnly: totals.allDefiance,
  });
}
