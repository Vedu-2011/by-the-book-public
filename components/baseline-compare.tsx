// /method → "Compared with the simple ways": every row of public-data/live/baseline.json as a plain table, with one
// plain sentence per row. Rows are shown as they are in the file, including any where the simple way ties or wins.
// Rendered only when the file exists (the page passes null otherwise and this renders nothing).
import { roundPercent, SMALL_TEST, wilsonRange } from "@/lib/ui/bench";
import type { ReactNode } from "react";
import type { RuleCard } from "@/lib/schema";
import {
  type BaselineFile,
  type BaselineHandbookRow,
  type BaselinePassageRow,
  type BaselineSearchRow,
  formatSeconds,
  formatUsd,
  hasBaselineRows,
  passageGroups,
} from "@/lib/ui/baseline";
import { formatDate, formatNumber as n, hasMessage, t, tCount } from "@/lib/ui/i18n";
import { lawName } from "@/components/laws";

interface BaselineCompareProps {
  file: BaselineFile | null;
  rules: readonly RuleCard[];
}

function stateName(code: string): string {
  const key = `states.${code.toUpperCase()}`;
  return hasMessage(key) ? t(key) : code;
}

function systemName(system: string): string {
  const key = `baseline.systems.${system}`;
  return hasMessage(key) ? t(key) : system;
}

function LawLabel({ ruleId, rules }: { ruleId: string; rules: readonly RuleCard[] }) {
  const rule = rules.find((r) => r.id === ruleId);
  const name = rule ? lawName(rule) : { text: ruleId, lang: "en" as const };
  return <span lang={name.lang}>{name.text}</span>;
}

