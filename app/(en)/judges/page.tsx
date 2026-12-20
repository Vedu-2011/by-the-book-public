// /judges: the 60-second path for a judge who skims. Linked from the footer only.
// The headline numbers, each linking to the published file it comes from (/data/*.json), then three one-click demos
// that need no typing. No new claims: every number is read from the same files the rest of the site uses.
import Link from "next/link";
import { noteAnchorId } from "@/lib/ui/note-mailto";
import type { Metadata } from "next";
import { ThreeCounts } from "@/components/three-counts";
import { loadThreeCounts } from "@/lib/ui/three-counts";
import { dataDateLine } from "@/lib/ui/data-dates";
import type { ReactNode } from "react";
import { DEFIANCE_LAW, FEATURED_DEFIANCE_CDS, pickLawProof, pickProof } from "@/app/_lib/proof";
import { labelledBenchRows } from "@/components/accuracy-test";
import type { BenchFile } from "@/lib/ui/bench";
import { caRepealTotal } from "@/lib/ui/deadlaw";
import { pickExamples } from "@/lib/ui/check-view";
import { loadAllResults, loadBench, loadDeadlaw, loadIndex, loadSavedTimeline, loadSchool, loadSourcesDoc } from "@/lib/ui/data";
import { personEntry } from "@/lib/ui/source-refs";
import { formatDate, formatNumber as n, href, t, tCount } from "@/lib/ui/i18n";
import { isIlLive, loadIlBench, loadIlIndex, stateSummaries, totalHeadline } from "@/lib/ui/state-data";

export function generateMetadata(): Metadata {
  return { title: t("judges.title"), description: t("judges.metaDescription") };
}

interface FileLink {
  label: string;
  href: string;
}

interface NumberCardProps {
  figure: string;
  label: string;
  sub?: ReactNode;
  files: FileLink[];
}

function NumberCard({ figure, label, sub, files }: NumberCardProps) {
  return (
    <li className="flex flex-col rule-top">
      <p className="display text-[2.8rem] leading-none tnum sm:text-[3.4rem]">{figure}</p>
      <p className="mt-2 text-[1.05rem] leading-snug font-semibold">{label}</p>
      {sub && <div className="mt-2 text-[0.95rem] text-ink-soft tnum">{sub}</div>}
      <p className="mt-auto pt-4 text-[0.92rem] text-ink-soft">
        {t("judges.fromFile")}{" "}
        {files.map((f, i) => (
          <span key={f.href}>
            {i > 0 && " · "}
            <a href={f.href} className="font-semibold text-ink underline">
              {f.label}
            </a>
          </span>
        ))}
      </p>
    </li>
  );
}

interface DemoCardProps {
  step: number;
  title: string;
  body: string;
  to: string;
}

function DemoCard({ step, title, body, to }: DemoCardProps) {
  return (
    <li>
      <Link
        href={to}
        className="group rule-top flex h-full flex-col gap-3 no-underline"
      >
        <span
          aria-hidden
          className="display text-[2.25rem] leading-none tnum text-ink-soft"
        >
          {step}
        </span>
        <span className="display text-[1.6rem] leading-tight sm:text-[1.8rem]">{title}</span>
        <span className="text-ink-soft">{body}</span>
        <span className="mt-auto pt-2 font-bold text-ink underline-offset-4 group-hover:underline">
          {t("judges.open")} <span aria-hidden>→</span>
        </span>
      </Link>
    </li>
  );
}

/** The advocate whose words /judges quotes; her entry in docs/SOURCES.md, under the section that records written
 * permission, must hold the exact quote. */
const ADVOCATE = "Cassie Creswell";
const PERMISSION_SECTION = "People quoted (permission given by email)";

/** Hidden-set rows only (the practice-set row is a different, smaller test). */
function hiddenRows(bench: BenchFile | null, benchmarked: boolean | undefined) {
  if (!bench || !benchmarked) return [];
  return labelledBenchRows(bench).filter((r) => r.group === "frozen" && r.precision !== null);
}

