import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HandbookPage } from "@/components/handbook-page";
import { SavedCopies } from "@/components/saved-copies";
import { StatePractice } from "@/components/state-practice";
import { DEFIANCE_LAW } from "@/app/_lib/proof";
import { practiceForDistrict } from "@/lib/ui/practice";
import type { Doc, Finding } from "@/lib/schema";
import { RepealedNote } from "@/components/repealed-note";
import { repealedForDistrict } from "@/lib/ui/deadlaw";
import {
  loadDeadlaw,
  loadDefiancePractice,
  loadDistrictIds,
  loadDistrictSchools,
  loadResult,
  loadSavedHistory,
  loadEvidence,
} from "@/lib/ui/data";
import { evidenceFor } from "@/lib/ui/evidence";
import { EvidencePicture } from "@/components/evidence-picture";
import { districtCode } from "@/lib/ui/district";
import { formatDate, href, t, tCount } from "@/lib/ui/i18n";
import { officialAddress } from "@/lib/ui/site-url";
import { districtDocumentLine, onlyOtherDocuments } from "@/lib/ui/document-words";
import { schoolStatus, type SchoolStatus } from "@/lib/ui/school-status";
import { DocFile } from "@/components/doc-file";
import { displayTitle } from "@/lib/ui/doc-title";

// Allowed to block (Next 16 "instant" config): a page not built ahead of time waits for its params and data, then
// sends the whole page or a 404, as before. Without this, hosts that prerender it on first visit (Netlify) gave 500 (job 101).
export const instant = false;

const PRERENDER_CAP = 200;

export function generateStaticParams() {
  return loadDistrictIds()
    .slice(0, PRERENDER_CAP)
    .map((cds) => ({ cds }));
}

export async function generateMetadata({ params }: PageProps<"/district/[cds]">): Promise<Metadata> {
  const { cds } = await params;
  const district = loadDistrictSchools(cds)[0]?.district;
  if (!district) return { title: t("district.notFoundTitle") };
  const noHandbook = onlyOtherDocuments(loadDistrictSchools(cds).map((s) => loadResult(s.cds)));
  return {
    title: district,
    description: t(noHandbook ? "docKind.metaDistrict" : "meta.district", { district }),
    alternates: officialAddress(`/district/${districtCode(cds)}`),
  };
}

// Schools with something to read first, then the rest.
const STATUS_ORDER: SchoolStatus[] = [
  "clear",
  "possible",
  "fixed",
  "none_found",
  "other_document",
  "unconfirmed",
  "unreadable",
  "no_handbook",
  "not_checked",
];

/** The open finding at this level shared by the most schools in the district (district handbooks repeat). */
function sharedFinding(findings: Finding[], level: Finding["level"]): { finding: Finding; schools: number } | null {
  const byQuote = new Map<string, { finding: Finding; cds: Set<string> }>();
  for (const f of findings) {
    if (f.status !== "open" || f.level !== level) continue;
    const key = f.quote;
    const hit = byQuote.get(key) ?? { finding: f, cds: new Set<string>() };
    hit.cds.add(f.cds);
    byQuote.set(key, hit);
  }
  const ranked = [...byQuote.values()].sort(
    (a, b) => b.cds.size - a.cds.size || a.finding.quote.localeCompare(b.finding.quote),
  );
  return ranked[0] ? { finding: ranked[0].finding, schools: ranked[0].cds.size } : null;
}

const STATUS_STYLE: Record<SchoolStatus, string> = {
  clear: "bg-ink text-pen-tint",
  possible: "bg-pen-wash text-ink",
  fixed: "bg-fixed-soft text-fixed",
  none_found: "bg-desk text-ink",
  other_document: "bg-desk text-ink-soft",
  unconfirmed: "bg-desk text-ink-soft",
  no_handbook: "bg-desk text-ink-soft",
  unreadable: "bg-desk text-ink-soft",
  not_checked: "bg-desk text-ink-soft",
};

// params are awaited outside Suspense, like the school page: one finished HTML page per prerendered id (audit P2).
export default function DistrictPage({ params }: PageProps<"/district/[cds]">) {
  return <DistrictContent params={params} />;
}

