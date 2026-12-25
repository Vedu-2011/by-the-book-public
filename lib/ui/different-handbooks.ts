// How many DIFFERENT handbooks the documents with a clear finding are. The headline counts documents, and a school's site
// can link to two copies of one handbook or to last year's as well. The pairs were compared by hand (the JSON says when);
// everything else is counted here from the published results.
import { createHash } from "node:crypto";
import type { SchoolResult } from "@/lib/schema";
import { loadAllResults } from "@/lib/ui/data";
import pairsFile from "@/lib/ui/same-handbook-pairs.json";
import { isStateLive, loadStateResults, stateSummaries, totalHeadline } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";

export interface SameHandbookPair {
  state: string;
  kind: string;
  /** The document that stays counted. */
  counted: string;
  /** The second copy or the older year. */
  repeat: string;
}

export interface DifferentHandbooks {
  documents: number;
  handbooks: number;
  /** Documents that repeat one already counted. */
  repeats: number;
  sameEdition: number;
  olderYear: number;
}

/** Every document with an open clear finding, as "STATE:id". */
export function clearDocuments(resultsByState: Readonly<Record<string, readonly SchoolResult[]>>): Set<string> {
  return new Set(
    Object.entries(resultsByState).flatMap(([state, results]) =>
      results.flatMap((r) =>
        r.findings.filter((f) => f.level === "clear" && f.status === "open").map((f) => `${state}:${f.docId}`),
      ),
    ),
  );
}

/** Changes when any document comes, goes or is swapped, even if the count stays the same. */
export function fingerprint(clear: ReadonlySet<string>): string {
  return createHash("sha256").update([...clear].sort().join("\n")).digest("hex");
}

/** Null when the documents are not the ones the pairs were compared on: then the page says nothing. */
export function differentHandbooksFrom(
  documents: number,
  compared: { readonly documentsCompared: number; readonly comparedSha256: string; readonly pairs: readonly SameHandbookPair[] },
  clear: ReadonlySet<string>,
): DifferentHandbooks | null {
  const { pairs } = compared;
  if (documents !== compared.documentsCompared || fingerprint(clear) !== compared.comparedSha256) return null;
  const allClear = pairs.every((p) => clear.has(`${p.state}:${p.counted}`) && clear.has(`${p.state}:${p.repeat}`));
  if (!allClear) return null;
  const repeats = new Set(pairs.map((p) => `${p.state}:${p.repeat}`)).size;
  const sameEdition = pairs.filter((p) => p.kind === "same_edition").length;
  return { documents, handbooks: documents - repeats, repeats, sameEdition, olderYear: pairs.length - sameEdition };
}

export function loadDifferentHandbooks(): DifferentHandbooks | null {
  const live = OTHER_STATES.filter(isStateLive).map((code) => [code, loadStateResults(code)] as const);
  return differentHandbooksFrom(
    totalHeadline(stateSummaries()).handbooksWithConflict,
    pairsFile,
    clearDocuments({ CA: loadAllResults(), ...Object.fromEntries(live) }),
  );
}
