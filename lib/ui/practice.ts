// "What the state's own data shows": California's defiance-only suspension counts, read from
// public-data/live/practice/defiance.json (written by Codex's pipeline/practice; shape in prompts/practice-codex.md
// step 2). Shown side by side with a handbook's defiance sentence only, never as a cause. No file → no block.
// A count the state hides ("*" in its file → null, suppressed) is never shown.
import { z } from "zod";
import { districtCode } from "@/lib/ui/district";

const count = z.number().int().nonnegative();

export const PracticeRowSchema = z.object({
  cds: z.string(),
  level: z.enum(["school", "district"]),
  name: z.string(),
  year: z.union([z.string(), z.number()]).transform(String),
  cumulativeEnrollment: count.nullable(),
  totalSuspensions: count.nullable(),
  defianceOnlySuspensions: count.nullable(),
  studentsDefianceOnly: count.nullable(),
  suppressed: z.boolean(),
});

export const PracticeFileSchema = z.object({
  generatedAt: z.string(),
  source: z.object({
    name: z.string(),
    urls: z.array(z.string()),
    dateRead: z.string(),
  }),
  definition: z.string(),
  statewide: z.array(
    z.object({
      year: z.union([z.string(), z.number()]).transform(String),
      defianceOnlySuspensions: count,
    }),
  ),
  rows: z.array(PracticeRowSchema),
});

export type PracticeFile = z.infer<typeof PracticeFileSchema>;
export type PracticeRow = z.infer<typeof PracticeRowSchema>;
/** A row whose defiance-only count the state published. */
export type ShownPracticeRow = PracticeRow & {
  defianceOnlySuspensions: number;
};

function shown(row: PracticeRow): row is ShownPracticeRow {
  return !row.suppressed && row.defianceOnlySuspensions !== null;
}

function byYear(a: PracticeRow, b: PracticeRow): number {
  return a.year.localeCompare(b.year);
}

/**
 * The rows to show for one school: its own rows when the file has them, otherwise its district's.
 * Hidden counts are dropped; when nothing is left the block is not shown at all.
 */
export function practiceForSchool(file: PracticeFile | null, cds: string, districtCds: string): ShownPracticeRow[] {
  if (!file) return [];
  const own = file.rows.filter((r) => r.level === "school" && r.cds === cds);
  if (own.length > 0) return own.filter(shown).sort(byYear);
  return practiceForDistrict(file, districtCds);
}

/** The district's own rows (either code form matches), hidden counts dropped. */
export function practiceForDistrict(file: PracticeFile | null, districtCds: string): ShownPracticeRow[] {
  const code = districtCode(districtCds);
  if (!file || !code) return [];
  return file.rows
    .filter((r) => r.level === "district" && districtCode(r.cds) === code)
    .filter(shown)
    .sort(byYear);
}

/** Only links the state published over the web (the file is data, so check before making it a link). */
export function sourceLinks(file: PracticeFile): string[] {
  return file.source.urls.filter((u) => /^https:\/\//.test(u));
}
