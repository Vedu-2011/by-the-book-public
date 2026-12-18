// Count handbooks the way the home page does: one count per current handbook family (the newest school year of a
// handbook, with its same-year language copies), not one per file. The same grouping as scripts/check-doc-numbers.ts
// (handoff 2026-11-28-1355, count-right), built only from the published school results.
import { handbookFamilyKey, handbookYearRank } from "@/engine/handbook";
import type { SchoolResult } from "@/lib/schema";

/** docId → family key, for readable docs that are in their family's newest edition. Older editions are left out. */
export function currentFamilyByDocId(results: readonly SchoolResult[]): Map<string, string> {
  const docs = new Map<string, SchoolResult["docs"][number]>();
  const schoolsByDoc = new Map<string, Map<string, Set<string>>>();
  for (const result of results) {
    for (const doc of result.docs) {
      if (doc.textStatus !== "ok") continue;
      docs.set(doc.id, doc);
      // Not the scope: it is only a label (a district-site file named for one school is shown as that school's own),
      // so two editions of one handbook must group the same whichever label each one shows.
      const ownerKey = `${doc.districtCds}`;
      const owners = schoolsByDoc.get(doc.id) ?? new Map<string, Set<string>>();
      owners.set(ownerKey, new Set([...(owners.get(ownerKey) ?? []), result.cds]));
      schoolsByDoc.set(doc.id, owners);
    }
  }
  const familyById = new Map<string, string>();
  const newest = new Map<string, number>();
  for (const [id, doc] of docs) {
    const owner = [...(schoolsByDoc.get(id) ?? new Map<string, Set<string>>())]
      .map(([scope, schools]) => `${scope}:${[...schools].sort().join(",")}`)
      .sort()
      .join("+");
    const family = handbookFamilyKey(doc.title, doc.url, owner || `${doc.districtCds}`);
    familyById.set(id, family);
    newest.set(family, Math.max(newest.get(family) ?? -1, handbookYearRank(doc.schoolYear, doc.title, doc.url)));
  }
  return new Map(
    [...familyById].filter(([id, family]) => {
      const doc = docs.get(id)!;
      return handbookYearRank(doc.schoolYear, doc.title, doc.url) === newest.get(family);
    }),
  );
}
