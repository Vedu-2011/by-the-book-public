// The /method "written vs. real" line: of the California schools whose handbook CLEARLY lists suspension for willful
// defiance (an open, clear finding — the same schools that show the note on their page), how many reported any
// defiance-only suspension to the state, how many reported none, and how many have no state number. Counts of schools
// only; no rates compared, no causes claimed.
import { z } from "zod";
import { FindingSchema, SchoolSchema } from "../../lib/schema";
import { SuspensionSummarySchema, type SuspensionFile, type SuspensionSummary } from "./site-schema";

export const DEFIANCE_RULE = "defiance-suspension";

const FlagTargetSchema = z
  .object({
    cds: SchoolSchema.shape.cds,
    findings: FindingSchema.pick({ ruleId: true, level: true, status: true }).strip().array(),
  })
  .strip();

/** The 14-digit codes of schools with an open, clear defiance-suspension finding. */
export function flaggedDefianceSchools(results: unknown[]): Set<string> {
  const flagged = new Set<string>();
  for (const result of results) {
    const { cds, findings } = FlagTargetSchema.parse(result);
    if (findings.some((f) => f.ruleId === DEFIANCE_RULE && f.level === "clear" && f.status === "open")) flagged.add(cds);
  }
  return flagged;
}

export function buildSuspensionSummary(file: SuspensionFile, results: unknown[]): SuspensionSummary {
  const flagged = flaggedDefianceSchools(results);
  const byCds = new Map(file.rows.map((row) => [row.cds, row]));
  let reportedAny = 0;
  let reportedNone = 0;
  let noStateNumber = 0;
  for (const cds of flagged) {
    const count = byCds.get(cds)?.defianceOnlySuspensions ?? null;
    if (count === null) noStateNumber += 1;
    else if (count > 0) reportedAny += 1;
    else reportedNone += 1;
  }
  const years = new Set(file.rows.map((row) => row.year));
  if (years.size !== 1) throw new Error(`Expected one school year in the suspension file, found ${[...years].join(", ")}`);
  return SuspensionSummarySchema.parse({
    year: [...years][0],
    source: file.source,
    flaggedSchools: flagged.size,
    reportedAny,
    reportedNone,
    noStateNumber,
  });
}
