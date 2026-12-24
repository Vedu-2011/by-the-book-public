// /judges, round 3: By the Book vs plain AI on 100 held-out whole handbooks (public-data/live/whole-v2.json).
// The table uses the agreed answer key (a conflict only where both blind keys say so); the sentences under it give the
// paired McNemar test for each key and say plainly when a difference is not significant. Nothing is typed here.
import { RightWithRange } from "@/components/rigor-tables";
import { formatNumber as n, t } from "@/lib/ui/i18n";
import { formatP, plainCatchesMoreButFlagsWorse, type WholeV2File, type WholeV2Key } from "@/lib/ui/whole-v2";

const MEASURES = ["precision", "recall", "cleanFlagged", "handbooksCorrect"] as const;

function verdict(p: number, alpha: number): string {
  return p < alpha ? t("rigor.v2.significant") : t("rigor.v2.notSignificant");
}

/** McNemar b = only By the Book right, c = only plain AI right; the leader is named only when the test says they differ. */
function handbookLine(row: WholeV2Key, alpha: number): string {
  const h = row.mcnemar.handbooks;
  if (h.p >= alpha) return t("rigor.v2.handbooksNotApart", { p: formatP(h.p) });
  return t("rigor.v2.handbooksApart", { p: formatP(h.p), leader: h.b > h.c ? t("rigor.colBtb") : t("rigor.v2.plainShort") });
}

function KeyLine({ row, alpha }: { row: WholeV2Key; alpha: number }) {
  const { handbooks, conflicts } = row.mcnemar;
  return (
    <li>
      {t("rigor.v2.keyLine", {
        key: t(`rigor.v2.key.${row.key}`),
        hp: formatP(handbooks.p),
        hVerdict: verdict(handbooks.p, alpha),
        cp: formatP(conflicts.p),
        cVerdict: verdict(conflicts.p, alpha),
      })}
    </li>
  );
}

export function WholeV2Table({ file }: { file: WholeV2File }) {
  const agreed = file.keys.find((k) => k.key === "agreed");
  if (!agreed) return null;
  const head = [t("rigor.v2.colMeasure"), t("rigor.colBtb"), t("rigor.colPlain")];
  const label = t("rigor.v2.title", { n: n(file.handbooks.total) });
  return (
    <section aria-labelledby="whole-v2" data-testid="whole-v2">
      <h2 id="whole-v2" className="display text-[1.75rem] leading-tight sm:text-[2rem]">{label}</h2>
      <p className="mt-2 max-w-[70ch]">
        {t("rigor.v2.intro", {
          n: n(file.handbooks.total), ca: n(file.handbooks.CA), il: n(file.handbooks.IL),
          known: n(file.handbooks.known), clean: n(file.handbooks.clean),
        })}
      </p>
      <div className="paper mt-4 overflow-x-auto" tabIndex={0} aria-label={label}>
        <table className="tnum w-full min-w-[20rem] text-left text-[0.95rem] [&_[data-testid=range]]:whitespace-normal max-sm:[&_td]:px-2.5 max-sm:[&_th]:px-2.5">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr>
              {head.map((x, i) => (
                <th key={x} scope="col" className={`px-4 py-2.5 align-bottom leading-tight ${i > 0 ? "text-right" : ""}`}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MEASURES.map((m) => (
              <tr key={m} className="align-top" data-testid={`whole-v2-${m}`}>
                <th scope="row" className="px-4 py-3 font-semibold">{t(`rigor.v2.measure.${m}`)}</th>
                <td className="px-4 py-3 text-right"><RightWithRange {...agreed.byTheBook[m]} /></td>
                <td className="px-4 py-3 text-right"><RightWithRange {...agreed.plainAi[m]} /></td>
              </tr>
            ))}
            <tr className="align-top" data-testid="whole-v2-quotes">
              <th scope="row" className="px-4 py-3 font-semibold">{t("rigor.v2.measure.quotes")}</th>
              <td className="px-4 py-3 text-right"><RightWithRange {...file.quotesOnPage.byTheBook} /></td>
              <td className="px-4 py-3 text-right"><RightWithRange {...file.quotesOnPage.plainAi} /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-[70ch] font-semibold" data-testid="whole-v2-verdict">
        {handbookLine(agreed, file.alpha)}{" "}
        {t(plainCatchesMoreButFlagsWorse(agreed) ? "rigor.v2.tradeoff" : "rigor.v2.sideBySide", {
          btbRight: n(agreed.byTheBook.precision.right), btbOf: n(agreed.byTheBook.precision.of),
          plainRight: n(agreed.plainAi.precision.right), plainOf: n(agreed.plainAi.precision.of),
          btbCaught: n(agreed.byTheBook.recall.right), plainCaught: n(agreed.plainAi.recall.right), of: n(agreed.plainAi.recall.of),
          cp: formatP(agreed.mcnemar.conflicts.p), cVerdict: verdict(agreed.mcnemar.conflicts.p, file.alpha),
        })}
      </p>
      <ul className="mt-2 max-w-[70ch] list-disc pl-5 text-[0.95rem]" data-testid="whole-v2-keys">
        {file.keys.map((k) => <KeyLine key={k.key} row={k} alpha={file.alpha} />)}
      </ul>
      <p className="mt-3 max-w-[70ch] text-[0.95rem] text-ink-soft">
        {t("rigor.v2.limits", {
          keyA: file.models.keyA, keyB: file.models.keyB, plain: file.models.plain,
          disagreements: n(file.disagreements), usd: file.spentUsd.toFixed(2),
        })}
      </p>
      <p className="mt-3 max-w-[70ch] text-[0.95rem] text-ink-soft" data-testid="whole-v2-misses">{t("rigor.v2.misses")}</p>
    </section>
  );
}
