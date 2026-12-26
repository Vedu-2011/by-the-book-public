// The pages of a state other than California (Illinois /il, Minnesota /mn, Oklahoma /ok): the state's own page, one
// school, one district. Same building blocks as the California pages (law groups, finding cards, "Laws we check",
// handbooks read). Every count comes from that state's own files (public-data/live/states/<x>/), and its sentences
// from messages "<il|mn|ok>.*". Until a state's card is switched on its pages say "coming soon" and show no finding.
import Link from "next/link";
import { notFound } from "next/navigation";
import { DocFile } from "@/components/doc-file";
import { FindingCard } from "@/components/finding-card";
import { FixCheck } from "@/components/fix-check";
import { FIX_STATES, fixForFinding, loadFixState, type FixStateCode } from "@/lib/ui/history-fix";
import { IlLegislativeSection } from "@/components/il-legislative";
import { LawSlip } from "@/components/handbook-page";
import { LawCountList, LawHeading, LawsWeCheck } from "@/components/laws";
import { mapCountyKeys, StateMap } from "@/components/state-map";
import { loadDraftCards, loadEvidence, loadHistoryRow, loadLogicChecks, loadReuse, loadRules } from "@/lib/ui/data";
import { displayTitle } from "@/lib/ui/doc-title";
import { schoolClaim } from "@/lib/ui/document-kind";
import { docsHeading, nothingFoundWords, onlyOtherDocuments, schoolDescription, whoseDocument } from "@/lib/ui/document-words";
import { evidenceFor } from "@/lib/ui/evidence";
import ilGeo from "@/lib/ui/geo/il-counties.json";
import { timeRow } from "@/lib/ui/history";
import { cardText, formatDate, formatNumber, getLang, href, keepShortEnding, t, tCount } from "@/lib/ui/i18n";
import { groupByLaw, lawCounts, mergeRepeats, openElsewhere, partialGrades, schoolLaws } from "@/lib/ui/laws";
import { howChecked } from "@/lib/ui/logic";
import { sameWordsFor } from "@/lib/ui/reuse";
import { schoolStatus } from "@/lib/ui/school-status";
import {
  isStateLive,
  loadStateDistrictSchools,
  loadStateIndex,
  loadStateLawText,
  loadStateResult,
  loadStateResultIds,
  loadStateResults,
  loadStateSchool,
  loadStateSchools,
  stateCheckNote,
  stateLaws,
} from "@/lib/ui/state-data";
import { cardState, districtPath, schoolPath, stateInfo, type OtherState } from "@/lib/ui/states";

/** The county map, only for a state whose county shapes the site has (lib/ui/geo). */
const COUNTY_GEO: Partial<Record<OtherState, typeof ilGeo>> = { IL: ilGeo };

/** The message group for a state's own sentences: "il", "mn", "ok". */
const msg = (code: OtherState) => code.toLowerCase();

/**
 * Which school pages are built ahead: schools with a finding first, then the rest in id order, up to the cap. The
 * others are built on their first visit.
 */
export function schoolParams(code: OtherState, cap: number, placeholder: string): { id: string }[] {
  const ids = loadStateResultIds(code);
  const withFindings = new Set(ids.filter((id) => (loadStateResult(code, id)?.findings.length ?? 0) > 0));
  const picked = [...ids.filter((id) => withFindings.has(id)), ...ids.filter((id) => !withFindings.has(id))].slice(0, cap);
  const fallback = loadStateSchools(code)[0]?.cds ?? placeholder;
  return (picked.length > 0 ? picked : [fallback]).map((id) => ({ id }));
}

export function stateSchoolMeta(code: OtherState, id: string): { title: string; description?: string } {
  const school = loadStateSchool(code, id);
  if (!school) return { title: t("school.notFoundTitle") };
  const names = { school: school.name, district: school.district };
  const result = isStateLive(code) ? loadStateResult(code, id) : null;
  return { title: school.name, description: schoolDescription(result, names, t(`${msg(code)}.metaSchool`, names)) };
}

