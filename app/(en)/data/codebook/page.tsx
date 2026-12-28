// /data/codebook: the research dataset's codebook, rendered from the same object that writes CODEBOOK.md.
import type { Metadata } from "next";
import Link from "next/link";
import { DataTable, withCode } from "@/components/data-table";
import { getLang, href, t } from "@/lib/ui/i18n";
import { loadManifest } from "@/lib/ui/research";
import { KNOWN_LIMITS, MISSING_RULE, TABLES, WORDING_RULE, columnDoc } from "@/research/dataset/codebook";
import { CODEBOOK_ES } from "@/research/dataset/codebook-es";

/** Spanish text when the page is in Spanish and a translation exists; otherwise the English codebook text. */
function say(text: string): string {
  return getLang() === "es" ? (CODEBOOK_ES[text] ?? text) : text;
}

/** lang="en" only where the English text is still showing on a Spanish page. */
function langOf(text: string): "en" | undefined {
  return getLang() === "es" && !CODEBOOK_ES[text] ? "en" : undefined;
}

export function generateMetadata(): Metadata {
  return { title: t("codebook.title"), description: t("codebook.metaDescription") };
}

const anchor = (file: string) => `table-${file.replace(/[^a-z0-9]+/gi, "-").replace(/-+$/, "")}`;

export default function CodebookPage() {
  const { version } = loadManifest();
  const head = [t("codebook.colName"), t("codebook.colType"), t("codebook.colMeaning"), t("codebook.colAllowed"), t("codebook.colMissing")];
  return (
    <article className="flex flex-col gap-12">
      <header>
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("codebook.title")}</h1>
        <p className="mt-4 max-w-[52ch] text-[1.35rem] leading-snug font-semibold">{t("codebook.intro", { version })}</p>
        <p className="mt-3 max-w-[62ch] text-ink-soft">{t("codebook.languageNote")}</p>
        <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <Link href={href("/data")} className="font-semibold text-ink underline">
            {t("codebook.back")}
          </Link>
          <a href="/data/files/CODEBOOK.md" download className="font-semibold text-ink underline">
            {t("codebook.download")}
          </a>
        </p>
        <nav aria-label={t("codebook.title")} className="mt-4">
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {TABLES.map((table) => (
              <li key={table.file}>
                <a href={`#${anchor(table.file)}`} className="font-mono text-[0.95rem] underline">
                  {table.file}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <section aria-labelledby="missing" className="flex max-w-4xl flex-col gap-3">
        <h2 id="missing" className="display text-[1.75rem] leading-tight">{t("codebook.missingTitle")}</h2>
        <p className="max-w-[68ch]" lang={langOf(MISSING_RULE)}>{say(MISSING_RULE)}</p>
        <h2 className="display mt-4 text-[1.75rem] leading-tight">{t("codebook.wordingTitle")}</h2>
        <p className="max-w-[68ch] rounded-md bg-pen-wash px-4 py-3 font-semibold" lang={langOf(WORDING_RULE)}>{say(WORDING_RULE)}</p>
      </section>

      {TABLES.map((table) => (
        <section key={table.file} aria-labelledby={anchor(table.file)} className="flex flex-col gap-3 scroll-mt-8">
          <h2 id={anchor(table.file)} className="display text-[1.75rem] leading-tight">
            {say(table.title)} <span className="font-mono text-[1rem] font-normal text-ink-soft">{table.file}</span>
          </h2>
          <p className="max-w-[68ch]">
            <strong>{t("codebook.oneRow")}</strong> <span lang={langOf(table.row)}>{withCode(say(table.row))}</span>
          </p>
          {table.notes && (
            <p className="max-w-[68ch] rounded-md bg-pen-wash px-4 py-3 font-semibold" lang={langOf(table.notes)} data-testid="codebook-table-notes">
              {say(table.notes)}
            </p>
          )}
          <DataTable
            label={say(table.title)}
            head={head}
            minWidth="min-w-[52rem]"
            rows={table.columns.map((col) => {
              const doc = columnDoc(table, col)!;
              return [
                <code key="c" className="font-mono font-semibold" lang="en">
                  {col}
                </code>,
                doc?.type ?? "",
                <span key="m" lang={langOf(doc?.meaning ?? "")}>{withCode(say(doc?.meaning ?? ""))}</span>,
                <span key="a" lang={langOf(doc?.allowed ?? "")}>{withCode(say(doc?.allowed ?? ""))}</span>,
                <span key="x" lang={langOf(doc?.missing ?? "")}>{withCode(say(doc?.missing ?? ""))}</span>,
              ];
            })}
          />
        </section>
      ))}

      <section aria-labelledby="limits" className="flex max-w-4xl flex-col gap-3">
        <h2 id="limits" className="display text-[1.75rem] leading-tight">{t("codebook.limitsTitle")}</h2>
        <ul className="flex max-w-[68ch] list-disc flex-col gap-2 pl-6">
          {KNOWN_LIMITS.map((limit) => (
            <li key={limit} lang={langOf(limit)}>{withCode(say(limit))}</li>
          ))}
        </ul>
      </section>
    </article>
  );
}
