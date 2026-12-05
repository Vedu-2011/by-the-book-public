// "Still prints a repealed rule": what /repealed, the home page, /judges, /story and school/district pages show from
// public-data/live/deadlaw.json (written by scripts/deadlaw.ts; contract in engine/deadlaw/schema.ts).
// Pure functions: the file reads are in lib/ui/data.ts. Wording rule: "still prints a repealed rule", never anything
// stronger. Every number shown is read from the file; nothing is typed in.
import type { DeadlawOutput, DeadlawRow } from "@/engine/deadlaw/schema";
import type { Doc, School, SchoolResult } from "@/lib/schema";
import { districtCode } from "@/lib/ui/district";

export type DeadlawTotal = DeadlawOutput["totals"][number];

/** The words of the old rule, exactly as the Legislative Counsel's Digest on SB 291 describes it (law file, part 2). */
export const OLD_RULE_DIGEST =
  "Existing law authorizes the governing board of a school district to adopt reasonable rules and regulations to authorize a teacher to restrict for disciplinary purposes the time a pupil is allowed for recess.";
/** The bill's own words: what it did to that rule. */
export const BILL_DELETES = "This bill would delete the latter provision.";
export const BILL_SECTION = "SECTION 1. Section 44807.5 of the Education Code is repealed.";
export const BILL_APPROVED = "[ Approved by Governor October 13, 2023. Filed with Secretary of State October 13, 2023. ]";

/** The California repeal the page is about (the citation the finder checks). */
export const CA_REPEAL_ID = "ca-edc-44807-5";

/** Only quotes that are really in the saved law file are shown; a missing or edited file shows none of them. */
export function savedLawQuotes(lawText: string | null): {
  oldRule: string | null;
  deletes: string | null;
  section: string | null;
  approved: string | null;
} {
  const has = (s: string) => (lawText?.includes(s) ? s : null);
  return {
    oldRule: has(OLD_RULE_DIGEST),
    deletes: has(BILL_DELETES),
    section: has(BILL_SECTION),
    approved: has(BILL_APPROVED),
  };
}

/** The California total, when the finder found at least one handbook. */
export function caRepealTotal(file: DeadlawOutput | null): DeadlawTotal | null {
  const total = file?.totals.find((t) => t.citationId === CA_REPEAL_ID) ?? null;
  return total && total.handbooks > 0 ? total : null;
}

export interface RepealedSchool {
  cds: string;
  name: string;
  district: string;
  districtCds: string;
}

export interface RepealedHandbook {
  row: DeadlawRow;
  /** The published handbook record (title, language, scope), when the site has it. */
  doc: Doc | null;
  schools: RepealedSchool[];
  /** Set when it is a district handbook and every school using it is in that one district: link the district page. */
  district: { name: string; districtCds: string } | null;
}

/** The handbook ids each published result lists, so a row can be matched to its schools. */
function schoolsByHandbook(results: readonly SchoolResult[]): Map<string, { cds: string; doc: Doc }[]> {
  const map = new Map<string, { cds: string; doc: Doc }[]>();
  for (const r of results) {
    for (const doc of r.docs) {
      map.set(doc.id, [...(map.get(doc.id) ?? []), { cds: r.cds, doc }]);
    }
  }
  return map;
}

/**
 * Every row of one citation with the schools the live site attaches its handbook to.
 * Order: handbooks that state the old rule first, then the most schools, then the newest school year.
 */
export function repealedHandbooks(
  file: DeadlawOutput | null,
  citationId: string,
  results: readonly SchoolResult[],
  schoolOf: (cds: string) => School | null,
): RepealedHandbook[] {
  if (!file) return [];
  const byDoc = schoolsByHandbook(results);
  return file.rows
    .filter((row) => row.citationId === citationId)
    .map((row) => {
      const uses = byDoc.get(row.handbookId) ?? [];
      const schools = uses
        .map(({ cds }) => schoolOf(cds))
        .filter((s): s is School => s !== null)
        .map((s) => ({ cds: s.cds, name: s.name, district: s.district, districtCds: s.districtCds }))
        .sort((a, b) => a.name.localeCompare(b.name));
      const districts = new Set(schools.map((s) => districtCode(s.districtCds) ?? s.districtCds));
      const first = schools[0];
      const district =
        first && districts.size === 1 && uses[0]?.doc.scope === "district"
          ? { name: first.district, districtCds: first.districtCds }
          : null;
      return { row, doc: uses[0]?.doc ?? null, schools, district };
    })
    .sort(
      (a, b) =>
        Number(b.row.printsRule) - Number(a.row.printsRule) ||
        b.schools.length - a.schools.length ||
        (b.row.handbookYear ?? "").localeCompare(a.row.handbookYear ?? "") ||
        a.row.handbookId.localeCompare(b.row.handbookId),
    );
}

/** The rows for handbooks this school's published result lists (one per handbook). */
export function repealedForSchool(file: DeadlawOutput | null, result: SchoolResult | null): DeadlawRow[] {
  if (!file || !result) return [];
  const ids = new Set(result.docs.map((d) => d.id));
  return file.rows.filter((row) => ids.has(row.handbookId));
}

/** The rows for handbooks any of these schools (one district's) use, each handbook once. */
export function repealedForDistrict(file: DeadlawOutput | null, results: readonly SchoolResult[]): DeadlawRow[] {
  if (!file) return [];
  const ids = new Set(results.flatMap((r) => r.docs.map((d) => d.id)));
  return file.rows.filter((row) => ids.has(row.handbookId));
}

/** Anchor on /repealed for one handbook. */
export function repealedAnchor(handbookId: string): string {
  return `handbook-${handbookId}`;
}

/** "SB 291, Chapter 863, Statutes of 2023" out of the file's "Education Code § 49056 (added by SB 291, …)". */
export function billOf(total: Pick<DeadlawTotal, "replacedBy">): string | null {
  return /\((?:added by |renumbered by )?([^)]+)\)\s*$/.exec(total.replacedBy)?.[1] ?? null;
}

/** "Education Code § 49056" out of the same field. */
export function newSectionOf(total: Pick<DeadlawTotal, "replacedBy">): string {
  return total.replacedBy.replace(/\s*\([^)]*\)\s*$/, "");
}
