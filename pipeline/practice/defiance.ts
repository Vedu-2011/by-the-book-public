import { z } from "zod";

export const DefianceRowSchema = z.object({
  cds: z.string().regex(/^\d{14}$/),
  level: z.enum(["school", "district"]),
  name: z.string().min(1),
  year: z.string().regex(/^\d{4}-\d{2}$/),
  cumulativeEnrollment: z.number().int().nonnegative().nullable(),
  totalSuspensions: z.number().int().nonnegative().nullable(),
  defianceOnlySuspensions: z.number().int().nonnegative().nullable(),
  studentsDefianceOnly: z.number().int().nonnegative().nullable(),
  suppressed: z.boolean(),
}).strict();

export const DefianceSchema = z.object({
  generatedAt: z.string().datetime(),
  source: z.object({
    name: z.literal("California Department of Education suspension data"),
    urls: z.array(z.string().url()).length(5),
    dateRead: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).strict(),
  definition: z.string().max(300).refine((value) => value.trim().split(/\s+/).length <= 30, "Definition must be 30 words or fewer"),
  statewide: z.array(z.object({
    year: z.string().regex(/^\d{4}-\d{2}$/),
    defianceOnlySuspensions: z.number().int().nonnegative(),
  }).strict()).length(2),
  rows: z.array(DefianceRowSchema),
}).strict();

export type DefianceRow = z.infer<typeof DefianceRowSchema>;

type CdeRow = Record<string, string>;

function numeric(value: string | undefined): number | null {
  if (value === undefined || value === "" || value === "*") return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) throw new Error(`Invalid nonnegative count: ${value}`);
  return parsed;
}

function hasSuppressedCell(row: CdeRow): boolean {
  return [
    row.CumulativeEnrollment,
    row["Total Suspensions"],
    row["Suspension Count Defiance-Only"],
    row["Unduplicated Count of Students Suspended (Defiance-Only)"],
  ].some((value) => value === "*");
}

export function parseCdeTsv(contents: string): CdeRow[] {
  // Strip only trailing line breaks: trimEnd() would also eat an empty last cell (a trailing tab) in the last row.
  const [headerLine, ...lines] = contents.replace(/^\uFEFF/, "").replace(/(?:\r?\n)+$/, "").split(/\r?\n/);
  if (!headerLine) throw new Error("CDE file is empty");
  const headers = headerLine.split("\t");
  const required = ["AcademicYear", "AggregateLevel", "CountyCode", "DistrictCode", "SchoolCode", "CountyName", "DistrictName", "SchoolName", "CharterYN", "ReportingCategory", "CumulativeEnrollment", "Total Suspensions", "Unduplicated Count of Students Suspended (Defiance-Only)", "Suspension Count Defiance-Only"];
  for (const name of required) if (!headers.includes(name)) throw new Error(`CDE file is missing column: ${name}`);
  return lines.filter(Boolean).map((line) => {
    const values = line.split("\t");
    if (values.length !== headers.length) throw new Error(`Unexpected column count: ${values.length}`);
    return Object.fromEntries(headers.map((name, index) => [name, values[index] ?? ""]));
  });
}

function cdsFor(row: CdeRow): string | null {
  if (row.AggregateLevel === "S" && /^\d{2}$/.test(row.CountyCode) && /^\d{5}$/.test(row.DistrictCode) && /^\d{7}$/.test(row.SchoolCode)) {
    return `${row.CountyCode}${row.DistrictCode}${row.SchoolCode}`;
  }
  if (row.AggregateLevel === "D" && /^\d{2}$/.test(row.CountyCode) && /^\d{5}$/.test(row.DistrictCode)) {
    return `${row.CountyCode}${row.DistrictCode}0000000`;
  }
  if (row.AggregateLevel === "T") return "state";
  return null;
}

function isTotalRow(row: CdeRow, school = false): boolean {
  const charter = row.CharterYN?.trim();
  return row.ReportingCategory === "TA" && (school ? ["Yes", "No", "Y", "N"].includes(charter ?? "") : charter === "All");
}

export function extractStatewide(rows: CdeRow[], year: string): number {
  const statewide = rows.find((row) => row.AcademicYear === year && row.AggregateLevel === "T" && isTotalRow(row));
  if (!statewide) throw new Error(`Missing statewide total for ${year}`);
  const count = numeric(statewide["Suspension Count Defiance-Only"]);
  if (count === null) throw new Error(`Statewide defiance count suppressed for ${year}`);
  return count;
}

