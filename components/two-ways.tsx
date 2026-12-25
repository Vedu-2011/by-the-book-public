// /method "Two ways to decide": today's decision and the logic check side by side on the hidden passages, both answer
// keys (bench/logic/REPORT.md), the doc's own "where it is worse" sentences in full (docs/LOGIC.md), and what happens
// when both must agree (public-data/live/logic/consensus.json). Every number is read from those files.
import type { Consensus } from "@/lib/ui/data";
import type { TwoWaysRow } from "@/lib/ui/logic";
import { formatNumber, hasMessage, t } from "@/lib/ui/i18n";
import { dataText } from "@/lib/ui/data-es";

interface TwoWaysProps {
  rows: readonly TwoWaysRow[];
  worse: readonly string[];
  consensus: Consensus | null;
}

const name = (group: string, id: string) => (hasMessage(`twoWays.${group}.${id}`) ? t(`twoWays.${group}.${id}`) : id);

export function TwoWays({ rows, worse, consensus }: TwoWaysProps) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="two-ways-title" id="two-ways" className="scroll-mt-8">
      <h2 id="two-ways-title" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t("twoWays.title")}
      </h2>
      <div className="mt-4 grid max-w-5xl gap-4 sm:grid-cols-2">
        <div className="rule-top">
          <h3 className="font-bold">{t("twoWays.todayTitle")}</h3>
          <p className="mt-1">{t("twoWays.todayBody")}</p>
        </div>
        <div className="rule-top">
          <h3 className="font-bold">{t("twoWays.logicTitle")}</h3>
          <p className="mt-1">{t("twoWays.logicBody")}</p>
        </div>
      </div>

      <p className="mt-6 max-w-[62ch]">{t("twoWays.tableIntro")}</p>
      <div className="mt-3 max-w-5xl overflow-x-auto" role="region" aria-label={t("site.tableOf", { title: t("twoWays.title") })} tabIndex={0}>
        <table className="w-full min-w-[40rem] border-collapse text-left text-[0.95rem]">
          <thead className="bg-ink text-paper">
            <tr>
              <th scope="col" className="px-4 py-2.5">{t("twoWays.colSet")}</th>
              <th scope="col" className="px-4 py-2.5">{t("twoWays.colKey")}</th>
              <th scope="col" className="px-4 py-2.5">{t("twoWays.todayTitle")}</th>
              <th scope="col" className="px-4 py-2.5">{t("twoWays.logicTitle")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.set}-${r.key}`} className="odd:bg-paper even:bg-page align-top">
                <th scope="row" className="px-4 py-2.5 font-semibold">{name("set", r.set)}</th>
                <td className="px-4 py-2.5">{name("key", r.key)}</td>
                <td className="px-4 py-2.5 tnum">{r.today}</td>
                <td className="px-4 py-2.5 tnum">{r.logic}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 max-w-[62ch] text-[0.95rem] text-ink-soft">{t("twoWays.tableNote")}</p>

      {worse.length > 0 && (
        <>
          <h3 className="mt-6 text-[1.2rem] font-bold">{t("twoWays.worseTitle")}</h3>
          <ul className="mt-2 flex max-w-[70ch] list-disc flex-col gap-2 pl-5" data-testid="where-worse">
            {worse.map((line) => (
              <li key={line} lang={dataText(line).lang}>
                {dataText(line).text}
              </li>
            ))}
          </ul>
        </>
      )}

      {consensus && consensus.totals.length > 0 && (
        <div className="mt-6 max-w-[70ch] rounded-md bg-desk p-5 sm:p-7 " data-testid="both-agree">
          <p className="font-semibold">{t("twoWays.bothTitle")}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {consensus.totals.map((row) => (
              <li key={`${row.state}-${row.ruleId}`}>
                {t("twoWays.bothRow", {
                  law: name("rule", row.ruleId),
                  today: formatNumber(row.handbooksClearToday),
                  both: formatNumber(row.handbooksClearBoth),
                })}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[0.95rem] text-ink-soft">{t("twoWays.bothNote")}</p>
        </div>
      )}
    </section>
  );
}