function Table({ label, head, children }: { label: string; head: string[]; children: ReactNode }) {
  return (
    <div className="paper mt-4 overflow-x-auto" tabIndex={0} aria-label={label}>
      <table className="tnum w-full min-w-[40rem] text-left text-[0.95rem]">
        <caption className="sr-only">{label}</caption>
        <thead className="bg-chalk-deep">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={`px-4 py-2.5 align-bottom leading-tight ${i > 0 ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** The first cell of a row: what the row is, with its plain sentence under it. */
function RowHead({ title, sentence }: { title: ReactNode; sentence: string }) {
  return (
    <th scope="row" className="max-w-[26rem] min-w-[15rem] px-4 py-3 align-top font-semibold">
      {title}
      <span className="mt-1 block text-[0.9rem] font-normal text-ink-soft">{sentence}</span>
    </th>
  );
}

const CELL = "px-4 py-3 text-right align-top";

function SearchRows({ rows, rules }: { rows: readonly BaselineSearchRow[]; rules: readonly RuleCard[] }) {
  const c = (k: string) => t(`baseline.searchCols.${k}`);
  return (
    <>
      <h3 className="mt-8 text-[1.2rem] font-bold">{t("baseline.searchTitle")}</h3>
      <Table
        label={t("baseline.searchTitle")}
        head={[c("law"), c("handbooks"), c("handbooksClear"), c("pages"), c("pagesClear")]}
      >
        {rows.map((row) => (
          <tr key={`${row.ruleId}-${row.state}-${row.word}`} className="odd:bg-paper even:bg-chalk">
            <RowHead
              title={
                <>
                  <LawLabel ruleId={row.ruleId} rules={rules} />, {stateName(row.state)}{" "}
                  <span className="font-normal">
                    ({c("word")}: “{row.word}”)
                  </span>
                </>
              }
              sentence={tCount("baseline.searchSentence", row.handbooksClear, {
                word: row.word,
                opened: n(row.handbooksWithWord),
              })}
            />
            <td className={CELL}>{n(row.handbooksWithWord)}</td>
            <td className={CELL}>{n(row.handbooksClear)}</td>
            <td className={CELL}>{n(row.pagesWithWord)}</td>
            <td className={CELL}>{n(row.pagesClear)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function passageSentence(row: BaselinePassageRow): string {
  const keyKey = `twoWays.key.${row.keyName}`;
  const vars = { system: systemName(row.system), key: hasMessage(keyKey) ? t(keyKey) : row.keyName };
  const main =
    row.clearCalls === 0
      ? t("baseline.passageSentenceNone", vars)
      : t("baseline.passageSentence", {
          ...vars,
          right: n(row.clearRight),
          calls: n(row.clearCalls),
        });
  return row.quotesNotInText === null ? main : `${main} ${tCount("baseline.passageQuotes", row.quotesNotInText)}`;
}

function PassageRows({ file, rules }: { file: BaselineFile; rules: readonly RuleCard[] }) {
  const c = (k: string) => t(`baseline.passageCols.${k}`);
  return (
    <>
      <h3 className="mt-10 text-[1.2rem] font-bold">{t("baseline.passagesTitle")}</h3>
      <p className="mt-2 max-w-[62ch]">{t("baseline.passagesBody", { model: file.model })}</p>
      {passageGroups(file.passages).map((group) => {
        const rule = rules.find((r) => r.id === group.ruleId);
        const caption = t("baseline.setCaption", {
          law: rule ? lawName(rule).text : group.ruleId,
          state: stateName(rule?.jurisdiction ?? "CA"),
          n: n(Math.max(...group.rows.map((r) => r.n))),
        });
        return (
          <div key={group.set} className="mt-6">
            <h4 className="font-semibold">{caption}</h4>
            <Table label={caption} head={[c("system"), c("right"), c("decided"), c("quotes")]}>
              {group.rows.map((row) => (
                <tr key={`${row.system}-${row.keyName}`} className="odd:bg-paper even:bg-chalk">
                  <RowHead
                    title={
                      <>
                        {systemName(row.system)}{" "}
                        <span className="font-normal">
                          ({c("key")}: {row.keyName})
                        </span>
                      </>
                    }
                    sentence={passageSentence(row)}
                  />
                  <td className={CELL}>
                    {t("baseline.of", {
                      a: n(row.clearRight),
                      b: n(row.clearCalls),
                    })}
                  </td>
                  <td className={CELL}>{t("baseline.of", { a: n(row.decided), b: n(row.n) })}</td>
                  <td className={CELL}>
                    {row.quotesNotInText === null ? t("baseline.notMeasured") : n(row.quotesNotInText)}
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        );
      })}
    </>
  );
}

function handbookSentence(row: BaselineHandbookRow): string {
  return t("baseline.handbookSentence", {
    system: systemName(row.system),
    found: n(row.foundKnown),
    ofKnown: n(row.ofKnown),
    onPage: n(row.quoteOnPage),
    given: n(row.quotesGiven),
    flags: n(row.flagsOnClean),
    ofClean: n(row.ofClean),
    usd: formatUsd(row.usd),
    seconds: formatSeconds(row.seconds),
  });
}

/** Under a small false-flag count: how high the true rate could still be (95% Wilson range). */
function FlagRange({ flags, of }: { flags: number; of: number }) {
  const range = of > 0 && of <= SMALL_TEST ? wilsonRange(flags, of) : null;
  if (!range) return null;
  return (
    <span className="mt-1 block min-w-[16ch] text-[0.85rem] font-normal text-ink-soft" data-testid="small-test-range">
      {t("method.rangeHigh", { pct: roundPercent(range.high) })}
    </span>
  );
}

function HandbookRows({ file }: { file: BaselineFile }) {
  const c = (k: string) => t(`baseline.handbookCols.${k}`);
  return (
    <>
      <h3 className="mt-10 text-[1.2rem] font-bold">{t("baseline.handbooksTitle")}</h3>
      <p className="mt-2 max-w-[62ch]">
        {t("baseline.handbooksBody", {
          n: n(file.handbooks.n),
          seed: file.handbooks.seed,
        })}
      </p>
      <Table
        label={t("baseline.handbooksTitle")}
        head={[c("system"), c("found"), c("onPage"), c("flags"), c("usd"), c("seconds")]}
      >
        {file.handbooks.rows.map((row) => (
          <tr key={row.system} className="odd:bg-paper even:bg-chalk">
            <RowHead title={systemName(row.system)} sentence={handbookSentence(row)} />
            <td className={CELL}>{t("baseline.of", { a: n(row.foundKnown), b: n(row.ofKnown) })}</td>
            <td className={CELL}>
              {t("baseline.of", {
                a: n(row.quoteOnPage),
                b: n(row.quotesGiven),
              })}
            </td>
            <td className={CELL}>
              {t("baseline.of", { a: n(row.flagsOnClean), b: n(row.ofClean) })}
              <FlagRange flags={row.flagsOnClean} of={row.ofClean} />
            </td>
            <td className={CELL}>{formatUsd(row.usd)}</td>
            <td className={CELL}>{formatSeconds(row.seconds)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

export function BaselineCompare({ file, rules }: BaselineCompareProps) {
  if (!hasBaselineRows(file)) return null;
  return (
    <section aria-labelledby="baseline" className="scroll-mt-8">
      <h2 id="baseline" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t("baseline.title")}
      </h2>
      <p className="mt-3 max-w-[62ch]">{t("baseline.intro")}</p>
      {file.search.length > 0 && <SearchRows rows={file.search} rules={rules} />}
      {file.passages.length > 0 && <PassageRows file={file} rules={rules} />}
      {file.handbooks.rows.length > 0 && <HandbookRows file={file} />}
      <p className="mt-4 text-[0.95rem] text-ink-soft">
        {t("baseline.fileLine", {
          date: formatDate(file.generatedAt),
          model: file.model,
        })}
      </p>
    </section>
  );
}
