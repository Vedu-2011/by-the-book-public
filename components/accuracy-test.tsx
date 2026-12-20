import {
  benchRows,
  formatPercent,
  keyMakers,
  roundPercent,
  SMALL_TEST,
  wilsonRange,
  type BenchFile,
  type BenchRow,
} from "@/lib/ui/bench";
import { formatNumber as n, t } from "@/lib/ui/i18n";
import { dataText } from "@/lib/ui/data-es";

/** Each scored answer key with its plain label ("Labels by Vedhanth…", "AI answer key 1", …). */
export function labelledBenchRows(bench: BenchFile): (BenchRow & { label: string })[] {
  const scored = benchRows(bench);
  return scored.map((row, i) => ({
    ...row,
    label:
      row.kind === "person"
        ? t("method.testKeyPerson")
        : t("method.testKeyAi", { i: String(scored.slice(0, i + 1).filter((r) => r.kind !== "person").length) }),
  }));
}

/** "Made by: Codex (blind), 100 passages", or for the person's key "Made by a person, blind". From the file only. */
function KeyMakers({ bench, keyId, kind }: { bench: BenchFile; keyId: string; kind: string }) {
  const key = bench.keys.find((k) => k.id === keyId);
  if (!key) return null;
  if (kind === "person") {
    if (key.blind === undefined) return null;
    return (
      <span className="block text-[0.9rem] font-normal text-ink-soft" data-testid="key-maker">
        {t(key.blind ? "method.keyPersonBlind" : "method.keyPersonNotBlind")}
      </span>
    );
  }
  const makers = keyMakers(bench, keyId);
  if (makers.length === 0) return null;
  return (
    <span className="block text-[0.9rem] font-normal text-ink-soft" data-testid="key-maker">
      {t("method.keyMadeBy")}{" "}
      {makers.map((m, i) => (
        <span key={m.who}>
          {i > 0 && "; "}
          <span lang={dataText(m.who).lang}>{dataText(m.who).text}</span>
          {m.count !== null && <>, {t("method.keyPassages", { n: n(m.count) })}</>}
        </span>
      ))}
    </span>
  );
}

/** Under a small count: how low the true rate could still be (95% Wilson range), in plain words. */
export function SmallTestRange({ right, of }: { right: number; of: number }) {
  const range = of > 0 && of <= SMALL_TEST ? wilsonRange(right, of) : null;
  if (!range) return null;
  return (
    <span className="block max-w-[26ch] text-left text-[0.88rem] text-ink-soft sm:ml-auto" data-testid="small-test-range">
      {t("method.rangeLow", { pct: roundPercent(range.low) })}
    </span>
  );
}

/** Honest wording from the bench report; the numbers come from bench.json, never typed here. */
export function AccuracyTest({ bench, benchmarked }: { bench: BenchFile | null; benchmarked: boolean }) {
  if (!bench) {
    return (
      <p className="mt-4 btn-quiet">
        {t("method.testPending")}
      </p>
    );
  }
  const person = bench.keys.find((k) => k.kind === "person");
  if (!benchmarked || !bench.publicWording) {
    return (
      <>
        <p className="mt-3 max-w-[62ch]">
          {t("method.testBodyPending", {
            frozen: n(bench.split.frozen),
            practice: n(person?.labeled ?? bench.split.dev),
          })}
        </p>
        <p className="mt-4 btn-quiet">
          {t("method.testPending")}
        </p>
      </>
    );
  }
  const rows = labelledBenchRows(bench);
  return (
    <>
      {/* The bench report's own sentence, written in English by the engine (data, not site text). */}
      <p className="mt-3 max-w-[62ch] font-semibold" lang={dataText(bench.publicWording).lang}>
        {dataText(bench.publicWording).text}
      </p>
      <div className="paper mt-5 overflow-x-auto" tabIndex={0} aria-label={t("method.testTableCaption")}>
        <table className="tnum w-full min-w-[30rem] text-left text-[0.98rem]">
          <caption className="sr-only">{t("method.testTableCaption")}</caption>
          <thead className="bg-chalk-deep">
            <tr>
              <th scope="col" className="px-4 py-2.5">
                {t("method.testColKey")}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                {t("method.testColPassages")}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                {t("method.testColPrecision")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.keyId} className="odd:bg-paper even:bg-chalk">
                <th scope="row" className="px-4 py-2.5 font-semibold">
                  {row.label}
                  <span className="block text-[0.9rem] font-normal text-ink-soft">
                    {t(row.group === "frozen" ? "method.testGroupFrozen" : "method.testGroupDev")}
                  </span>
                  <KeyMakers bench={bench} keyId={row.keyId} kind={row.kind} />
                </th>
                <td className="px-4 py-2.5 text-right">{n(row.decided)}</td>
                <td className="px-4 py-2.5 text-right">
                  {row.precision === null
                    ? "—"
                    : t("method.testPrecision", {
                        pct: formatPercent(row.precision),
                        right: n(row.clearRight),
                        of: n(row.clearPredicted),
                      })}
                  <SmallTestRange right={row.clearRight} of={row.clearPredicted} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 btn-quiet">{t("method.testDone")}</p>
    </>
  );
}