async function DistrictContent({ params }: { params: PageProps<"/district/[cds]">["params"] }) {
  const { cds } = await params;
  const schools = loadDistrictSchools(cds);
  if (schools.length === 0) notFound();

  const rows = schools.map((school) => {
    const result = loadResult(school.cds);
    return { school, result, status: schoolStatus(result) };
  });
  const results = rows.map((r) => r.result);
  // Each handbook once, even when a district file applies to many schools (or was saved twice from one link).
  const docs = new Map<string, Doc>();
  for (const { result } of rows) for (const doc of result?.docs ?? []) docs.set(doc.id, doc);
  const byUrl = new Map<string, Doc>();
  for (const doc of docs.values()) if (!byUrl.has(doc.url)) byUrl.set(doc.url, doc);
  const handbooks = [...byUrl.values()].sort((a, b) =>
    a.scope === b.scope ? a.title.localeCompare(b.title) : a.scope === "district" ? -1 : 1,
  );
  const withClear = rows.filter((r) => r.status === "clear").length;
  const withMaybe = rows.filter((r) => r.status === "possible").length;
  const sorted = [...rows].sort(
    (a, b) =>
      STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.school.name.localeCompare(b.school.name),
  );
  const findings = rows.flatMap((r) => r.result?.findings ?? []);
  // No clear match here: show the most shared "possible" one instead, labelled as a maybe.
  const shared = sharedFinding(findings, "clear") ?? sharedFinding(findings, "possible");
  const sharedMaybe = shared?.finding.level === "possible";
  const sharedDoc = shared ? docs.get(shared.finding.docId) : undefined;
  // Saved copies of the shared sentence, from any school in the district that has the same one.
  const history = shared ? loadSavedHistory(findings.filter((f) => f.quote === shared.finding.quote)) : null;
  // The state's own district-wide defiance-only counts, beside a clear defiance sentence from this district.
  const defiance = sharedFinding(findings.filter((f) => f.ruleId === DEFIANCE_LAW), "clear")?.finding;
  const practice = defiance ? loadDefiancePractice() : null;
  const practiceRows = defiance ? practiceForDistrict(practice, schools[0].districtCds) : [];
  const deadlaw = loadDeadlaw();
  const repealedRows = repealedForDistrict(
    deadlaw,
    rows.flatMap((r) => (r.result ? [r.result] : [])),
  );

  return (
    <div className="flex flex-col gap-16">
      <header className="flex flex-col gap-3">
        <p>
          <Link href={href("/")} className="text-ink-soft underline">
            {t("school.back")}
          </Link>
        </p>
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{schools[0].district}</h1>
        <p className="text-lg text-ink-soft">{t("district.county", { county: schools[0].county })}</p>
        <p className="mt-2 max-w-[44ch] text-[1.35rem] leading-snug font-semibold">
          {tCount("district.summarySchools", schools.length)}{" "}
          {(withClear > 0 || withMaybe === 0) && tCount("district.summaryConflict", withClear)}
          {withMaybe > 0 &&
            (withClear > 0 ? (
              <> {tCount("district.summaryMoreMaybe", withMaybe)}</>
            ) : (
              tCount("district.summaryMaybe", withMaybe)
            ))}
        </p>
      </header>

      {deadlaw && <RepealedNote rows={repealedRows} totals={deadlaw.totals} scope="district" />}

      {shared && (
        <section
          aria-labelledby="shared"
          className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center"
        >
          <div>
            <h2 id="shared" className="display text-[1.75rem] leading-tight">
              {t(sharedMaybe ? "district.sharedMaybeTitle" : "district.sharedTitle")}
            </h2>
            <p className="mt-2 max-w-[44ch] text-ink-soft">
              {shared.schools === 1
                ? t("district.sharedOne")
                : t("district.sharedMany", { n: shared.schools, total: schools.length })}
            </p>
            {sharedMaybe && (
              <p className="mt-3 inline-flex tag bg-pen-wash">
                {t("school.level.possible")}
              </p>
            )}
            {sharedMaybe && <p className="mt-2 max-w-[44ch]">{t("school.levelHelp.possible")}</p>}
          </div>
          <HandbookPage
            title={displayTitle(sharedDoc)}
            pageLabel={t("school.page", { page: shared.finding.page })}
            quote={shared.finding.quote}
            quoteLabel={t("school.quoteLabel")}
            picture={
              evidenceFor(loadEvidence(), shared.finding.id).length > 0 ? (
                <div className="flex flex-col gap-3">
                  {evidenceFor(loadEvidence(), shared.finding.id).map((row) => (
                    <EvidencePicture
                      key={row.image}
                      row={row}
                      alt={t("home.pictureAlt", { page: row.page, quote: shared.finding.quote })}
                      zoomLabel={t("home.pictureZoom")}
                    />
                  ))}
                </div>
              ) : undefined
            }
          >
            {sharedDoc?.fetchedAt && <p>{t("school.readOn", { date: formatDate(sharedDoc.fetchedAt) })}</p>}
            <p className="mt-1 font-semibold text-ink">{t("home.proofPosted")}</p>
            {/^https?:\/\//.test(shared.finding.sourceUrl) && (
              <a href={shared.finding.sourceUrl} className="font-semibold text-ink underline" rel="noopener noreferrer">
                {t("home.proofOpenFile")}
              </a>
            )}
          </HandbookPage>
        </section>
      )}

      {history && <SavedCopies history={history} />}

      {defiance && (
        <StatePractice
          file={practice}
          rows={practiceRows}
          quote={{
            text: defiance.quote,
            pageLabel: t("school.page", { page: defiance.page }),
            docTitle: displayTitle(docs.get(defiance.docId)),
          }}
        />
      )}

      <section aria-labelledby="schools">
        <h2 id="schools" className="display text-[1.75rem] leading-tight">
          {t("district.schoolsTitle")}
        </h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map(({ school, status }) => (
            <li key={school.cds}>
              <Link
                href={href(`/school/${school.cds}`)}
                className="flex h-full flex-col gap-1.5 rounded-lg bg-paper px-5 py-4 no-underline transition-colors hover:bg-pen-wash focus-visible:bg-pen-wash"
              >
                <span className="font-bold">{school.name}</span>
                <span className="text-[0.95rem] text-ink-soft">
                  {school.city}. {t("school.grades", { low: school.gradeLow, high: school.gradeHigh })}
                </span>
                <span className={`mt-1 self-start tag ${STATUS_STYLE[status]}`}>
                  {t(`status.${status}`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="handbooks" className="rule-top">
        <h2 id="handbooks" className="display text-[1.75rem] leading-tight">
          {t("district.handbooksTitle")}
        </h2>
        {handbooks.length === 0 ? (
          <p className="mt-2">{t("district.noHandbooks")}</p>
        ) : (
          <ul className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {handbooks.map((doc) => (
              <li key={doc.id}>
                <a href={doc.url} className="font-semibold break-words text-ink underline" rel="noopener noreferrer">
                  {displayTitle(doc)}
                </a>
                <DocFile doc={doc} />
                <span className="block text-[0.95rem] text-ink-soft">
                  {districtDocumentLine(doc, results)}.{" "}
                  {t("school.checkedOn", { date: formatDate(doc.fetchedAt) })}
                  {doc.textStatus === "scanned" && <>. {t("school.docScanned")}</>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
