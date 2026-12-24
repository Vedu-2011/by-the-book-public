// /family/<id>: one sentence family from reuse.json: the shared wording, every handbook that prints it (school or
// district, page, school year, link), the words that differ, and the earliest school year in our data. A text match is
// a search lead: never "origin", "source" or "copied". Contact details are masked.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadAllResults, loadReuse } from "@/lib/ui/data";
import { inBuild, loadOtherStateResults } from "@/lib/ui/state-data";
import { formatNumber, href, t } from "@/lib/ui/i18n";
import { familiesWithPages, maskContacts, markedWords, type FamilyMember, type SentenceFamily } from "@/lib/ui/reuse";

// Allowed to block (Next 16 "instant" config): a page not built ahead of time waits for its params and data, then
// sends the whole page or a 404, as before. Without this, hosts that prerender it on first visit (Netlify) gave 500 (job 101).
export const instant = false;

/** Families with a page. Read once during `next build` (~1,000 family pages, one data snapshot); a server reads fresh. */
let familiesMemo: Map<string, SentenceFamily> | null = null;

function families(): Map<string, SentenceFamily> {
  if (inBuild() && familiesMemo) return familiesMemo;
  const published = new Set([...loadAllResults(), ...loadOtherStateResults()].flatMap((r) => r.findings.map((f) => f.id)));
  const map = new Map(familiesWithPages(loadReuse(), published).map((f) => [f.id, f]));
  if (inBuild()) familiesMemo = map;
  return map;
}

function familyById(id: string): SentenceFamily | null {
  return families().get(id) ?? null;
}

export function generateStaticParams() {
  return [...families().keys()].map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/family/[id]">): Promise<Metadata> {
  const { id } = await params;
  const family = familyById(id);
  if (!family) return { title: t("notFound.title") };
  return {
    title: t("family.title", { n: formatNumber(family.handbookCount) }),
    description: t("family.lead"),
  };
}

/** Illinois school ids are 15 digits; California's are 14. */
function schoolHref(cds: string): string {
  return cds.length === 15 ? `/il/school/${cds}` : `/school/${cds}`;
}

function Member({ member }: { member: FamilyMember }) {
  const first = member.schools[0];
  const more = member.schools.length - 1;
  return (
    <li className="rule-top">
      <p className="font-semibold text-ink">
        {first ? (
          <Link href={href(schoolHref(first.cds))} className="underline">
            {first.name}
          </Link>
        ) : (
          (member.district ?? member.title)
        )}
        {more > 0 && <span className="font-normal text-ink-soft"> {t("family.andMore", { n: formatNumber(more) })}</span>}
      </p>
      <p className="mt-1 text-[0.95rem] text-ink-soft">
        {[member.district, t("school.page", { page: member.page }), member.schoolYear ?? t("family.noYear")]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <p className="mt-3 font-law text-[1.05rem] leading-[1.6]">
        {markedWords(member).map((seg, i) =>
          seg.changed ? (
            <mark key={i} className="rounded bg-pen-tint/50 px-0.5 text-ink underline decoration-dotted underline-offset-4">
              {seg.text}
              <span className="sr-only"> {t("family.differs")}</span>
            </mark>
          ) : (
            <span key={i}>{seg.text}</span>
          ),
        )}
      </p>
    </li>
  );
}

export default function FamilyPage({ params }: PageProps<"/family/[id]">) {
  return <FamilyContent params={params} />;
}

async function FamilyContent({ params }: { params: PageProps<"/family/[id]">["params"] }) {
  const { id } = await params;
  const family = familyById(id);
  if (!family) notFound();
  const members = [...family.members].sort(
    (a, b) => (a.schoolYear ?? "9999").localeCompare(b.schoolYear ?? "9999") || (a.district ?? "").localeCompare(b.district ?? ""),
  );
  return (
    <article className="flex flex-col gap-10">
      <header className="max-w-4xl">
        <h1 className="display text-[2.2rem] leading-[1.05] sm:text-[3.2rem]">
          {t(family.districtCount === 1 ? "family.headingOneDistrict" : "family.heading", {
            n: formatNumber(family.handbookCount),
            m: formatNumber(family.districtCount),
          })}
        </h1>
        <p className="mt-4 max-w-[62ch] text-[1.15rem]">{t("family.lead")}</p>
      </header>

      <section aria-labelledby="family-wording" className="max-w-4xl rule-top">
        <h2 id="family-wording" className="font-semibold text-ink-soft">
          {t("family.wordingTitle")}
        </h2>
        <blockquote className="mt-3 font-law text-[1.35rem] leading-[1.55] sm:text-[1.6rem]" lang="en">
          {maskContacts(family.wording)}
        </blockquote>
        {family.earliestInOurData && (
          <p className="mt-4">{t("family.earliest", { year: family.earliestInOurData })}</p>
        )}
        <p className="mt-4 font-semibold" data-testid="family-lead-line">
          {t("family.searchLead")}
        </p>
      </section>

      <section aria-labelledby="family-members">
        <h2 id="family-members" className="text-[1.4rem] font-bold">
          {t("family.membersTitle")}
        </h2>
        <p className="mt-2 max-w-[62ch] text-ink-soft">{t("family.membersBody")}</p>
        <ul className="mt-5 grid gap-4 lg:grid-cols-2" lang="en">
          {members.map((m, i) => (
            <Member key={`${m.docId}-${m.page}-${i}`} member={m} />
          ))}
        </ul>
      </section>
    </article>
  );
}
