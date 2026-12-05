// The county map, its legend and the county table for one state (California on /map, Illinois on /il).
// Moved out of app/(en)/map/page.tsx unchanged so both states draw the same way; `schoolBase` picks where school
// links go ("" for California, "/il" for Illinois).
import { CountyMap, type MapCounty } from "@/components/county-map";
import type { School, SchoolResult } from "@/lib/schema";
import { formatNumber, t, tCount } from "@/lib/ui/i18n";
import { BUCKET_FILL, countyKey, countyStats, type CountyStats } from "@/lib/ui/map";
import { schoolStatus } from "@/lib/ui/school-status";

export interface CountyGeo {
  width: number;
  height: number;
  counties: { fips: string; name: string; d: string }[];
}

const SCHOOLS_IN_PANEL = 40;
const percent = (share: number) => `${Math.round(share * 100)}%`;

function label(name: string, s: CountyStats | undefined): string {
  if (!s || s.handbooksRead === 0) return t("map.labelNotRead", { county: name });
  return tCount("map.labelRead", s.handbooksRead, {
    county: name,
    clear: s.handbooksWithClear,
    share: percent(s.share ?? 0),
  });
}

/** Counties with handbooks read, and the counties in the data that the map has no shape for. */
export function mapCountyKeys(geo: CountyGeo, schools: readonly School[], results: readonly SchoolResult[]) {
  const stats = countyStats(schools, results);
  const mapKeys = new Set(geo.counties.map((c) => countyKey(c.name)));
  return {
    // Counted from the counties the map draws, as /map always did.
    readCounties: geo.counties.filter((c) => (stats.get(countyKey(c.name))?.bucket ?? null) !== null).length,
    offMap: [...stats.keys()].filter((k) => !mapKeys.has(k)),
  };
}

export function StateMap({
  geo,
  schools,
  results,
  schoolBase = "",
}: {
  geo: CountyGeo;
  schools: readonly School[];
  results: readonly SchoolResult[];
  schoolBase?: string;
}) {
  const stats = countyStats(schools, results);
  const resultByCds = new Map(results.map((r) => [r.cds, r]));

  const counties: MapCounty[] = geo.counties.map((c) => {
    const key = countyKey(c.name);
    const s = stats.get(key);
    const inCounty = schools
      .filter((sc) => countyKey(sc.county) === key)
      .map((sc) => ({ sc, status: schoolStatus(resultByCds.get(sc.cds) ?? null) }))
      .sort(
        (a, b) =>
          Number(b.status !== "not_checked") - Number(a.status !== "not_checked") || a.sc.name.localeCompare(b.sc.name),
      );
    return {
      fips: c.fips,
      name: c.name,
      d: c.d,
      bucket: s?.bucket ?? null,
      label: label(c.name, s),
      schools: s?.schools ?? 0,
      handbooksRead: s?.handbooksRead ?? 0,
      handbooksWithClear: s?.handbooksWithClear ?? 0,
      shareText: s?.share == null ? null : percent(s.share),
      topSchools: inCounty
        .slice(0, SCHOOLS_IN_PANEL)
        .map(({ sc, status }) => ({ cds: sc.cds, name: sc.name, status: t(`status.${status}`) })),
      moreSchools: Math.max(0, inCounty.length - SCHOOLS_IN_PANEL),
    };
  });
  const legend = [
    { fill: "pattern", text: t("map.legendNotRead") },
    { fill: BUCKET_FILL[0], text: t("map.legend0") },
    { fill: BUCKET_FILL[1], text: t("map.legend1") },
    { fill: BUCKET_FILL[2], text: t("map.legend2") },
    { fill: BUCKET_FILL[3], text: t("map.legend3") },
    { fill: BUCKET_FILL[4], text: t("map.legend4") },
  ];

  return (
    <>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[0.95rem]" aria-label={t("map.legendLabel")}>
        {legend.map((l) => (
          <li key={l.text} className="flex items-center gap-2">
            <span
              aria-hidden
              className="inline-block h-4 w-6 rounded"
              style={
                l.fill === "pattern"
                  ? { backgroundImage: "repeating-linear-gradient(45deg, #f4f6f9 0 3px, #b7c3d1 3px 5px)" }
                  : { background: l.fill }
              }
            />
            {l.text}
          </li>
        ))}
      </ul>

      <CountyMap
        schoolBase={schoolBase}
        width={geo.width}
        height={geo.height}
        counties={counties}
        text={{
          mapLabel: t("map.mapLabel"),
          pick: t("map.pick"),
          schools: t("map.panelSchools"),
          read: t("map.panelRead"),
          withClear: t("map.panelClear"),
          share: t("map.panelShare"),
          notRead: t("map.panelNotRead"),
          schoolsTitle: t("map.panelSchoolsTitle"),
          more: t("map.panelMore"),
          noSchools: t("map.panelNoSchools"),
        }}
      />

      <section aria-labelledby="table">
        <h2 id="table" className="display text-[1.75rem] leading-tight">
          {t("map.tableTitle")}
        </h2>
        <div
          className="paper mt-4 max-h-[32rem] overflow-auto"
          tabIndex={0}
          aria-label={t("map.tableTitle")}
        >
          <table className="tnum w-full min-w-[30rem] text-left text-[0.95rem]">
            <thead className="sticky top-0 bg-chalk-deep">
              <tr>
                <th scope="col" className="px-3 py-2">
                  {t("map.colCounty")}
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  {t("map.colSchools")}
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  {t("map.colRead")}
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  {t("map.colClear")}
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  {t("map.colShare")}
                </th>
              </tr>
            </thead>
            <tbody>
              {counties.map((c, i) => (
                <tr key={c.fips} className={i % 2 ? "bg-chalk/60" : undefined}>
                  <th scope="row" className="px-3 py-1.5 font-bold">
                    {c.name}
                  </th>
                  <td className="px-3 py-1.5 text-right">{formatNumber(c.schools)}</td>
                  <td className="px-3 py-1.5 text-right">{formatNumber(c.handbooksRead)}</td>
                  <td className="px-3 py-1.5 text-right">
                    {c.handbooksRead ? formatNumber(c.handbooksWithClear) : "—"}
                  </td>
                  <td className="px-3 py-1.5 text-right whitespace-nowrap">{c.shareText ?? t("map.notReadShort")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
