// Illinois schools by state legislative district: public-data/live/states/il/legislative.json (Codex Tab 4 builds it from
// Census TIGER/Line district shapes and NCES school locations, docs/states/il-legislative.md). Advocates asked for it to
// talk to lawmakers. Every count shown comes from this file; it is used only while its totals equal today's Illinois
// index (same handbooks read, same handbooks that appear to conflict), so a file left behind by an older build shows nothing.
import "server-only";
import path from "node:path";
import type { z } from "zod";
import { LegislativeSchema } from "@/lib/ui/il-legislative-schema";
import { loadSourcesDoc, publicRoot, readOptional } from "@/lib/ui/data";
import { citedUrls } from "@/lib/ui/source-refs";
import { isStateLive, loadStateIndex, loadStateSchools } from "@/lib/ui/state-data";

export const CHAMBERS = ["house", "senate"] as const;
export type Chamber = (typeof CHAMBERS)[number];

export type IlLegislative = z.infer<typeof LegislativeSchema>;
export type LegislativeDistrict = IlLegislative["houseDistricts"][number];

/**
 * The file, or null when: Illinois is not live; the file is missing or malformed; it was built from another Illinois
 * index snapshot (indexGeneratedAt) or on other totals; a district names a school missing from schools.json; or docs/SOURCES.md does not yet list its exact dataset links (CLAUDE.md: nothing in the UI
 * unless listed there). The /il section, the district pages and their titles all go through here, so they always agree.
 */
export function loadIlLegislative(): IlLegislative | null {
  if (!isStateLive("IL")) return null;
  const file = readOptional(path.join(publicRoot(), "live", "states", "il", "legislative.json"), LegislativeSchema);
  const index = loadStateIndex("IL");
  if (!file || !index) return null;
  if (file.houseDistricts.length === 0 || file.senateDistricts.length === 0) return null;
  if (file.indexGeneratedAt !== index.generatedAt) return null;
  const { handbooksRead, handbooksWithConflict } = index.counts;
  if (file.counts.indexHandbooksRead !== handbooksRead) return null;
  if (file.counts.indexHandbooksThatAppearToConflict !== handbooksWithConflict) return null;
  // Every district lists exactly its schools, and every school is in today's schools.json: a page never shows a short list.
  const known = new Set(loadStateSchools("IL").map((school) => school.cds));
  // Each placed school sits in exactly one district per chamber; both chambers place the same schools, as many as the
  // file says; and each district number appears once per chamber (019 and 19 are the same page).
  const placed: Set<string>[] = [];
  for (const rows of [file.houseDistricts, file.senateDistricts]) {
    const ids = rows.flatMap((row) => row.schoolIds);
    const numbers = new Set(rows.map((row) => Number(row.district)));
    if (numbers.size !== rows.length || new Set(ids).size !== ids.length) return null;
    if (!ids.every((id) => known.has(id)) || !rows.every((row) => row.schoolIds.length === row.schools)) return null;
    placed.push(new Set(ids));
  }
  const [house, senate] = placed;
  if (house.size !== file.counts.placedInBothChambers || senate.size !== house.size) return null;
  // The directory total is today's schools.json, and the unplaced are exactly the rest.
  if (file.counts.schoolsInIndex !== known.size) return null;
  if (file.counts.notPlaced !== known.size - house.size) return null;
  if (![...house].every((id) => senate.has(id))) return null;
  const listed = citedUrls(loadSourcesDoc() ?? "");
  const links = [file.sources.tiger.house, file.sources.tiger.senate, file.sources.schools.url];
  if (!links.every((url) => listed.has(url))) return null;
  return file;
}

/** One chamber's districts in number order (House 1–118, Senate 1–59). */
export function chamberDistricts(file: IlLegislative, chamber: Chamber): LegislativeDistrict[] {
  const rows = chamber === "house" ? file.houseDistricts : file.senateDistricts;
  return [...rows].sort((a, b) => Number(a.district) - Number(b.district));
}

export function findDistrict(file: IlLegislative, chamber: Chamber, district: string): LegislativeDistrict | null {
  if (!/^\d{1,3}$/.test(district)) return null;
  return chamberDistricts(file, chamber).find((d) => Number(d.district) === Number(district)) ?? null;
}

/** "/il/legislative/house/19": the number without its leading zeros. */
export function legislativePath(chamber: Chamber, district: string): string {
  return `/il/legislative/${chamber}/${Number(district)}`;
}

export function isChamber(value: string): value is Chamber {
  return (CHAMBERS as readonly string[]).includes(value);
}