export function extractEntityRows(rows: CdeRow[], targets: Map<string, { districtCds: string; name: string }>, year: string): DefianceRow[] {
  const output: DefianceRow[] = [];
  const emitted = new Set<string>();
  for (const [schoolCds, target] of targets) {
    const schoolData = rows.find((row) => row.AcademicYear === year && row.AggregateLevel === "S" && cdsFor(row) === schoolCds && isTotalRow(row, true));
    const districtData = schoolData ? undefined : rows.find((row) => row.AcademicYear === year && row.AggregateLevel === "D" && cdsFor(row) === target.districtCds && isTotalRow(row));
    const data = schoolData ?? districtData;
    if (!data) continue;
    const level = schoolData ? "school" : "district";
    const cds = schoolData ? schoolCds : target.districtCds;
    if (emitted.has(cds)) continue;
    emitted.add(cds);
    const sourceName = schoolData ? data.SchoolName : data.DistrictName;
    const cumulativeEnrollment = numeric(data.CumulativeEnrollment);
    const totalSuspensions = numeric(data["Total Suspensions"]);
    const defianceOnlySuspensions = numeric(data["Suspension Count Defiance-Only"]);
    const studentsDefianceOnly = numeric(data["Unduplicated Count of Students Suspended (Defiance-Only)"]);
    output.push(DefianceRowSchema.parse({
      cds, level, name: sourceName || target.name, year, cumulativeEnrollment, totalSuspensions,
      defianceOnlySuspensions, studentsDefianceOnly,
      suppressed: hasSuppressedCell(data),
    }));
  }
  return output;
}

export function collectTargets(results: unknown[]): Map<string, { districtCds: string; name: string }> {
  const targets = new Map<string, { districtCds: string; name: string }>();
  for (const result of results) {
    if (!result || typeof result !== "object") continue;
    const value = result as { findings?: unknown; docs?: unknown };
    const docs = Array.isArray(value.docs) ? value.docs as Array<{ cds?: unknown; scope?: unknown; title?: unknown; districtCds?: unknown }> : [];
    const findings = Array.isArray(value.findings) ? value.findings as Array<{ ruleId?: unknown; level?: unknown; cds?: unknown }> : [];
    const clearCds = new Set(findings.filter((finding) => finding.ruleId === "defiance-suspension" && finding.level === "clear" && typeof finding.cds === "string").map((finding) => finding.cds as string));
    for (const cds of clearCds) {
      const doc = docs.find((candidate) => candidate.cds === cds);
      const schoolCds = /^\d{14}$/.test(cds) ? cds : "";
      const districtCds = typeof doc?.districtCds === "string" && /^\d{14}$/.test(doc.districtCds)
        ? doc.districtCds
        : `${cds.slice(0, 7)}0000000`;
      if (!schoolCds) continue;
      const name = typeof doc?.title === "string" ? doc.title : schoolCds;
      targets.set(schoolCds, { districtCds, name });
    }
  }
  return targets;
}

export function buildDefianceData(args: { newest: string; beforeChange: string; newestText: string; beforeText: string; results: unknown[]; generatedAt: string; dateRead: string }) {
  const newestRows = parseCdeTsv(args.newestText);
  const beforeRows = parseCdeTsv(args.beforeText);
  const targets = collectTargets(args.results);
  const data = {
    generatedAt: args.generatedAt,
    source: {
      name: "California Department of Education suspension data" as const,
      urls: [
        "https://www3.cde.ca.gov/demo-downloads/discipline/suspension26.txt",
        "https://www3.cde.ca.gov/demo-downloads/discipline/suspension22-v2.txt",
        "https://www.cde.ca.gov/ds/ad/downloadabledata.asp",
        "https://www.cde.ca.gov/ds/ad/filessd.asp",
        "https://www.cde.ca.gov/ds/ad/fssd.asp",
      ],
      dateRead: args.dateRead,
    },
    definition: "Any suspension associated with a student in which the only offense committed by a student is Disruption is considered a \"Defiance-Only\" incident.",
    statewide: [
      { year: args.newest, defianceOnlySuspensions: extractStatewide(newestRows, args.newest) },
      { year: args.beforeChange, defianceOnlySuspensions: extractStatewide(beforeRows, args.beforeChange) },
    ],
    rows: [
      ...extractEntityRows(newestRows, targets, args.newest),
      ...extractEntityRows(beforeRows, targets, args.beforeChange),
    ].sort((a, b) => a.cds.localeCompare(b.cds) || a.year.localeCompare(b.year)),
  };
  return DefianceSchema.parse(data);
}