export function stateDistrictMeta(code: OtherState, id: string): { title: string; description?: string } {
  const district = loadStateDistrictSchools(code, id)[0]?.district;
  if (!district) return { title: t("district.notFoundTitle") };
  const results = isStateLive(code) ? loadStateDistrictSchools(code, id).map((s) => loadStateResult(code, s.cds)) : [];
  return { title: district, description: t(onlyOtherDocuments(results) ? "docKind.metaDistrict" : `${msg(code)}.metaDistrict`, { district }) };
}

/** /il, /mn, /ok: the state's law, and once it is live its counts, counts per law and (Illinois) the county map. */
export function StateHome({ code }: { code: OtherState }) {
  const rule = stateLaws(code)[0] ?? null;
  const draftTitle = loadDraftCards().find((c) => cardState(c) === code)?.title ?? null;
  const m = msg(code);
  return (
    <article className="flex flex-col gap-12" data-testid={`state-page-${code}`}>
      <header className="max-w-3xl">
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t(`states.${code}`)}</h1>
        <p className="mt-4 max-w-[52ch] text-[1.2rem] leading-snug">{t(`${m}.intro`)}</p>
      </header>
      {isStateLive(code) ? <LiveState code={code} /> : <ComingSoon code={code} lawTitle={rule?.title ?? draftTitle} />}
      {code === "IL" && isStateLive(code) && <IlLegislativeSection />}
      {rule && <StateLaw code={code} />}
    </article>
  );
}

function ComingSoon({ code, lawTitle }: { code: OtherState; lawTitle: string | null }) {
  const id = `${msg(code)}-soon`;
  return (
    <section aria-labelledby={id} className="max-w-2xl rule-top">
      <h2 id={id} className="display text-[1.75rem] leading-tight">
        {t("laws.state.soon")}
      </h2>
      <p className="mt-2 max-w-[60ch]">{t(`${msg(code)}.soonBody`)}</p>
      {lawTitle && (
        <p className="mt-3 font-semibold" lang="en">
          {lawTitle}
        </p>
      )}
    </section>
  );
}

function LiveState({ code }: { code: OtherState }) {
  const index = loadStateIndex(code);
  if (!index) return null;
  const m = msg(code);
  const geo = COUNTY_GEO[code];
  const schools = loadStateSchools(code);
  const results = loadStateResults(code);
  const { handbooksRead, handbooksWithConflict } = index.counts;
  const id = `${m}-counts`;
  const checkNote = stateCheckNote(code);

  return (
    <>
      <section aria-labelledby={id} className="max-w-3xl">
        <h2 id={id} className="display text-[2rem] leading-tight sm:text-[2.6rem]" data-testid="state-counts">
          {tCount(`${m}.read`, handbooksRead)} {tCount(`${m}.conflict`, handbooksWithConflict)}
        </h2>
        <p className="mt-3 text-ink-soft">
          {t("home.dataDate", { date: formatDate(index.dataDate) })}{" "}
          {geo &&
            tCount(`${m}.countiesRead`, mapCountyKeys(geo, schools, results).readCounties, {
              total: formatNumber(geo.counties.length),
            })}
          {checkNote && <> {checkNote}</>}
        </p>
        <LawCountList counts={lawCounts(results, loadRules(), code)} className="mt-5" headingLevel={3} showState={false} />
      </section>
      {geo && <StateMap geo={geo} schools={schools} results={results} schoolBase={stateInfo(code).base} />}
    </>
  );
}

/** The state's "how the clear matches were checked" line on its school and district pages (none for a benchmarked state). */
function CheckNote({ code }: { code: OtherState }) {
  const note = stateCheckNote(code);
  return note ? (
    <p className="max-w-[70ch] text-ink-soft" data-testid="state-check-note">
      {note}
    </p>
  ) : null;
}

