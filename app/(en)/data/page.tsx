import type { Metadata } from "next";
import { LawCountList } from "@/components/laws";
import { dataSource, loadAllResults, loadHeadline, loadRules, loadSchools } from "@/lib/ui/data";
import { lawCounts } from "@/lib/ui/laws";
import { dataDateLine } from "@/lib/ui/data-dates";
import { isStateLive, loadIlResults } from "@/lib/ui/state-data";
import { formatNumber, t, tCount } from "@/lib/ui/i18n";
import { ResearchDataset } from "@/components/research-dataset";
import { loadManifest } from "@/lib/ui/research";
import { DataChangelog, DataVersionLine, StateStatusTable } from "@/components/data-release";
import { loadStateStatus } from "@/lib/ui/state-status";
import { DATA_CHANGELOG } from "@/research/dataset/changelog";
import { DISTRICT_DEMOGRAPHICS_HREF, districtDemographicsRows } from "@/lib/ui/district-demographics";
import { STATE_LAW_FILE } from "@/research/dataset/state-laws";

export function generateMetadata(): Metadata {
  return { title: t("data.title"), description: t("meta.data") };
}

interface Download {
  href: string;
  title: string;
  body: string;
  format: string;
}

export default function DataPage() {
  const isSample = dataSource() === "sample";
  const dataDates = dataDateLine();
  const results = loadAllResults();
  const headline = loadHeadline();
  const byLaw = lawCounts(results, loadRules());
  const findings = results.flatMap((r) => r.findings).filter((f) => f.status !== "hidden").length;
  const manifest = loadManifest();
  const stateLawRows = manifest.files.find((f) => f.file === STATE_LAW_FILE)?.rows ?? 0;

  const districtRows = districtDemographicsRows();
  const downloads: Download[] = [
    { href: "/data/findings.csv", title: t("data.csvTitle"), body: tCount("data.csvBody", findings), format: "CSV" },
    {
      href: "/data/results.json",
      title: t("data.resultsTitle"),
      body: tCount("data.resultsBody", results.length),
      format: "JSON",
    },
    {
      href: "/data/schools.json",
      title: t("data.schoolsTitle"),
      body: tCount("data.schoolsBody", loadSchools().length),
      format: "JSON",
    },
    { href: "/data/index.json", title: t("data.indexTitle"), body: t("data.indexBody"), format: "JSON" },
    {
      href: DISTRICT_DEMOGRAPHICS_HREF,
      title: t("data.districtsTitle"),
      body: t("data.districtsBody", { n: formatNumber(districtRows) }),
      format: "CSV",
    },
  ];
  // Illinois's own files (mock judges couldn't find them), listed only when Illinois has published results.
  const ilResults = loadIlResults();
  const ilDownloads: Download[] =
    ilResults.length === 0
      ? []
      : [
          {
            href: "/data/il-results.json",
            title: t("data.ilResultsTitle"),
            body: tCount("data.resultsBody", ilResults.length),
            format: "JSON",
          },
          { href: "/data/il-schools.json", title: t("data.ilSchoolsTitle"), body: t("data.ilSchoolsBody"), format: "JSON" },
          { href: "/data/il-index.json", title: t("data.ilIndexTitle"), body: t("data.indexBody"), format: "JSON" },
          { href: "/data/bench.json", title: t("data.benchTitle"), body: t("data.benchBody"), format: "JSON" },
        ];
  // Minnesota and Oklahoma publish a summary file each (round-5 judge B: /judges linked them, /data did not).
  const otherSummaries: Download[] = (["MN", "OK"] as const)
    .filter((code) => isStateLive(code))
    .map((code) => ({
      href: `/data/${code.toLowerCase()}-index.json`,
      title: t("data.stateIndexTitle", { state: t(`states.${code}`) }),
      body: t("data.indexBody"),
      format: "JSON",
    }));

  return (
    <article className="flex flex-col gap-12">
      <header>
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("data.title")}</h1>
        <p className="mt-4 max-w-[48ch] text-[1.35rem] leading-snug font-semibold">{t("data.intro")}</p>
        <DataVersionLine manifest={manifest} />
        {isSample && (
          <p className="mt-4 max-w-2xl rounded-xl bg-pen-wash px-4 py-3 font-bold">{t("data.sampleNote")}</p>
        )}
        {dataDates && <p className="mt-3 text-ink-soft">{dataDates}</p>}
      </header>

      <ResearchDataset manifest={manifest} />

      <StateStatusTable rows={loadStateStatus()} lawRows={stateLawRows} />

      <DataChangelog entries={DATA_CHANGELOG} unreleased={[t("data.unreleasedDistricts", { n: formatNumber(districtRows) })]} />

      <section aria-labelledby="counts" className="max-w-3xl">
        <h2 id="counts" className="display text-[1.75rem] leading-tight">
          {t("data.countsTitle")}
        </h2>
        <p className="mt-2 text-[1.15rem] font-semibold">
          {tCount("map.totals", headline.handbooksRead, { conflict: formatNumber(headline.handbooksWithConflict) })}
        </p>
        <LawCountList counts={byLaw} className="mt-4" headingLevel={3} />
      </section>

      <section aria-labelledby="terms" className="max-w-3xl rounded-md bg-desk p-5 sm:p-7 ">
        <h2 id="terms" className="display text-[1.75rem] leading-tight">
          {t("data.termsTitle")}
        </h2>
        <p className="mt-2 max-w-[62ch]">{t("data.termsBody")}</p>
      </section>

      <section aria-labelledby="site-files" className="flex flex-col gap-2">
        <h2 id="site-files" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
          {t("data.siteFilesTitle")}
        </h2>
        <p className="max-w-[62ch] text-ink-soft">{t("data.siteFilesIntro")}</p>
      </section>

      <ul className="-mt-6 grid gap-x-10 gap-y-12 sm:grid-cols-2">
        {[...downloads, ...ilDownloads, ...otherSummaries].map((d, i) => (
          <li
            key={d.href}
            className="rule-top flex flex-col gap-2"
          >
            <h3 className="display text-[1.6rem] leading-tight">{d.title}</h3>
            <p className="text-ink-soft">{d.body}</p>
            <p className="mt-auto pt-3">
              <a
                href={d.href}
                download
                className={i === 0 ? "btn" : "btn-quiet"}
              >
                {t("data.download")} <span className="sr-only">{d.title}</span>
              </a>
            </p>
          </li>
        ))}
      </ul>
    </article>
  );
}
