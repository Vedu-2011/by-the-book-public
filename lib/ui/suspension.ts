// "Written vs. real": one California school's own 2025–26 defiance-only suspension count from the state's file
// (public-data/live/suspension/ca.json, built by research/suspension/build-site-data.ts). Raw counts only, shown
// beside the handbook's defiance sentence, never as a cause and never as a label for the school.
// A count the state hid or a school with no state row → "none" (the page says no state number was found).
import path from "node:path";
import { publicRoot, readOptional } from "@/lib/ui/data";
import {
  DisabilityFileSchema,
  DisabilitySummarySchema,
  SuspensionFileSchema,
  SuspensionSummarySchema,
  type DisabilityFile,
  type DisabilitySummary,
  type SuspensionFile,
  type SuspensionSummary,
} from "@/research/suspension/site-schema";

export type SuspensionRow = SuspensionFile["rows"][number];

export type SchoolSuspension =
  | {
      kind: "count";
      year: string;
      count: number;
      per100: number | null;
      /** Defiance-only suspensions of students with disabilities (state's own count); null when hidden or missing. */
      disabilityCount: number | null;
      source: SuspensionFile["source"];
    }
  | { kind: "none"; year: string | null; source: SuspensionFile["source"] };

export function loadSuspension(): SuspensionFile | null {
  return readOptional(path.join(publicRoot(), "live", "suspension", "ca.json"), SuspensionFileSchema);
}

/** The /method "written vs. real" counts (research/suspension/build-summary.ts), or null without the file. */
export function loadSuspensionSummary(): SuspensionSummary | null {
  return readOptional(path.join(publicRoot(), "live", "suspension", "summary.json"), SuspensionSummarySchema);
}

/** Same schools, students with disabilities only (research/suspension/build-disability.ts), or null without the file. */
export function loadDisability(): DisabilityFile | null {
  return readOptional(path.join(publicRoot(), "live", "suspension", "ca-disability.json"), DisabilityFileSchema);
}

/** The /method students-with-disabilities counts (research/suspension/build-disability-summary.ts), or null. */
export function loadDisabilitySummary(): DisabilitySummary | null {
  return readOptional(
    path.join(publicRoot(), "live", "suspension", "ca-disability-summary.json"),
    DisabilitySummarySchema,
  );
}

/**
 * What the page may say about this school. Never fills a hidden count or makes up a rate. Null when our own data file
 * is missing or broken: then the page shows no note at all (saying "no state number" would blame the state for it).
 */
export function suspensionForSchool(
  file: SuspensionFile | null,
  cds: string,
  disability: DisabilityFile | null = null,
): SchoolSuspension | null {
  if (!file) return null;
  const row = file.rows.find((r) => r.cds === cds);
  const year = row?.year ?? file.rows[0]?.year ?? null;
  if (!row || row.defianceOnlySuspensions === null) return { kind: "none", year, source: file.source };
  return {
    kind: "count",
    year: row.year,
    count: row.defianceOnlySuspensions,
    per100: row.defianceOnlySuspensionsPer100,
    disabilityCount: disability?.rows.find((r) => r.cds === cds)?.defianceOnlySuspensions ?? null,
    source: file.source,
  };
}

/** "2025-26" → "2025–26" (en dash, as people write a school year). */
export function schoolYearLabel(year: string): string {
  return year.replace("-", "–");
}

/** Per-100 rate rounded to one decimal; null when a non-zero rate would round to 0 (the page says "under 0.1"). */
export function per100Rounded(rate: number): number | null {
  if (rate > 0 && rate < 0.05) return null;
  return Math.round(rate * 10) / 10;
}