/** The law slip: the card's plain words beside the official text it points to. */
function StateLaw({ code }: { code: OtherState }) {
  const rule = stateLaws(code)[0];
  const lawText = loadStateLawText(rule);
  const plain = cardText(rule.plain, getLang());
  const title = cardText({ en: rule.title, es: rule.titleEs }, getLang());
  const m = msg(code);
  const id = `${m}-law`;
  return (
    <section aria-labelledby={id} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
      <div>
        <h2 id={id} className="display text-[1.75rem] leading-tight">
          {t(`${m}.lawTitle`)}
        </h2>
        {/* The card's Spanish title on /es when it has one, else the English title marked lang="en". */}
        <p className="mt-3 text-[1.2rem] font-semibold" lang={title.lang}>
          {title.text}
        </p>
        <p className="mt-3 max-w-[60ch]" lang={plain.lang}>
          {plain.text}
        </p>
        <p className="mt-3 font-bold">{t("school.notAdvice")}</p>
      </div>
      <LawSlip heading={t(`${m}.slipHeading`, { cite: rule.law.cite })} excerpt={lawText}>
        <p className="mt-4 flex flex-col gap-1.5 text-[0.98rem]">
          <a href={rule.law.url} className="font-semibold text-ink underline" rel="noopener noreferrer">
            {t("school.lawLink", { cite: rule.law.cite })}
          </a>
          <span className="text-ink-soft">{t(`${m}.lawFetched`, { date: formatDate(rule.law.fetchedAt) })}</span>
        </p>
      </LawSlip>
    </section>
  );
}

function Panel({ title, body }: { title: string; body: string }) {
  return (
    <section className="max-w-2xl rule-top">
      <h2 className="display text-[1.75rem] leading-tight">{title}</h2>
      <p className="mt-2 max-w-[60ch]">{body}</p>
    </section>
  );
}

