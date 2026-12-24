import { PageHead } from "@/components/page-head";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lawExcerptFor, lawParts } from "@/app/_lib/law";
import { loadAllResults, loadRule, loadRuleIds } from "@/lib/ui/data";
import { loadStateLawText, loadStateResults } from "@/lib/ui/state-data";
import { cardState } from "@/lib/ui/states";
import { isOfficialLawUrl } from "@/lib/ui/law-text";
import { cardText, formatDate, getLang, t, tCount } from "@/lib/ui/i18n";
import { lawTitle } from "@/components/laws";

// Allowed to block (Next 16 "instant" config): a page not built ahead of time waits for its params and data, then
// sends the whole page or a 404, as before. Without this, hosts that prerender it on first visit (Netlify) gave 500 (job 101).
export const instant = false;

export function generateStaticParams() {
  return loadRuleIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/rule/[id]">): Promise<Metadata> {
  const { id } = await params;
  const rule = loadRule(id);
  if (!rule) return { title: t("notFound.title") };
  return { title: lawTitle(rule).text, description: cardText(rule.plain, getLang()).text };
}

// params are awaited outside Suspense, like the school page: one finished HTML page per prerendered id (audit P2).
export default function RulePage({ params }: PageProps<"/rule/[id]">) {
  return <RuleContent params={params} />;
}

