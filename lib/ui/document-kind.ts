// What kind of document a saved file is, and what a school's page may therefore say about it. Most files are the school's
// or district's handbook; document-kinds.json holds the kind of every file that needed a closer look (an AI label, not a
// person's). "We read this school's handbook" is only said when a handbook's own text was read.
import type { Doc, SchoolResult } from "@/lib/schema";
import kindsFile from "@/lib/ui/document-kinds.json";

export const DOCUMENT_KINDS = ["handbook", "policy", "not_handbook", "other_school", "spam", "unclear"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** What may be said: the handbook, another document of the school's, or nothing about this school's handbook. */
export type DocumentClaim = "handbook" | "other_document" | "unconfirmed";

const CLAIM: Record<DocumentKind, DocumentClaim> = {
  handbook: "handbook",
  policy: "other_document",
  not_handbook: "other_document",
  other_school: "unconfirmed",
  spam: "unconfirmed",
  unclear: "unconfirmed",
};

export type KindLookup = Readonly<Record<string, string | undefined>>;
const KINDS: KindLookup = kindsFile.kinds;

function isKind(value: string): value is DocumentKind {
  return (DOCUMENT_KINDS as readonly string[]).includes(value);
}

/** What may be said about one file. A file that isn't in the list is a handbook; an unknown kind claims nothing. */
export function documentClaim(docId: string, kinds: KindLookup = KINDS): DocumentClaim {
  const kind = kinds[docId];
  if (kind === undefined) return "handbook";
  return isKind(kind) ? CLAIM[kind] : "unconfirmed";
}

type ReadDoc = Pick<Doc, "id" | "scope" | "textStatus">;
type ReadResult = Pick<SchoolResult, "state" | "findings"> & { docs: readonly ReadDoc[] };

/** Files with a finding on show. Their pages keep their wording: a finding is only changed by a person. */
export function docsWithFindings(findings: SchoolResult["findings"]): ReadonlySet<string> {
  return new Set(findings.filter((f) => f.status !== "hidden").map((f) => f.docId));
}

/**
 * What a school's page may say about what was read: its best document decides. Files whose text could not be read (a scan)
 * don't count, even when they are the handbook.
 */
export function schoolClaim(result: ReadResult | null, kinds: KindLookup = KINDS): DocumentClaim {
  if (!result || result.state === "no_handbook" || result.state === "unreadable") return "handbook";
  if (docsWithFindings(result.findings).size > 0) return "handbook";
  const claims = result.docs.filter((d) => d.textStatus === "ok").map((d) => documentClaim(d.id, kinds));
  if (claims.length === 0 || claims.includes("handbook")) return "handbook";
  return claims.includes("other_document") ? "other_document" : "unconfirmed";
}

/** Where the "other document" is from: the school's own website when any of them is, else the district's. */
export function otherDocumentScope(docs: readonly ReadDoc[], kinds: KindLookup = KINDS): Doc["scope"] {
  const others = docs.filter((d) => d.textStatus === "ok" && documentClaim(d.id, kinds) === "other_document");
  return others.some((d) => d.scope === "school") ? "school" : "district";
}
