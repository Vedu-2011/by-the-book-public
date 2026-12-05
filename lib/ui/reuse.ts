// The same words in other handbooks (public-data/live/reuse.json, docs/REUSE.md). Pure helpers: which sentence family a
// finding belongs to, which families get a page, the word differences, and contact details masked. A text match is a
// search lead: never "origin", "source" or "copied".
import type { ReuseData } from "@/lib/schema/reuse";
import { consensusIsCurrent } from "@/lib/ui/logic";

export type SentenceFamily = ReuseData["sentenceFamilies"][number];
export type FamilyMember = SentenceFamily["members"][number];

/** "finding:<id>" or "finding:<id>:also:<n>" → the finding id. */
function sourceFindingId(sourceId: string): string | null {
  if (!sourceId.startsWith("finding:")) return null;
  return sourceId.slice("finding:".length).replace(/:also:\d+$/, "");
}

/** The finding ids a family's members came from. */
export function familyFindingIds(family: SentenceFamily): Set<string> {
  return new Set(
    family.members.flatMap((m) => m.sourceIds.map(sourceFindingId).filter((id): id is string => id !== null)),
  );
}

/**
 * The sentence family of one finding (by its id or a former id), or null. A finding's quote can hold several
 * sentences; the longest matched sentence wins, so a short list opener ("These include …") never stands for the rule.
 * Only families in two or more handbooks count: one handbook is not "elsewhere".
 */
export function familyForFinding(
  data: ReuseData | null,
  finding: { id: string; formerIds?: readonly string[] },
): { family: SentenceFamily; member: FamilyMember } | null {
  if (!data) return null;
  const ids = new Set([finding.id, ...(finding.formerIds ?? [])]);
  let best: { family: SentenceFamily; member: FamilyMember } | null = null;
  for (const family of data.sentenceFamilies) {
    if (family.handbookCount < 2) continue;
    for (const member of family.members) {
      const mine = member.sourceIds.some((s) => {
        const id = sourceFindingId(s);
        return id !== null && ids.has(id);
      });
      if (mine && (!best || member.words > best.member.words)) best = { family, member };
    }
  }
  return best;
}

/** Families that get a /family page: two or more handbooks, and at least one published finding among the members. */
export function familiesWithPages(data: ReuseData | null, publishedIds: ReadonlySet<string>): SentenceFamily[] {
  if (!data) return [];
  return data.sentenceFamilies.filter(
    (f) => f.handbookCount >= 2 && [...familyFindingIds(f)].some((id) => publishedIds.has(id)),
  );
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g;

/** E-mail addresses and phone numbers are never shown, even when the data already masked them. */
export function maskContacts(text: string): string {
  return text.replace(EMAIL, "[e-mail]").replace(PHONE, "[phone]");
}

export interface Segment {
  text: string;
  /** Words this handbook has where the most common wording has other words (or none). */
  changed: boolean;
}

/** The member's own words, with the words that differ from the most common wording marked. */
export function markedWords(member: Pick<FamilyMember, "text" | "differencesFromWording">): Segment[] {
  const text = maskContacts(member.text);
  const changes = member.differencesFromWording.map((d) => d.memberWords.trim()).filter((w) => w.length > 0);
  if (changes.length === 0) return [{ text, changed: false }];
  const lower = text.toLowerCase();
  const spans: [number, number][] = [];
  let from = 0;
  for (const words of changes) {
    const at = lower.indexOf(words.toLowerCase(), from);
    if (at < 0) continue;
    spans.push([at, at + words.length]);
    from = at + words.length;
  }
  const segments: Segment[] = [];
  let cursor = 0;
  for (const [start, end] of spans) {
    if (start > cursor) segments.push({ text: text.slice(cursor, start), changed: false });
    segments.push({ text: text.slice(start, end), changed: true });
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), changed: false });
  return segments;
}

/** "About 1 in 4": the share of clear findings whose sentence is in two or more districts, as a plain ratio. */
export function shareInWords(totals: Pick<ReuseData["totals"], "clearFindings" | "clearFindingsInMultiDistrictFamilies">):
  | { n: number; of: number; oneIn: number }
  | null {
  const { clearFindings: of, clearFindingsInMultiDistrictFamilies: n } = totals;
  if (of <= 0 || n <= 0) return null;
  return { n, of, oneIn: Math.max(1, Math.round(of / n)) };
}

/** The card's one line: which family page, and its handbook and district counts. */
export function sameWordsFor(
  data: ReuseData | null,
  finding: { id: string; formerIds?: readonly string[] },
): { id: string; handbooks: number; districts: number } | null {
  const hit = familyForFinding(data, finding);
  if (!hit) return null;
  return { id: hit.family.id, handbooks: hit.family.handbookCount, districts: hit.family.districtCount };
}

/**
 * The home share line only when reuse.json was built on today's findings: at least as new as every findings index, and
 * counting the same clear findings the site publishes (a file built from an older snapshot can still carry a new date).
 */
export function reuseIsCurrent(
  data: Pick<ReuseData, "generatedAt"> & { totals: Pick<ReuseData["totals"], "clearFindings"> },
  indexGeneratedAt: readonly (string | undefined)[],
  siteClearFindings: number,
): boolean {
  return consensusIsCurrent(data.generatedAt, indexGeneratedAt) && data.totals.clearFindings === siteClearFindings;
}
