// The research dataset block on /data: every number comes from public-data/research/MANIFEST.json, never typed.
import Link from "next/link";
import { DataTable } from "@/components/data-table";
import { formatDate, formatNumber, href, t } from "@/lib/ui/i18n";
import { STARTER_NOTEBOOK_HREF, STARTER_R_HREF } from "@/lib/ui/starter";
import { combinedFiles, type Manifest, type ManifestFile } from "@/lib/ui/research";

export const SITE_DATA_URL = "https://getbythebook.vercel.app/data";
export const REPORT_URL = "https://github.com/Vedu-2011/by-the-book-public/issues/new?title=Data%20error%3A%20";
const FILE_BASE = "/data/files/";
const ROW_KEY: Record<string, string> = { handbooks: "data.rowHandbooks", findings: "data.rowFindings", laws: "data.rowLaws", "state-laws": "data.rowStateLaws" };

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The suggested citation, built from the manifest (APA-style data set entry). */
export function suggestedCitation(m: Manifest): string {
  const year = (m.released ?? "").slice(0, 4);
  const released = m.released ? ` (released ${m.released})` : "";
  return `By the Book contributors (${year}). ${m.name}, version ${m.version}${released} [Data set]. ${SITE_DATA_URL}`;
}

function FileLink({ file, label }: { file: ManifestFile; label: string }) {
  return (
    <a href={`${FILE_BASE}${file.file}`} download className="inline-block py-1 font-semibold text-ink underline">
      {label} <span className="text-ink-soft">({formatBytes(file.bytes)})</span>
      <span className="sr-only"> {file.file}</span>
    </a>
  );
}

export function ResearchDataset({ manifest }: { manifest: Manifest }) {
  const files = combinedFiles(manifest);
  const csvs = files.filter((f) => f.format === "csv");
  const zip = files.find((f) => f.format === "zip");
  const handbooks = csvs.find((f) => f.kind === "handbooks");
  const sum = (key: "handbookFiles" | "handbooksRead") => manifest.states.reduce((acc, s) => acc + (s[key] ?? 0), 0);
  const rows = csvs.map((csv) => {
    const parquet = files.find((f) => f.kind === csv.kind && f.format === "parquet");
    return [
      <code key="f" className="font-mono">{csv.file.replace(/\.csv$/, "")}</code>,
      t(ROW_KEY[csv.kind ?? ""] ?? "data.rowFindings"),
      formatNumber(csv.rows ?? 0),
      <span key="d" className="flex flex-wrap gap-x-3">
        <FileLink file={csv} label="CSV" />
        {parquet && <FileLink file={parquet} label="Parquet" />}
      </span>,
    ];
  });

  return (
    <section aria-labelledby="dataset" className="flex max-w-4xl flex-col gap-4" data-testid="research-dataset">
      <h2 id="dataset" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t("data.datasetTitle")}
      </h2>
      <p className="max-w-[68ch]">{t("data.datasetIntro")}</p>
      <p className="font-semibold">
        {t("data.release", { version: manifest.version, date: formatDate(manifest.released ?? "") })}
      </p>
      <DataTable
        label={t("site.tableOf", { title: t("data.datasetTitle") })}
        head={[t("data.colFile"), t("data.colRow"), t("data.colRows"), t("data.colDownload")]}
        rows={rows}
      />
      {handbooks && (
        <p className="max-w-[68ch] text-[0.95rem] text-ink-soft">
          {t("data.denominator", {
            rows: formatNumber(handbooks.rows ?? 0),
            files: formatNumber(sum("handbookFiles")),
            read: formatNumber(sum("handbooksRead")),
          })}
        </p>
      )}
      {zip && (
        <div className="flex max-w-[68ch] flex-col items-start gap-3">
          <p>{t("data.zip", { size: formatBytes(zip.bytes) })}</p>
          <a href={`${FILE_BASE}${zip.file}`} download className="btn">
            {t("data.zipLink")}
          </a>
          {manifest.earlier.length > 0 && (
            <p className="text-[0.95rem] text-ink-soft" data-testid="earlier-versions">
              {t("data.earlierVersions")}{" "}
              {manifest.earlier.map((e, i) => (
                <span key={e.file}>
                  {i > 0 && " · "}
                  <a href={`${FILE_BASE}${e.file}`} download className="font-semibold text-ink underline">
                    {t("data.earlierZip", { version: e.version, date: formatDate(e.released) })}
                  </a>
                </span>
              ))}
            </p>
          )}
        </div>
      )}
      <ul className="flex flex-col gap-1">
        <li>
          <Link href={href("/data/codebook")} className="font-semibold text-ink underline">
            {t("data.codebookLink")}
          </Link>
        </li>
        <li>
          <a href={`${FILE_BASE}MANIFEST.json`} download className="font-semibold text-ink underline">
            {t("data.manifestLink")}
          </a>
        </li>
        <li data-testid="starter-links">
          {t("data.starterIntro")}{" "}
          <a href={STARTER_NOTEBOOK_HREF} download className="font-semibold text-ink underline">
            {t("data.starterPython")}
          </a>{" "}
          ·{" "}
          <a href={STARTER_R_HREF} download className="font-semibold text-ink underline">
            {t("data.starterR")}
          </a>
        </li>
      </ul>

      <h3 id="cite" className="mt-4 scroll-mt-8 text-[1.25rem] font-bold">{t("data.citeTitle")}</h3>
      <p className="max-w-[68ch] rounded-md bg-desk px-4 py-3" data-testid="data-citation" lang="en">
        {suggestedCitation(manifest)}
      </p>
      <p className="max-w-[68ch] text-[0.95rem]">
        {t("data.citeNote")}{" "}
        <a href={`${FILE_BASE}CITATION.cff`} download className="font-semibold text-ink underline">
          CITATION.cff
        </a>
      </p>

      <h3 className="mt-4 text-[1.25rem] font-bold">{t("data.licenceTitle")}</h3>
      <p className="max-w-[68ch]">{t("data.licenceBody")}</p>
      <p>
        <a href={`${FILE_BASE}LICENSE.md`} download className="font-semibold text-ink underline">
          {t("data.licenceLink")}
        </a>
      </p>

      <h3 className="mt-4 text-[1.25rem] font-bold">{t("data.reportTitle")}</h3>
      <p className="max-w-[68ch]">{t("data.reportBody")}</p>
      <p>
        <a href={REPORT_URL} className="font-semibold text-ink underline" rel="noopener noreferrer" target="_blank">
          {t("data.reportLink")}
        </a>
      </p>
    </section>
  );
}
