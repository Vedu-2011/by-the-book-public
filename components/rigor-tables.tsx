// /judges: the two honesty tables an engineer asks for.
// 1. Coverage next to precision: of every passage the engine read for a live law, how many it called clear / worth a
//    look / can't tell / none (public-data/live/calls.json), beside the hidden-test precision with its 95% range.
// 2. Plain AI vs By the Book on the same hidden passages, with 95% Wilson ranges, and a plain sentence when they overlap.
// Every number is read from the published files; nothing is typed here.
import type { ReactNode } from "react";
import { roundPercent, shortRange, wilsonRange } from "@/lib/ui/bench";
import type { BaselineFile } from "@/lib/ui/baseline";
import { share, type CallsFile } from "@/lib/ui/calls";
import { formatNumber as n, t } from "@/lib/ui/i18n";

export interface PrecisionRow {
  ruleId: string;
  right: number;
  of: number;
}

function Table({ label, head, children }: { label: string; head: string[]; children: ReactNode }) {
  return (
    <div className="paper mt-4 overflow-x-auto" tabIndex={0} aria-label={label}>
      <table className="tnum w-full min-w-[42rem] text-left text-[0.95rem]">
        <caption className="sr-only">{label}</caption>
        <thead>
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

/** "20 of 21" and, under it, "95% range 77–99%". */
export function RightWithRange({ right, of }: { right: number; of: number }) {
  const range = wilsonRange(right, of);
  return (
    <>
      <span className="whitespace-nowrap font-semibold">{t("judges.rightFigure", { right: n(right), of: n(of) })}</span>
      {range && (
        <span className="block whitespace-nowrap text-[0.88rem] text-ink-soft" data-testid="range">
          {t("rigor.range", { low: roundPercent(range.low), high: roundPercent(range.high) })}
        </span>
      )}
    </>
  );
}

function lawLabel(ruleId: string, state: string): string {
  return t(`rigor.law.${ruleId}`, { state: t(`states.${state}`) });
}

function Count({ part, read }: { part: number; read: number }) {
  return (
    <>
      <span className="font-semibold">{n(part)}</span>{" "}
      <span className="text-ink-soft">({roundPercent(share(part, read))})</span>
    </>
  );
}

export function CoverageTable({ calls, precision }: { calls: CallsFile; precision: readonly PrecisionRow[] }) {
  const head = [t("rigor.colLaw"), t("rigor.colRead"), t("rigor.colClear"), t("rigor.colPossible"), t("rigor.colCantTell"), t("rigor.colNone"), t("rigor.colPrecision")];
  return (
    <section aria-labelledby="coverage" data-testid="coverage-table">
      <h2 id="coverage" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t("rigor.coverageTitle")}
      </h2>
      <p className="mt-2 max-w-[70ch]">{t("rigor.coverageIntro")}</p>
      <Table label={t("rigor.coverageTitle")} head={head}>
        {calls.laws.map((law) => {
          const keys = precision.filter((p) => p.ruleId === law.ruleId);
          return (
            <tr key={law.ruleId} className="align-top">
              <th scope="row" className="px-4 py-3 font-semibold">{lawLabel(law.ruleId, law.state)}</th>
              <td className="px-4 py-3 text-right font-semibold">{n(law.read)}</td>
              <td className="px-4 py-3 text-right"><Count part={law.clear} read={law.read} /></td>
              <td className="px-4 py-3 text-right"><Count part={law.possible} read={law.read} /></td>
              <td className="px-4 py-3 text-right">
                <Count part={law.cantTell} read={law.read} />
                {law.cantTellShown > 0 && (
                  <span className="block text-[0.88rem] text-ink-soft">{t("rigor.shownAsLook", { n: n(law.cantTellShown) })}</span>
                )}
              </td>
              <td className="px-4 py-3 text-right"><Count part={law.none} read={law.read} /></td>
              <td className="px-4 py-3 text-right">
                {keys.length === 0
                  ? <span className="text-sm opacity-80">{t("rigor.noHidden")}</span>
                  : keys.map((k, i) => (
                      <span key={i} className={i > 0 ? "mt-1 block" : "block"}>
                        <RightWithRange right={k.right} of={k.of} />
                      </span>
                    ))}
              </td>
            </tr>
          );
        })}
      </Table>
      <p className="mt-3 max-w-[70ch] text-[0.95rem] text-ink-soft">{t("rigor.coverageNote")}</p>
    </section>
  );
}

/** Under the accuracy card: how often the engine answers at all, over every live law, so the score is never read alone. */
export function CoverageLine({ calls }: { calls: CallsFile }) {
  const sum = (pick: (law: CallsFile["laws"][number]) => number) => calls.laws.reduce((total, law) => total + pick(law), 0);
  const read = sum((l) => l.read), clear = sum((l) => l.clear), cantTell = sum((l) => l.cantTell);
  if (read === 0) return null;
  return (
    <p className="mt-2" data-testid="card-coverage">
      {t("rigor.cardCoverage", {
        read: n(read), clear: n(clear), clearPct: roundPercent(share(clear, read)),
        cantTell: n(cantTell), cantTellPct: roundPercent(share(cantTell, read)),
      })}{" "}
      <a href="#coverage" className="font-semibold text-ink underline">{t("rigor.cardCoverageLink")}</a>
    </p>
  );
}

/** True when two 95% ranges share any value: the test can't tell the two apart. */
export function rangesOverlap(a: { right: number; of: number }, b: { right: number; of: number }): boolean {
  const ra = wilsonRange(a.right, a.of);
  const rb = wilsonRange(b.right, b.of);
  if (!ra || !rb) return true;
  return ra.low <= rb.high && rb.low <= ra.high;
}

interface Pair {
  key: string;
  set: string;
  ruleId: string;
  state: string;
  keyLabel: string;
  btb: { right: number; of: number };
  plain: { right: number; of: number };
}

export function baselinePairs(file: BaselineFile): Pair[] {
  const pick = (system: string, set: string, keyName: string) =>
    file.passages.find((r) => r.system === system && r.set === set && r.keyName === keyName);
  return file.passages
    .filter((r) => r.system === "by-the-book")
    .flatMap((r) => {
      const plain = pick("plain-ai-with-law", r.set, r.keyName);
      if (!plain) return [];
      return [{
        key: `${r.set}-${r.keyName}`,
        set: r.set,
        ruleId: r.ruleId,
        state: r.ruleId.startsWith("il-") ? "IL" : "CA",
        keyLabel: t(`rigor.key.${r.keyName}`),
        btb: { right: r.clearRight, of: r.clearCalls },
        plain: { right: plain.clearRight, of: plain.clearCalls },
      }];
    });
}

export function BaselineCiTable({ file }: { file: BaselineFile }) {
  const pairs = baselinePairs(file);
  if (pairs.length === 0) return null;
  const allOverlap = pairs.every((p) => rangesOverlap(p.btb, p.plain));
  const whole = file.handbooks;
  const btbWhole = whole.rows.find((r) => r.system === "by-the-book");
  const plainWhole = whole.rows.find((r) => r.system === "plain-ai-with-law");
  const head = [t("rigor.colLaw"), t("rigor.colKey"), t("rigor.colBtb"), t("rigor.colPlain"), t("rigor.colVerdict")];
  return (
    <section aria-labelledby="baseline-ci" data-testid="baseline-ci">
      <h2 id="baseline-ci" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t("rigor.baselineTitle")}
      </h2>
      <p className="mt-2 max-w-[70ch]">{t("rigor.baselineIntro")}</p>
      <Table label={t("rigor.baselineTitle")} head={head}>
        {pairs.map((p) => (
          <tr key={p.key} className="align-top">
            <th scope="row" className="px-4 py-3 font-semibold">{lawLabel(p.ruleId, p.state)}</th>
            <td className="px-4 py-3 text-right">{p.keyLabel}</td>
            <td className="px-4 py-3 text-right"><RightWithRange {...p.btb} /></td>
            <td className="px-4 py-3 text-right"><RightWithRange {...p.plain} /></td>
            <td className="px-4 py-3 text-right">{rangesOverlap(p.btb, p.plain) ? t("rigor.overlap") : t("rigor.apart")}</td>
          </tr>
        ))}
      </Table>
      <p className="mt-3 max-w-[70ch] font-semibold" data-testid="baseline-verdict">
        {allOverlap ? t("rigor.allOverlap") : t("rigor.someApart")}
      </p>
      {btbWhole && plainWhole && (
        <p className="mt-2 max-w-[70ch]" data-testid="baseline-whole">
          {t("rigor.wholeLine", {
            n: n(whole.n),
            btbQuotes: n(btbWhole.quoteOnPage),
            btbGiven: n(btbWhole.quotesGiven),
            plainQuotes: n(plainWhole.quoteOnPage),
            plainGiven: n(plainWhole.quotesGiven),
            plainFlags: n(plainWhole.flagsOnClean),
            ofClean: n(plainWhole.ofClean),
            btbRange: shortRange(btbWhole.quoteOnPage, btbWhole.quotesGiven),
            plainRange: shortRange(plainWhole.quoteOnPage, plainWhole.quotesGiven),
            flagRange: shortRange(plainWhole.flagsOnClean, plainWhole.ofClean),
          })}
        </p>
      )}
    </section>
  );
}
