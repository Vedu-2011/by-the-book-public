// (c) The tile row (job ui1 040, MOTION-SYSTEM "reel"): a few more REAL findings, each one the school's own page with
// the sentence marked, the school, the law it appears to conflict with (linked), the page, the date read and a link to
// the school's own file. Server component: the picks come from the published results and evidence files, never typed.
// On wide screens components/home/home-scroll.tsx pins the row and slides it sideways; phones swipe it (scroll snap).
import Image from "next/image";
import Link from "next/link";
import type { RuleCard, School, SchoolResult } from "@/lib/schema";
import { pdfAtPage, type EvidenceIndex, type EvidenceRow, evidenceFor } from "@/lib/ui/evidence";
import { formatDate, href, t } from "@/lib/ui/i18n";

/** How many findings the row shows. */
export const REEL_SIZE = 8;

export interface ReelItem {
  findingId: string;
  cds: string;
  ruleId: string;
  page: number;
  quote: string;
  humanChecked: boolean;
  picture: EvidenceRow;
}

/**
 * Picks up to `size` clear, open findings that have a picture of the page: hand-checked ones first, then one law at a
 * time in turn so the row is not all one rule, never the same school twice, never the home example itself.
 * Pure (data in, list out) and ordered by school code, so the row is the same on every build.
 */
export function pickReel(
  results: readonly SchoolResult[],
  evidence: EvidenceIndex | null,
  skipFindingId: string | undefined,
  size = REEL_SIZE,
): ReelItem[] {
  const pool: ReelItem[] = [];
  for (const r of [...results].sort((a, b) => a.cds.localeCompare(b.cds))) {
    for (const f of r.findings) {
      if (f.level !== "clear" || f.status !== "open" || f.id === skipFindingId) continue;
      if (!/^https?:\/\//.test(f.sourceUrl)) continue;
      const picture = evidenceFor(evidence, f.id)[0];
      // The card links to the picture's handbook file, so that is the link that must be a real web address.
      if (!picture || !/^https?:\/\//.test(picture.handbookUrl)) continue;
      pool.push({ findingId: f.id, cds: r.cds, ruleId: f.ruleId, page: f.page, quote: f.quote, humanChecked: f.humanChecked, picture });
    }
  }
  const handChecked = (i: ReelItem) => (i.humanChecked ? 0 : 1);
  const byRule = new Map<string, ReelItem[]>();
  for (const item of [...pool].sort((a, b) => handChecked(a) - handChecked(b))) {
    byRule.set(item.ruleId, [...(byRule.get(item.ruleId) ?? []), item]);
  }
  const picked: ReelItem[] = [];
  const schools = new Set<string>();
  const queues = [...byRule.values()].map((q) => [...q]);
  while (picked.length < size && queues.some((q) => q.length)) {
    for (const q of queues) {
      if (picked.length >= size) break;
      while (q.length) {
        const next = q.shift()!;
        if (schools.has(next.cds)) continue;
        schools.add(next.cds);
        picked.push(next);
        break;
      }
    }
  }
  return picked;
}

interface ProofReelProps {
  items: readonly ReelItem[];
  school: (cds: string) => School | null;
  rule: (id: string) => RuleCard | null;
}

export function ProofReel({ items, school, rule }: ProofReelProps) {
  if (items.length < 2) return null;
  return (
    <section aria-labelledby="reel-title" className="bh-reel" data-reel data-testid="home-reel">
      <div className="bh-reel-view" data-reel-view>
        <div className="bh-reel-track" data-reel-track>
          <h2 id="reel-title" className="bh-reel-title">
            {t("home.reelTitle")}
          </h2>
          {items.map((item) => {
            const s = school(item.cds);
            const card = rule(item.ruleId);
            const cite = card?.law.cite ?? item.ruleId;
            const [before, after] = t("school.conflictLine", { cite: "\u0000" }).split("\u0000");
            return (
              <article key={item.findingId} className="bh-card" data-testid="reel-card">
                <div className="bh-card-pic">
                  <Image
                    src={item.picture.image}
                    width={item.picture.width}
                    height={item.picture.height}
                    alt={t("home.pictureAlt", { page: item.page, quote: item.quote })}
                    sizes="(min-width: 1024px) 380px, 80vw"
                    className="block h-auto w-full"
                  />
                  {item.picture.boxes.map((b, i) => (
                    <span
                      key={i}
                      aria-hidden
                      className="bh-card-mark"
                      style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}
                    />
                  ))}
                </div>
                <h3 className="bh-card-school">
                  <Link href={href(`/school/${item.cds}`)}>{s?.name ?? item.cds}</Link>
                </h3>
                {s && <p className="bh-card-where">{s.city}</p>}
                <p className="bh-card-law">
                  {before}
                  {card?.law.url ? (
                    <a href={card.law.url} rel="noopener" target="_blank">
                      {cite}
                    </a>
                  ) : (
                    cite
                  )}
                  {after}
                </p>
                <p className="bh-card-meta tnum">
                  {t("school.page", { page: item.page })} · {t("school.readOn", { date: formatDate(item.picture.dateRead.slice(0, 10)) })}
                </p>
                <p className="bh-card-meta">
                  <a href={pdfAtPage(item.picture.handbookUrl, item.page)} rel="noopener" target="_blank">
                    {t("school.openFile")}
                  </a>
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
