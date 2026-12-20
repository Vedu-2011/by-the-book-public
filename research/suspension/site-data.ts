import { createHash } from "node:crypto";
import { DocSchema, SchoolResultSchema, SchoolSchema } from "../../lib/schema";
import { parseCdeTsv } from "../../pipeline/practice/defiance";
import {
  DisabilityFileSchema,
  SuspensionFileSchema,
  type DisabilityFile,
  type SuspensionFile,
  type SuspensionRow,
} from "./site-schema";

const year = "2025-26";
const source = {
  url: "https://www3.cde.ca.gov/demo-downloads/discipline/suspension26.txt",
  downloadedOn: "2026-12-05",
};

/** SHA-256 of the raw suspension26.txt saved on 2026-12-05 (docs/PRACTICE.md). The date only belongs to this file. */
export const SUSPENSION_FILE_SHA256 = "d367d6b67502d5c630bff3595d6db6ef306ef1747502979052d1481f86652ee4";

/** Throws unless the raw bytes are the exact file downloaded on source.downloadedOn. */
export function assertSavedDownload(raw: Uint8Array): void {
  const actual = createHash("sha256").update(raw).digest("hex");
  if (actual !== SUSPENSION_FILE_SHA256) {
    throw new Error(`suspension26.txt changed (sha256 ${actual}); re-download date and docs/PRACTICE.md must be updated first`);
  }
}

/** The 14-digit codes of every published result with at least one readable handbook. */
export function readableSchools(results: unknown[]): Set<string> {
  const targets = new Set<string>();
  for (const result of results) {
    const { cds, docs } = SuspensionTargetSchema.parse(result);
    if (docs.some((doc) => doc.textStatus === "ok")) targets.add(cds);
  }
  return targets;
}

const SuspensionTargetSchema = SchoolResultSchema.pick({ cds: true, docs: true })
  .extend({
    cds: SchoolSchema.shape.cds,
    docs: DocSchema.pick({ textStatus: true }).strip().array(),
  })
  .strip();

function readCount(cell: string): number | null {
  const value = cell.trim();
  if (value === "*" || value === "") return null;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error(`Invalid CDE count: ${value}`);
  }
  return Number(value);
}

/** CDE ReportingCategory codes: TA = all students, SD = students with disabilities (fssd.asp, "Reporting Category"). */
type ReportingCategory = "TA" | "SD";

/** CDE's own file layout page, where SD = "Students with Disabilities" is defined. */
export const CDE_LAYOUT_URL = "https://www.cde.ca.gov/ds/ad/fssd.asp";

/** One row per readable-handbook school for one student group. No match or a hidden cell → null, never a guess. */
function buildRows(suspensionTsv: string, results: unknown[], category: ReportingCategory): SuspensionRow[] {
  const targets = readableSchools(results);

  const bySchool = new Map<string, ReturnType<typeof parseCdeTsv>[number]>();
  for (const row of parseCdeTsv(suspensionTsv)) {
    if (row.AcademicYear !== year || row.AggregateLevel !== "S" || row.ReportingCategory !== category) continue;
    const cds = row.CountyCode + row.DistrictCode + row.SchoolCode;
    if (!targets.has(cds)) continue;
    if (bySchool.has(cds)) throw new Error(`Duplicate CDE school total for ${cds}, ${year}`);
    bySchool.set(cds, row);
  }
  if (targets.size === 0 || bySchool.size === 0) {
    throw new Error(`No readable California schools matched the ${year} CDE file`);
  }

  return [...targets].sort().map((cds) => {
    const row = bySchool.get(cds);
    const enrollment = row ? readCount(row.CumulativeEnrollment) : null;
    const totalSuspensions = row ? readCount(row["Total Suspensions"]) : null;
    const defianceOnlySuspensions = row ? readCount(row["Suspension Count Defiance-Only"]) : null;
    const defianceOnlySuspensionsPer100 = enrollment && defianceOnlySuspensions !== null
      ? defianceOnlySuspensions * 100 / enrollment
      : null;
    return { cds, year, enrollment, totalSuspensions, defianceOnlySuspensions, defianceOnlySuspensionsPer100 };
  });
}

export function buildSuspensionData(suspensionTsv: string, results: unknown[]): SuspensionFile {
  return SuspensionFileSchema.parse({ source, rows: buildRows(suspensionTsv, results, "TA") });
}

/** The same schools, same file, same columns — but the "students with disabilities" (SD) rows. */
export function buildDisabilityData(suspensionTsv: string, results: unknown[]): DisabilityFile {
  return DisabilityFileSchema.parse({
    source: { ...source, layoutUrl: CDE_LAYOUT_URL },
    studentGroup: "SD",
    rows: buildRows(suspensionTsv, results, "SD"),
  });
}
