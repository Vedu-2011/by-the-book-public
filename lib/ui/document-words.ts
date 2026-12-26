// The words a page uses for what was read, picked from the document's kind (lib/ui/document-kind.ts). Handbooks keep the
// usual wording; other documents say they are not the handbook; anything we can't confirm claims nothing.
import type { Doc, SchoolResult } from "@/lib/schema";
import { whoseHandbook } from "@/lib/ui/doc-title";
import { docsWithFindings, documentClaim, otherDocumentScope, schoolClaim, type DocumentClaim } from "@/lib/ui/document-kind";
import { getLang, translator, type Lang } from "@/lib/ui/i18n";

/** The California pages speak as "we", the other states' pages as "I". */
export type Voice = "we" | "i";

export interface NothingFoundWords {
  title: string;
  body: string;
}

/** The "nothing found" box. `handbookBody` is the page's own sentence for a school whose handbook was read. */
export function nothingFoundWords(
  result: SchoolResult,
  handbookBody: string,
  voice: Voice = "we",
  lang: Lang = getLang(),
): NothingFoundWords {
  const { t } = translator(lang);
  const claim = schoolClaim(result);
  if (claim === "handbook") return { title: t("school.noneTitle"), body: handbookBody };
  if (claim === "unconfirmed") return { title: t(`docKind.unconfirmedTitle.${voice}`), body: t(`docKind.unconfirmedBody.${voice}`) };
  const scope = otherDocumentScope(result.docs);
  return { title: t(`docKind.otherTitle.${voice}`), body: t(`docKind.otherBody.${voice}.${scope}`) };
}

/** The page description search engines and link previews show; `handbook` is the usual sentence. */
export function schoolDescription(
  result: SchoolResult | null,
  names: { school: string; district: string },
  handbook: string,
  lang: Lang = getLang(),
): string {
  const { t } = translator(lang);
  const claim = schoolClaim(result);
  if (claim === "handbook") return handbook;
  if (claim === "unconfirmed" || !result) return t("docKind.metaUnconfirmed", names);
  return t(`docKind.metaOther.${otherDocumentScope(result.docs)}`, names);
}

/** A school with a finding on a file that isn't a handbook: its page stays as it is until a person has looked. */
function waitsForAPerson(result: SchoolResult): boolean {
  return [...docsWithFindings(result.findings)].some((id) => documentClaim(id) !== "handbook");
}

/** What may be said about each file a page lists. */
function claimsById(results: readonly (SchoolResult | null)[]): ReadonlyMap<string, DocumentClaim> {
  const held = new Set(results.flatMap((r) => (r && waitsForAPerson(r) ? r.docs.map((d) => d.id) : [])));
  return new Map(
    results.flatMap((r) => (r?.docs ?? []).map((d) => [d.id, held.has(d.id) ? "handbook" : documentClaim(d.id)] as const)),
  );
}

/** The heading over a school's list of files. */
export function docsHeading(result: SchoolResult | null, lang: Lang = getLang()): string {
  const { t } = translator(lang);
  const onlyHandbooks = [...claimsById([result]).values()].every((claim) => claim === "handbook");
  return onlyHandbooks ? t("school.docsLabel") : t("docKind.docsLabel");
}

/** Whose file it is, under each file on a school page. */
export function whoseDocument(doc: Doc, result: SchoolResult, district: string, voice: Voice = "we", lang: Lang = getLang()): string {
  const { t } = translator(lang);
  const claim = claimsById([result]).get(doc.id) ?? documentClaim(doc.id);
  if (claim === "handbook") return whoseHandbook(doc, district, lang);
  if (claim === "unconfirmed") return t(`docKind.lineUnconfirmed.${voice}`);
  return t(`docKind.line.${doc.scope}`, { district });
}

/** Whose file it is, under each file on a district page. */
export function districtDocumentLine(doc: Doc, results: readonly (SchoolResult | null)[], lang: Lang = getLang()): string {
  const { t } = translator(lang);
  const claim = claimsById(results).get(doc.id) ?? documentClaim(doc.id);
  if (claim === "unconfirmed") return t("docKind.lineUnconfirmed.we").replace(/\.$/, "");
  if (claim === "other_document") return t(`docKind.districtLine.${doc.scope}`);
  return doc.scope === "district" ? t("district.scopeDistrict") : t("district.scopeSchool");
}

/** True when text was read for the district's schools, but none of it from a handbook. */
export function onlyOtherDocuments(results: readonly (SchoolResult | null)[]): boolean {
  const read = results.filter((r) => r?.state === "findings" || r?.state === "none_found");
  return read.length > 0 && read.every((r) => schoolClaim(r) !== "handbook");
}