export default function JudgesPage() {
  const results = loadAllResults();
  const index = loadIndex();
  const dataDates = dataDateLine();
  // The advocate's words show only once docs/SOURCES.md lists them in her own entry under the permission section (the project's rule for anything
  // the site shows). Compared with line breaks and runs of spaces flattened (the source list wraps long quotes), and
  // only in prose readers can see (not inside an HTML comment or a code example).
  const flat = (text: string) => text.replace(/\s+/g, " ");
  const advocateEntry = personEntry(loadSourcesDoc() ?? "", ADVOCATE, PERMISSION_SECTION);
  const advocateListed = advocateEntry !== null && flat(advocateEntry).includes(flat(t("judges.advocateQuote")));
  const summaries = stateSummaries();
  const total = totalHeadline(summaries);
  // Each live state's own counts, for the "California 1,294 · Illinois 388 · …" line under each total.
  const live = summaries.filter((s) => s.live && s.counts);
  const byState = (pick: (c: NonNullable<(typeof live)[number]["counts"]>) => number) =>
    live.length > 1
      ? live.map((s) => t("judges.byStateItem", { state: t(`states.${s.code}`), n: n(pick(s.counts!)) })).join(" · ")
      : null;

  const proof = pickProof(results);
  const proofSchool = proof ? loadSchool(proof.finding.cds) : null;
  const saved = proof ? loadSavedTimeline([proof.finding]) : null;
  // Demo 3 names the same handbook that /check?example=clear submits (the home page's example).
  const checkClear = pickExamples(results, loadSchool).find((e) => e.kind === "clear") ?? null;
  const second = pickLawProof(results, DEFIANCE_LAW, FEATURED_DEFIANCE_CDS);
  const secondSchool = second ? loadSchool(second.finding.cds) : null;
  const repealed = caRepealTotal(loadDeadlaw());

  const benchRows = [
    ...hiddenRows(loadBench(), index?.benchmarked).map((r) => ({ ...r, state: t("states.CA") })),
    ...(isIlLive() ? hiddenRows(loadIlBench(), loadIlIndex()?.benchmarked) : []).map((r) => ({
      ...r,
      state: t("states.IL"),
    })),
  ];
  // The headline is the lowest of the checks (never a sum: two keys score the same calls); every check is listed under it.
  const lowest = [...benchRows].sort((a, b) => (a.precision ?? 0) - (b.precision ?? 0))[0];

  const countFiles: FileLink[] = [
    { label: "index.json", href: "/data/index.json" },
    ...live
      .filter((s) => s.code !== "CA")
      .map((s) => ({ label: `${s.code.toLowerCase()}-index.json`, href: `/data/${s.code.toLowerCase()}-index.json` })),
  ];

  return (
    <article className="flex flex-col gap-14">
      <header className="flex flex-col gap-3">
        <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("judges.title")}</h1>
        <p className="max-w-[48ch] text-[1.35rem] leading-snug font-semibold">{t("judges.intro")}</p>
      </header>

      <section aria-labelledby="numbers">
        <h2 id="numbers" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
          {t("judges.numbersTitle")}
        </h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <NumberCard
            figure={n(total.handbooksRead)}
            label={tCount("judges.read", total.handbooksRead)}
            sub={byState((c) => c.handbooksRead)}
            files={countFiles}
          />
          <NumberCard
            figure={n(total.handbooksWithConflict)}
            label={tCount("judges.conflict", total.handbooksWithConflict)}
            sub={byState((c) => c.handbooksWithConflict)}
            files={countFiles}
          />
          {lowest && (
            <NumberCard
              figure={t("judges.rightFigure", { right: n(lowest.clearRight), of: n(lowest.clearPredicted) })}
              label={tCount("judges.rightLabel", benchRows.length)}
              sub={
                <ul>
                  {benchRows.map((r) => (
                    <li key={`${r.state}-${r.keyId}`}>
                      {t("judges.rightRow", { state: r.state, key: r.label })}{" "}
                      <span className="whitespace-nowrap font-semibold text-ink">
                        {t("judges.rightFigure", { right: n(r.clearRight), of: n(r.clearPredicted) })}
                      </span>
                    </li>
                  ))}
                </ul>
              }
              files={[{ label: "bench.json", href: "/data/bench.json" }]}
            />
          )}
          {saved && (
            <NumberCard
              figure={n(saved.history.copies)}
              label={tCount("judges.copies", saved.history.copies)}
              sub={saved.history.years[0] && t("judges.copiesSince", { year: saved.history.years[0].year })}
              files={[{ label: "saved-copies.json", href: "/data/saved-copies.json" }]}
            />
          )}
        </ul>
        {dataDates && <p className="mt-4 text-[0.95rem] text-ink-soft">{dataDates}</p>}
        <ThreeCounts counts={loadThreeCounts()} className="mt-3" />
      </section>

      {advocateListed && (
        <section aria-labelledby="advocate" data-testid="advocate">
          <h2 id="advocate" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
            {t("judges.advocateTitle")}
          </h2>
          <p className="mt-3 max-w-[70ch]">{t("judges.advocateIntro")}</p>
          <figure className="mt-4 max-w-[70ch] rule-top">
            {/* Her exact words (docs/DEVPOST-arbiter.md), in English on both languages. */}
            <blockquote lang="en" className="text-[1.1rem] leading-relaxed">
              “{t("judges.advocateQuote")}”
            </blockquote>
            <figcaption className="mt-4 font-semibold text-ink">{t("judges.advocateCredit")}</figcaption>
          </figure>
        </section>
      )}

      <section aria-labelledby="demos">
        <h2 id="demos" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
          {t("judges.demosTitle")}
        </h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {proofSchool && saved && (
            <DemoCard
              step={1}
              title={t("judges.demo1Title", { n: n(saved.history.copies) })}
              body={t("judges.demo1Body", { school: proofSchool.name, district: proofSchool.district })}
              to={href(`/school/${proofSchool.cds}#saved-copies`)}
            />
          )}
          {second && secondSchool && (
            <DemoCard
              step={2}
              title={t("judges.demo2Title")}
              body={t("judges.demo2Body", { school: secondSchool.name, page: second.finding.page })}
              to={href(`/school/${secondSchool.cds}`)}
            />
          )}
          {checkClear && (
            <DemoCard
              step={3}
              title={t("judges.demo3Title")}
              body={t("judges.demo3Body", { school: checkClear.schoolName })}
              to={href("/check?example=clear")}
            />
          )}
          {repealed && (
            <DemoCard
              step={4}
              title={t("repealed.judgesTitle")}
              body={tCount("repealed.judgesBody", repealed.handbooks, {
                schools: tCount("repealed.schools", repealed.schools),
                date: formatDate(repealed.effectiveDate),
              })}
              to={href("/repealed")}
            />
          )}
        </ol>
        {second && secondSchool && (
          <p className="mt-4 max-w-[70ch]" data-testid="judges-note-link">
            {t("note.judgesLine")}{" "}
            <Link
              href={`${href(`/school/${secondSchool.cds}`)}#${noteAnchorId(second.finding.id)}`}
              className="font-semibold text-ink underline"
            >
              {t("note.seeIt")}
            </Link>
          </p>
        )}
      </section>

      <nav aria-labelledby="more">
        <h2 id="more" className="text-[1.2rem] font-bold">
          {t("judges.moreTitle")}
        </h2>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <Link href={href("/story")} className="font-semibold text-ink underline">
              {t("judges.moreStory")}
            </Link>
          </li>
          <li>
            <Link href={href("/method#test")} className="font-semibold text-ink underline">
              {t("judges.moreTest")}
            </Link>
          </li>
          <li>
            <Link href={href("/data")} className="font-semibold text-ink underline">
              {t("judges.moreData")}
            </Link>
          </li>
        </ul>
      </nav>
    </article>
  );
}
