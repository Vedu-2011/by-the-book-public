// Many laws on one site: the heading over each law's results on a school page, the "Laws we check" list, and the
// per-law handbook counts on home, /data and /map. Server components; the numbers come from lib/ui/laws.ts.
import Link from "next/link";
import type { RuleCard } from "@/lib/schema";
import type { DocumentClaim } from "@/lib/ui/document-kind";
import type { Voice } from "@/lib/ui/document-words";
import { cardText, getLang, hasMessage, href, type Lang, t, tCount } from "@/lib/ui/i18n";
import { firstSentence, partialGrades, type LawCount, type LawState, type SchoolLaw, type UpcomingLaw } from "@/lib/ui/laws";

/**
 * Law name, its plain one-line summary, how many sentences this school has for it, and a link to the law's page.
 * `elsewhere`: open sentences under the school's OTHER laws, so "1 sentence to look at" never seems to contradict the
 * "2 sentences" total at the top of the page (site QA row 8).
 */
export function LawHeading({
  rule,
  count,
  id,
  elsewhere = 0,
  grades = null,
}: {
  rule: RuleCard;
  count: number;
  id: string;
  elsewhere?: number;
  /** The school's grades, when the law covers only some of them (partialGrades). */
  grades?: ReturnType<typeof partialGrades>;
}) {
  const line = lawLine(rule);
  const title = lawTitle(rule);
  return (
    <header className="rule-top flex flex-col gap-2">
      <p className="font-semibold text-ink-soft">{rule.law.cite}</p>
      <h2 id={id} className="text-[1.3rem] leading-snug font-bold sm:text-[1.45rem]" lang={title.lang}>
        {title.text}
      </h2>
      <p className="max-w-[60ch] text-[1.1rem]" lang={line.lang}>
        {line.text}
      </p>
      {grades && (
        <p className="max-w-[60ch] font-semibold" data-testid="grade-note">
          {t(gradeNoteKey(rule, grades), {
            lawFrom: grades.lawFrom,
            lawTo: grades.lawTo,
            from: grades.from,
            to: grades.to,
            schoolTo: grades.schoolTo,
          })}
        </p>
      )}
      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="tag bg-pen-wash text-ink">{tCount("laws.groupCount", count)}</span>
        {elsewhere > 0 && <span className="text-ink-soft">{tCount("laws.groupElsewhere", elsewhere)}</span>}
        <Link href={href(`/rule/${rule.id}`)} className="font-semibold text-ink underline">
          {t("laws.aboutLink")}
        </Link>
      </p>
    </header>
  );
}

const STATE_STYLE: Record<LawState, string> = {
  found: "bg-pen-wash text-ink",
  nothing: "bg-fixed-soft text-fixed",
  notForSchool: "bg-desk text-ink-soft",
  soon: "bg-paper text-ink-soft",
};

function stateText(law: SchoolLaw): string {
  return law.state === "found" ? tCount("laws.groupCount", law.count) : t(`laws.state.${law.state}`);
}

interface LawsWeCheckProps {
  laws: readonly SchoolLaw[];
  /** What was read: the school's handbook, or another document. */
  claim?: DocumentClaim;
  voice?: Voice;
}

