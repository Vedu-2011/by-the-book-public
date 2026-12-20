// "How this was checked": short rows from the finding's logic-check file (docs/LOGIC.md, "Six lines for the design
// lane"). Open on a laptop, closed on a phone (a <details>). The check file's own sentences are English, marked so.
import type { HowChecked as HowCheckedData } from "@/lib/ui/logic";
import { LogicLines } from "@/components/logic-line";
import { pageRanges } from "@/lib/ui/logic";
import { formatNumber, getLang, t } from "@/lib/ui/i18n";

interface HowCheckedProps {
  data: HowCheckedData;
  lawCite: string;
  lawUrl: string;
  /** Keeps ids unique when several cards are on one page. */
  idSuffix: string;
  /** Rows only, always open, no title (the /story step has its own heading). */
  bare?: boolean;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-5">
      <dt className="font-semibold text-ink">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function Rows({ data, lawCite, lawUrl }: Omit<HowCheckedProps, "idSuffix">) {
  const command = `npx tsx scripts/logic.ts verify ${data.replayId}`;
  return (
    <>
      <dl className="mt-4 flex flex-col gap-4">
        <Row label={t("howChecked.handbook")}>
          <q lang="en">{data.handbookWords}</q> <span className="text-ink-soft">{t("school.page", { page: data.page })}</span>
        </Row>
        <Row label={t("howChecked.law")}>
          <span lang="en">{data.lawWords.map((w) => `“${w}”`).join(" … ")}</span>{" "}
          <a href={lawUrl} className="font-semibold underline" rel="noopener noreferrer">
            {lawCite}
          </a>
        </Row>
        <Row label={t("howChecked.testCase")}>
          <span>
            <LogicLines lines={[data.whatHappened, data.handbookSays]} lang={getLang()} />
          </span>
          {data.assumptions.length > 0 && (
            <span className="mt-1 block text-[0.92rem] text-ink-soft">
              <LogicLines lines={data.assumptions} lang={getLang()} />
            </span>
          )}
        </Row>
        <Row label={t("howChecked.excuse")}>
          {t("howChecked.pagesSearched", {
            pages: pageRanges(data.pagesSearched),
            n: formatNumber(new Set(data.pagesSearched).size),
          })}{" "}
          {data.wordsFound.length === 0 ? (
            t("howChecked.nothingFound")
          ) : (
            <span className="mt-1 flex flex-col gap-1">
              {data.wordsFound.map((w, i) => (
                <span key={i}>
                  <q lang="en">{w.words}</q> <span className="text-ink-soft">{t("school.page", { page: w.page })}</span>
                </span>
              ))}
            </span>
          )}
        </Row>
        <Row label={t("howChecked.again")}>
          <span className="block">{t("howChecked.sameAnswer")}</span>
          <details className="mt-1">
            <summary className="cursor-pointer text-[0.95rem] underline">{t("howChecked.showCommand")}</summary>
            <code className="mt-2 block overflow-x-auto rounded-lg bg-paper px-3 py-2 text-[0.85rem] break-all whitespace-pre-wrap">
              {command}
            </code>
          </details>
        </Row>
      </dl>
      <p className="mt-4 font-semibold text-ink">{t("howChecked.twoCheckers")}</p>
    </>
  );
}

export function HowChecked({ data, lawCite, lawUrl, idSuffix, bare = false }: HowCheckedProps) {
  if (bare) {
    return (
      <div id={`how-checked-${idSuffix}`} data-testid="how-checked">
        <Rows data={data} lawCite={lawCite} lawUrl={lawUrl} />
      </div>
    );
  }
  return (
    <section aria-label={t("howChecked.title")} id={`how-checked-${idSuffix}`} className="rule-top" data-testid="how-checked">
      {/* Phone: closed until tapped. Laptop: open, the same rows. */}
      <details className="sm:hidden">
        <summary className="cursor-pointer text-[1.1rem] font-bold">
          {t("howChecked.title")}
        </summary>
        <Rows data={data} lawCite={lawCite} lawUrl={lawUrl} />
      </details>
      <div className="hidden sm:block">
        <h3 className="text-[1.15rem] font-bold">
          {t("howChecked.title")}
        </h3>
        <Rows data={data} lawCite={lawCite} lawUrl={lawUrl} />
      </div>
    </section>
  );
}