/** One school in a state's own part of the site. */
export function StateSchool({ code, id }: { code: OtherState; id: string }) {
  const school = loadStateSchool(code, id);
  if (!school) notFound();
  const m = msg(code);
  const base = stateInfo(code).base;

  const live = isStateLive(code);
  const result = loadStateResult(code, id);
  const docs = result?.docs ?? [];
  // The same sentence in two of the school's handbooks shows once (mergeRepeats), and counts once.
  const { findings, repeats } = mergeRepeats(live ? (result?.findings ?? []).filter((f) => f.status !== "hidden") : []);
  const open = findings.filter((f) => f.status === "open");
  const groups = groupByLaw(findings, stateLaws(code));
  const readHandbook = result?.state === "findings" || result?.state === "none_found";
  const claim = schoolClaim(result);
  // "Is the sentence still there?" (history-fix covers California and Illinois only).
  const fixFile = (FIX_STATES as readonly string[]).includes(code) ? loadFixState(code as FixStateCode) : null;

  let panel: { title: string; body: string } | null = null;
  if (!live) panel = { title: t("laws.state.soon"), body: t(`${m}.soonSchool`) };
  else if (!result || result.state === "no_handbook")
    panel = { title: t("school.noHandbookTitle"), body: t("school.noHandbookBody") };
  else if (result.state === "unreadable")
    panel = { title: t("school.unreadableTitle"), body: t("school.unreadableBody") };
  else if (open.length === 0) panel = nothingFoundWords(result, `${t(`${m}.noneBody`)} ${t("school.noneCaveat")}`, "i");

  return (
    <div className="flex flex-col gap-14">
      <header className="flex flex-col gap-3">
        <p>
          <Link href={href(base)} className="text-ink-soft underline">
            {t(`${m}.back`)}
          </Link>
        </p>
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{school.name}</h1>
        <p className="text-lg text-ink-soft">
          {school.city},{" "}
          <Link href={href(districtPath(code, school.districtCds))} className="text-ink underline">
            {keepShortEnding(school.district)}
          </Link>
          <span className="mx-2" aria-hidden>
            /
          </span>
          {t(`states.${code}`)}
          <span className="mx-2" aria-hidden>
            /
          </span>
          {t("school.grades", { low: school.gradeLow, high: school.gradeHigh })}
          {school.charter && <>, {t("school.charter").toLowerCase()}</>}
        </p>
        {open.length > 0 && (
          <p className="mt-2 max-w-[40ch] text-[1.35rem] leading-snug font-semibold" data-testid="state-school-summary">
            {tCount(`${m}.summary`, open.length)}
          </p>
        )}
        {open.length > 0 && <CheckNote code={code} />}
      </header>

      {panel && <Panel {...panel} />}

      {groups.map(({ rule, findings: lawFindings }) => (
        <section key={rule.id} aria-labelledby={`law-${rule.id}`} className="flex flex-col gap-10">
          <LawHeading
            rule={rule}
            id={`law-${rule.id}`}
            count={lawFindings.filter((f) => f.status === "open").length}
            elsewhere={openElsewhere(groups, rule.id)}
            grades={partialGrades(rule, school)}
          />
          {lawFindings.map((finding) => {
            const fix = fixForFinding(fixFile, finding);
            return (
            <FindingCard
              key={finding.id}
              finding={finding}
              doc={docs.find((d) => d.id === finding.docId)}
              rule={rule}
              schoolName={school.name}
              districtName={school.district}
              lawExcerpt={loadStateLawText(rule)}
              pictures={evidenceFor(loadEvidence(), finding.id)}
              timeRow={timeRow(loadHistoryRow(finding))}
              fixCheck={fix && <FixCheck view={fix} />}
              howChecked={howChecked(loadLogicChecks(), finding, school)}
              sameWords={sameWordsFor(loadReuse(), finding)}
              alsoIn={(repeats.get(finding.id) ?? []).map((r) => ({
                doc: docs.find((d) => d.id === r.docId),
                page: r.page,
              }))}
            />
            );
          })}
        </section>
      ))}

      {readHandbook && claim !== "unconfirmed" && (
        <LawsWeCheck laws={schoolLaws(school, open, loadRules(), loadDraftCards(), code)} claim={claim} voice="i" />
      )}

      {result && docs.length > 0 && (
        <section aria-labelledby="docs">
          <h2 id="docs" className="display text-[1.75rem] leading-tight">
            {docsHeading(result)}
          </h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {docs.map((doc) => (
              <li key={doc.id} className="paper flex flex-col gap-1 px-5 py-4">
                <a href={doc.url} className="font-semibold break-words text-ink underline" rel="noopener noreferrer">
                  {displayTitle(doc)}
                </a>
                <DocFile doc={doc} />
                <span className="text-[0.95rem] text-ink-soft">
                  {t("school.checkedOn", { date: formatDate(doc.fetchedAt) })}. {whoseDocument(doc, result, school.district, "i")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** A district's schools, each linking to its school page; once the state is live, each with its status. */
export function StateDistrict({ code, id }: { code: OtherState; id: string }) {
  const schools = loadStateDistrictSchools(code, id);
  if (schools.length === 0) notFound();
  const live = isStateLive(code);
  const { district, county } = schools[0];
  const m = msg(code);
  const listId = `${m}-schools`;

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col gap-3">
        <p>
          <Link href={href(stateInfo(code).base)} className="text-ink-soft underline">
            {t(`${m}.back`)}
          </Link>
        </p>
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{district}</h1>
        <p className="text-lg text-ink-soft">
          {t(`${m}.countyLine`, { county })}
          <span className="mx-2" aria-hidden>
            /
          </span>
          {tCount(`${m}.districtSchools`, schools.length)}
        </p>
        {live && <CheckNote code={code} />}
      </header>

      {!live && (
        <section className="max-w-2xl rule-top">
          <h2 className="display text-[1.75rem] leading-tight">{t("laws.state.soon")}</h2>
          <p className="mt-2 max-w-[60ch]">{t(`${m}.soonBody`)}</p>
        </section>
      )}

      <section aria-labelledby={listId}>
        <h2 id={listId} className="display text-[1.75rem] leading-tight">
          {t(`${m}.schoolsTitle`)}
        </h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {schools.map((school) => (
            <li key={school.cds}>
              <Link
                href={href(schoolPath(code, school.cds))}
                className="paper flex flex-col gap-1 px-5 py-4 no-underline hover:bg-pen-wash"
              >
                <span className="font-semibold text-ink underline">{school.name}</span>
                <span className="text-[0.95rem] text-ink-soft">
                  {school.city}
                  {live && <>. {t(`status.${schoolStatus(loadStateResult(code, school.cds))}`)}</>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