/** Every law: what we found at this school, nothing, not this school's grades, or coming soon (never any quotes). */
export function LawsWeCheck({ laws, claim = "handbook", voice = "we" }: LawsWeCheckProps) {
  if (laws.length === 0) return null;
  return (
    <section aria-labelledby="laws-checked" className="rule-top">
      <h2 id="laws-checked" className="display text-[1.75rem] leading-tight">
        {t("laws.checkTitle")}
      </h2>
      <p className="mt-2 max-w-[60ch] text-ink-soft">{t(claim === "handbook" ? "laws.checkIntro" : `docKind.lawsIntro.${voice}`)}</p>
      <ul className="mt-5 flex flex-col">
        {laws.map((law) => (
          <li
            key={law.id}
            className="flex flex-col gap-2 px-3 py-3 even:bg-desk sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex flex-col">
              {law.state === "soon" ? (
                <span className="font-semibold" lang={lawName(law).lang}>
                  {lawName(law).text}
                </span>
              ) : (
                <Link
                  href={href(`/rule/${law.id}`)}
                  className="font-semibold text-ink underline"
                  lang={lawName(law).lang}
                >
                  {lawName(law).text}
                </Link>
              )}
              {law.cite && <span className="text-[0.95rem] text-ink-soft">{law.cite}</span>}
            </span>
            <span
              className={`shrink-0 self-start tag sm:self-center ${STATE_STYLE[law.state]}`}
            >
              {stateText(law)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A law's short plain name ("Recess can't be taken away as punishment") when there is one, else the card's title. */
export function lawName(rule: { id: string; title: string }): { text: string; lang: "en" | undefined } {
  const key = `laws.short.${rule.id}`;
  return hasMessage(key) ? { text: t(key), lang: undefined } : { text: rule.title, lang: "en" };
}

/**
 * A law's heading on its own page and on a school page: the same plain name as home's "By law" list, or the card's own
 * title (Spanish on /es when the card has one) for a law with no plain name yet.
 */
/**
 * One plain line of what the law says. Checked against the official text (docs/LAW-AUDIT.md step 4) for the laws that
 * have a "laws.line" message; any other law uses the first sentence of its card's plain summary.
 */
export function lawLine(rule: RuleCard): { text: string; lang: Lang | undefined } {
  const key = `laws.line.${rule.id}`;
  if (hasMessage(key)) return { text: t(key), lang: undefined };
  const plain = cardText(rule.plain, getLang());
  return { text: firstSentence(plain.text), lang: plain.lang };
}

/**
 * Which grade note: California's recess law does not cover grade 6 at a middle school whose grade 6 takes PE under
 * § 51222 ((c)(2)(C)), so a school whose only covered grade is 6 gets that caveat instead of "this school has grade 6".
 */
const gradeRankOf = (g: string) => (/^\d+$/.test(g) ? Number(g) : -1);

export function gradeNoteKey(rule: Pick<RuleCard, "id">, grades: { from: string; to: string; schoolTo?: string }): string {
  if (rule.id === "recess-punishment" && grades.from === "6" && grades.to === "6") return "laws.gradeNoteSix";
  // § 49056(c)(2)(B): at a school that also has grades above 6, the law covers only its kindergarten to grade 6 recess.
  if (rule.id === "recess-punishment" && grades.schoolTo !== undefined && gradeRankOf(grades.schoolTo) > 6) return "laws.gradeNoteRecessAbove";
  return grades.from === grades.to ? "laws.gradeNoteOne" : "laws.gradeNoteMany";
}

export function lawTitle(rule: RuleCard): { text: string; lang: Lang | undefined } {
  const short = lawName(rule);
  return short.lang ? cardText({ en: rule.title, es: rule.titleEs }, getLang()) : short;
}

/** The state a card belongs to, by name ("California"), or null when the site has no name for it. */
export function lawStateName(rule: { jurisdiction?: string }): string | null {
  const key = `states.${rule.jurisdiction ?? "CA"}`;
  return hasMessage(key) ? t(key) : null;
}

/** "Handbooks with a clear match, by law": one row per law that is on, with a link to the law's page. */
export function LawCountList({
  counts,
  className = "",
  headingLevel = 2,
  showState = true,
}: {
  counts: readonly LawCount[];
  className?: string;
  headingLevel?: 2 | 3;
  /** Off on a one-state page (/il), where "— Illinois" on every row says nothing new. */
  showState?: boolean;
}) {
  if (counts.length === 0) return null;
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className={className}>
      <Heading className="font-semibold text-ink-soft">{t("laws.byLawTitle")}</Heading>
      <ul className="mt-2 flex flex-col gap-1.5">
        {counts.map(({ rule, handbooks }) => (
          <li key={rule.id} className="flex flex-col">
            <Link href={href(`/rule/${rule.id}`)} className="font-semibold text-ink underline">
              <span lang={lawName(rule).lang}>{lawName(rule).text}</span>
              {showState && lawStateName(rule) && (
                <span className="whitespace-nowrap text-ink-soft">
                  {"\u00a0"}— {lawStateName(rule)}
                </span>
              )}
            </Link>
            <span className="text-ink-soft">{tCount("laws.byLawCount", handbooks)}</span>
          </li>
        ))}
      </ul>
      {counts.length > 1 && <p className="mt-2 text-[0.95rem] text-ink-soft">{t("laws.byLawNote")}</p>}
    </div>
  );
}

/** "What I check next": laws written up but not on yet (upcomingLaws), by plain name and state. No quotes, no counts. */
export function CheckNext({
  laws,
  headingId,
  className = "",
  size = "page",
}: {
  laws: readonly UpcomingLaw[];
  headingId: string;
  className?: string;
  /** "story" = projector-sized type for /story. */
  size?: "page" | "story";
}) {
  if (laws.length === 0) return null;
  const big = size === "story";
  return (
    <section aria-labelledby={headingId} className={`${big ? "rounded-md bg-desk px-8 py-5" : "rule-top"} ${className}`.trim()}>
      <h2
        id={headingId}
        className={big ? "text-[clamp(1.2rem,1.6vw,1.8rem)] font-semibold" : "display text-[1.5rem] leading-tight"}
      >
        {t("laws.nextTitle")}
      </h2>
      <p className={`mt-1 text-ink-soft ${big ? "text-[clamp(1rem,1.2vw,1.3rem)]" : "max-w-[60ch]"}`}>
        {t("laws.nextIntro")}
      </p>
      <ul
        className={`grid gap-x-8 sm:grid-cols-2 ${big ? "mt-3 gap-y-1.5 text-[clamp(0.98rem,1.1vw,1.25rem)] leading-snug lg:grid-cols-3" : "mt-4 gap-y-2"}`}
      >
        {laws.map((law) => {
          const name = lawName(law);
          const state = lawStateName(law);
          return (
            <li key={law.id}>
              <span lang={name.lang} className="font-semibold">
                {name.text}
              </span>
              {state && (
                <span className="whitespace-nowrap text-ink-soft">
                  {"\u00a0"}— {state}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