async function RuleContent({ params }: { params: PageProps<"/rule/[id]">["params"] }) {
  const { id } = await params;
  const rule = loadRule(id);
  if (!rule) notFound();

  // Another state's card (Illinois, Minnesota, Oklahoma) counts that state's results, and its law text is the part
  // quoted in its state doc.
  const state = cardState(rule);
  const otherState = state && state !== "CA" ? state : null;
  const findings = (otherState ? loadStateResults(otherState) : loadAllResults())
    .flatMap((r) => r.findings)
    .filter((f) => f.ruleId === rule.id && f.status !== "hidden");
  const clear = findings.filter((f) => f.level === "clear" && f.status === "open").length;
  const possible = findings.filter((f) => f.level === "possible" && f.status === "open").length;
  const fixed = findings.filter((f) => f.status === "fixed").length;
  // Counted per handbook (like the home page), not per school: one district file covers many schools.
  const handbooksClear = new Set(findings.filter((f) => f.level === "clear" && f.status === "open").map((f) => f.docId))
    .size;
  const stateText = otherState ? loadStateLawText(rule) : null;
  const parts = stateText
    ? { law: [{ kind: "paragraph" as const, text: stateText }], sourceNote: null }
    : lawParts(rule);
  // The sentences this rule checks (the same excerpt the school pages quote), shown above the full law text.
  const keyPart = otherState ? null : lawExcerptFor(rule);
  const official = isOfficialLawUrl(rule.law.url);
  const plain = cardText(rule.plain, getLang());
  const whatToDo = cardText(rule.whatToDo, getLang());

  return (
    <article className="flex flex-col gap-14">
      <PageHead>
        <div className="max-w-4xl">
        <p className="font-semibold text-ink-soft">{rule.law.cite}</p>
        {/* The same plain name the home page links from ("Recess can't be taken away as punishment"); the card's own
            title (Spanish on /es when it has one) only for a law that has no plain name yet. */}
        <h1 className="display mt-3 text-[1.9rem] leading-[1.05] sm:text-[3.6rem]" lang={lawTitle(rule).lang}>
          {lawTitle(rule).text}
        </h1>
        {rule.status === "draft" && (
          <p className="mt-5 max-w-2xl rounded-xl bg-pen-wash px-4 py-3 font-bold">{t("rule.draft")}</p>
        )}
      </div>
      </PageHead>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-start">
        <div className="flex flex-col gap-10">
          <section aria-labelledby="plain">
            <h2 id="plain" className="display text-[1.75rem] leading-tight">
              {t("rule.plainLabel")}
            </h2>
            <p className="mt-3 text-[1.2rem] leading-relaxed" lang={plain.lang}>
              {plain.text}
            </p>
            <p className="mt-3 text-ink-soft">
              {t("rule.appliesFrom", {
                year: rule.appliesFrom,
                low: rule.scope.gradeLow,
                high: rule.scope.gradeHigh,
              })}
            </p>
          </section>

          {rule.status === "on" && (
            <section aria-labelledby="counts">
              <h2 id="counts" className="display text-[1.75rem] leading-tight">
                {t("rule.countsLabel")}
              </h2>
              <p className="mt-3 text-[1.2rem] font-semibold">{tCount("rule.handbooksClear", handbooksClear)}</p>
              <p className="mt-2 text-ink-soft">{t("rule.perSchoolNote")}</p>
              <ul className="mt-4 flex flex-wrap gap-2.5">
                <li className="tag bg-ink text-pen-tint">
                  {tCount("rule.countClear", clear)}
                </li>
                <li className="tag bg-pen-wash">
                  {tCount("rule.countPossible", possible)}
                </li>
                {fixed > 0 && (
                  <li className="tag bg-fixed-soft text-fixed">
                    {tCount("rule.countFixed", fixed)}
                  </li>
                )}
              </ul>
            </section>
          )}

          <section aria-labelledby="todo" className="rule-top">
            <h2 id="todo" className="display text-[1.75rem] leading-tight">
              {t("rule.whatToDoLabel")}
            </h2>
            <p className="mt-2" lang={whatToDo.lang}>
              {whatToDo.text}
            </p>
            <p className="mt-3 font-bold">{t("school.notAdvice")}</p>
          </section>
        </div>

        <section aria-labelledby="law" className="slip p-6 sm:p-8">
          <h2 id="law" className="display text-[1.75rem] leading-tight">
            {t("rule.lawTextLabel")}
          </h2>
          {parts ? (
            <>
              {rule.law.fetchedAt && (
                <p className="mt-1 text-[0.95rem] text-ink-soft">
                  {t("rule.lawFetched", { date: formatDate(rule.law.fetchedAt) })}
                </p>
              )}
              {keyPart && (
                <figure className="mt-5">
                  <figcaption className="text-[0.95rem] font-semibold text-ink-soft">{t("rule.keyPart")}</figcaption>
                  <blockquote
                    lang="en"
                    className="mt-2 rounded-xl bg-pen-wash px-5 py-4 font-law text-[1.05rem] leading-[1.75] whitespace-pre-line text-ink"
                  >
                    {keyPart}
                  </blockquote>
                </figure>
              )}
              <div
                className="mt-5 flex max-h-[36rem] flex-col gap-3 overflow-y-auto rounded-md bg-paper/70 p-5 font-law text-[1.02rem] leading-[1.75]"
                tabIndex={0}
                aria-label={t("rule.lawTextLabel")}
                lang="en"
              >
                {parts.law.map((block, i) =>
                  block.kind === "heading" ? (
                    <h3 key={i} className="font-sans font-bold">
                      {block.text}
                    </h3>
                  ) : (
                    <p key={i}>{block.text}</p>
                  ),
                )}
              </div>
              {parts.sourceNote && (
                <details className="mt-4 text-[0.95rem] text-ink-soft">
                  <summary className="cursor-pointer font-semibold text-ink">{t("rule.sourceNoteLabel")}</summary>
                  <p className="mt-2 break-words" lang="en">
                    {parts.sourceNote}
                  </p>
                </details>
              )}
            </>
          ) : (
            <p className="mt-2">{t("rule.lawTextComing")}</p>
          )}
          <p className="mt-5">
            <a href={rule.law.url} className="font-semibold text-ink underline" rel="noopener noreferrer">
              {official ? t("rule.official", { cite: rule.law.cite }) : t("rule.unofficial", { cite: rule.law.cite })}
            </a>
          </p>
        </section>
      </div>
    </article>
  );
}
