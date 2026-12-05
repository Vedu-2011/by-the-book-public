// Illinois by state legislative district (ui-5 step 4; an Illinois advocate asked for it, to talk to lawmakers). On /il:
// the Illinois House and Senate districts, each with its handbooks read and handbooks that appear to conflict, each row
// opening that district's page with its schools. Every number is read from states/il/legislative.json
// (lib/ui/il-legislative.ts), with the file's own source line.
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  chamberDistricts,
  findDistrict,
  legislativePath,
  loadIlLegislative,
  type Chamber,
  type IlLegislative,
  type LegislativeDistrict,
} from "@/lib/ui/il-legislative";
import { formatNumber, href, t, tCount } from "@/lib/ui/i18n";
import { schoolStatus } from "@/lib/ui/school-status";
import { loadStateResult, loadStateSchools } from "@/lib/ui/state-data";
import { schoolPath } from "@/lib/ui/states";

/** "House District 19" / "Distrito 19 de la Cámara". */
export function districtName(chamber: Chamber, district: string): string {
  return t(`il.legislative.${chamber}Name`, { n: String(Number(district)) });
}

function Counts({ row }: { row: LegislativeDistrict }) {
  return (
    <>
      {tCount("states.read", row.handbooksRead)} · {tCount("states.mapConflict", row.handbooksThatAppearToConflict)}
    </>
  );
}

/** The datasets behind the numbers. A district page links its own chamber's boundary file; /il links both. */
function SourceLine({ file, chamber }: { file: IlLegislative; chamber?: Chamber }) {
  const { tiger, schools } = file.sources;
  const links = (chamber ? [chamber] : (["house", "senate"] as const)).map((c) => ({ chamber: c, url: tiger[c] }));
  return (
    <p className="mt-5 max-w-[70ch] text-[0.95rem] text-ink-soft" data-testid="il-legislative-source">
      {t("il.legislative.sourceDistricts")} <span lang="en">{tiger.name}</span> <span lang="en">({tiger.vintage})</span>:{" "}
      {links.map((l, i) => (
        <span key={l.chamber}>
          {i > 0 && ", "}
          <a href={l.url} className="underline" rel="noopener noreferrer">
            {t(`il.legislative.${l.chamber}`)}
          </a>
        </span>
      ))}
      . {t("il.legislative.sourceSchools")}{" "}
      <a href={schools.url} className="underline" rel="noopener noreferrer" lang="en">
        {schools.name}
      </a>
      .{" "}
      {t("il.legislative.placed", {
        placed: formatNumber(file.counts.placedInBothChambers),
        total: formatNumber(file.counts.schoolsInIndex),
        notPlaced: formatNumber(file.counts.notPlaced),
      })}
    </p>
  );
}

function ChamberList({ file, chamber }: { file: IlLegislative; chamber: Chamber }) {
  const rows = chamberDistricts(file, chamber);
  return (
    <details className="rule-top" data-testid={`il-legislative-${chamber}`}>
      <summary className="cursor-pointer text-[1.15rem] font-bold">
        {t(`il.legislative.${chamber}`)}{" "}
        <span className="font-normal text-ink-soft">{tCount("il.legislative.districts", rows.length)}</span>
      </summary>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => (
          <li key={row.district}>
            <Link
              href={href(legislativePath(chamber, row.district))}
              className="paper flex flex-col gap-0.5 px-4 py-3 no-underline hover:bg-marker-soft"
            >
              <span className="font-semibold text-ink underline">{districtName(chamber, row.district)}</span>
              <span className="sr-only">: </span>
              <span className={`text-[0.95rem] ${row.handbooksThatAppearToConflict > 0 ? "text-ink" : "text-ink-soft"}`}>
                <Counts row={row} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The /il section, or nothing while there is no current legislative.json. */
export function IlLegislativeSection() {
  const file = loadIlLegislative();
  if (!file) return null;
  return (
    <section aria-labelledby="il-legislative" data-testid="il-legislative">
      <h2 id="il-legislative" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t("il.legislative.title")}
      </h2>
      <p className="mt-2 max-w-[62ch]">{t("il.legislative.intro")}</p>
      <div className="mt-5 flex flex-col gap-4">
        <ChamberList file={file} chamber="house" />
        <ChamberList file={file} chamber="senate" />
      </div>
      <p className="mt-4 max-w-[70ch] text-[0.95rem] text-ink-soft">{t("il.legislative.overlap")}</p>
      <SourceLine file={file} />
    </section>
  );
}

/** /il/legislative/<house|senate>/<n>: the district's counts and its schools, each with its status. */
export function IlLegislativeDistrict({ chamber, district }: { chamber: Chamber; district: string }) {
  const file = loadIlLegislative();
  const row = file ? findDistrict(file, chamber, district) : null;
  if (!file || !row) notFound();
  const byId = new Map(loadStateSchools("IL").map((s) => [s.cds, s]));
  const schools = row.schoolIds
    .map((id) => byId.get(id))
    .filter((s): s is NonNullable<typeof s> => s !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <p>
          <Link href={href("/il")} className="text-ink-soft underline">
            {t("il.back")}
          </Link>
        </p>
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{districtName(chamber, row.district)}</h1>
        <p className="text-[1.2rem] font-semibold" data-testid="il-legislative-counts">
          {tCount("il.legislative.schoolsCount", row.schools)} · <Counts row={row} />
        </p>
        <p className="max-w-[70ch] text-ink-soft">{t("il.legislative.overlap")}</p>
      </header>
      <section aria-labelledby="il-legislative-schools">
        <h2 id="il-legislative-schools" className="display text-[1.75rem] leading-tight">
          {t("il.schoolsTitle")}
        </h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2" data-testid="il-legislative-schools">
          {schools.map((school) => (
            <li key={school.cds}>
              <Link
                href={href(schoolPath("IL", school.cds))}
                className="paper flex flex-col gap-1 px-5 py-4 no-underline hover:bg-marker-soft"
              >
                <span className="font-semibold text-ink underline">{school.name}</span>
                <span className="text-[0.95rem] text-ink-soft">
                  {school.city}. {t(`status.${schoolStatus(loadStateResult("IL", school.cds))}`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <SourceLine file={file} chamber={chamber} />
    </div>
  );
}
