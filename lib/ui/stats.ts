// Headline numbers, counted by code from the published results.
// They count HANDBOOKS (documents), not schools, so one district file is never counted many times.
import type { PublicIndex, SchoolResult } from "@/lib/schema";

export interface Headline {
  handbooksRead: number;
  handbooksWithConflict: number;
  handbooksFixed: number;
}

export function countHeadline(results: readonly SchoolResult[]): Headline {
  const read = new Set<string>();
  const conflict = new Set<string>();
  const fixed = new Set<string>();

  for (const result of results) {
    for (const doc of result.docs) {
      if (doc.textStatus === "ok") read.add(doc.id);
    }
    for (const finding of result.findings) {
      // Only "clear" findings feed the headline (docs/ARCHITECTURE.md → "How code decides").
      if (finding.level !== "clear") continue;
      if (finding.status === "open") conflict.add(finding.docId);
      if (finding.status === "fixed") fixed.add(finding.docId);
    }
  }

  return {
    handbooksRead: read.size,
    handbooksWithConflict: conflict.size,
    handbooksFixed: fixed.size,
  };
}

/** The one set of headline numbers the site shows: index.json's counts when it exists, else counted from results. */
export function headlineFor(index: PublicIndex | null, results: readonly SchoolResult[]): Headline {
  if (index) {
    const { handbooksRead, handbooksWithConflict, handbooksFixed } = index.counts;
    return { handbooksRead, handbooksWithConflict, handbooksFixed };
  }
  return countHeadline(results);
}

/** Handbooks counted in the headline that no school's results file links to (so they can't appear on the map). */
export function unlinkedHandbooks(headline: Headline, results: readonly SchoolResult[]): number {
  return Math.max(0, headline.handbooksRead - countHeadline(results).handbooksRead);
}
