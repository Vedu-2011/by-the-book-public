// Saved-copy checks → one timeline per finding, plus the index. Pure functions, no network, no AI.
import { z } from "zod";
import { bandsFor } from "@/engine/validate";

export const QuotePresentSchema = z.union([z.boolean(), z.literal("unreadable")]);
export type QuotePresent = z.infer<typeof QuotePresentSchema>;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const CopyCheckSchema = z.object({
  date: day,
  timestamp: z.string().regex(/^\d{14}$/),
  quotePresent: QuotePresentSchema,
  /** The Wayback page anyone can open to see this copy. */
  archiveUrl: z.string().url(),
  /** Why a copy is "unreadable" (cut off, scanned, not the handbook text); null otherwise. */
  note: z.string().nullable().default(null),
});
export type CopyCheck = z.output<typeof CopyCheckSchema>;

/**
 * still-there  — the sentence is in a copy saved before the law started AND in the newest readable copy.
 * removed      — the sentence was in an earlier copy but is gone from the newest readable copy.
 * after-only   — every copy with the sentence is from after the law started (no "before" copy).
 * never-found  — no readable copy has the sentence (the live file may be a different edition).
 * too-few      — fewer than 2 readable copies: no story.
 */
export const StorySchema = z.enum(["still-there", "removed", "after-only", "never-found", "too-few"]);
export type Story = z.infer<typeof StorySchema>;

export const TimelineSummarySchema = z.object({
  copies: z.number().int(),
  readable: z.number().int(),
  beforeLaw: z.object({ readable: z.number().int(), withQuote: z.number().int() }),
  afterLaw: z.object({ readable: z.number().int(), withQuote: z.number().int() }),
  firstWithQuote: day.nullable(),
  lastWithQuote: day.nullable(),
  /** Whole days from the law's start to the newest saved copy that still has the sentence (null if none after). */
  daysAfterLawStillThere: z.number().int().nullable(),
  story: StorySchema,
});
export type TimelineSummary = z.infer<typeof TimelineSummarySchema>;

export const TimelineSchema = z.object({
  findingId: z.string(),
  cds: z.string(),
  ruleId: z.string(),
  sourceUrl: z.string().url(),
  quote: z.string(),
  /** matchForm(quote): the same sentence in another copy of the handbook (e.g. its PDF version) has the same key. */
  quoteKey: z.string(),
  /** Findings on the live site (public-data/live) for this school + rule with this same sentence — join on these. */
  publishedFindingIds: z.array(z.string()),
  /** The day the law started applying (marked on the timeline). */
  lawStart: day,
  generatedAt: z.string(),
  copies: z.array(CopyCheckSchema),
  summary: TimelineSummarySchema,
  source: z.literal("Internet Archive Wayback Machine (web.archive.org)"),
});
export type Timeline = z.infer<typeof TimelineSchema>;

export const ArchiveIndexSchema = z.object({
  generatedAt: z.string(),
  note: z.string(),
  counts: z.object({
    linksTried: z.number().int(),
    linksWithAnyCopy: z.number().int(),
    linksWithTwoPlus: z.number().int(),
    linksWithCopyBeforeLaw: z.number().int(),
    timelines: z.number().int(),
  }),
  timelines: z.array(
    z.object({
      findingId: z.string(),
      file: z.string(),
      cds: z.string(),
      ruleId: z.string(),
      sourceUrl: z.string(),
      quoteKey: z.string(),
      publishedFindingIds: z.array(z.string()),
      lawStart: day,
      copies: z.number().int(),
      readable: z.number().int(),
      story: StorySchema,
      firstWithQuote: day.nullable(),
      lastWithQuote: day.nullable(),
    }),
  ),
});
export type ArchiveIndex = z.infer<typeof ArchiveIndexSchema>;

type CardDates = {
  effectiveDate: string | null;
  appliesFrom?: string | null;
  gradeBands?: { gradeLow: string; gradeHigh: string; from: string; until: string | null }[];
};

/**
 * The law's start: its calendar date, or July 1 of the school year it names (Education Code § 37200). A law with grade
 * bands (Education Code 48900(k)) starts, for these schools, on the earliest start of a band any of their grades fall in,
 * so a copy is "before the law" only when no part of the law applied to any of the schools yet. No grades: earliest band.
 */
export function lawStartOf(card: CardDates, schoolGrades?: readonly [number, number][]): string {
  if (card.gradeBands?.length) {
    const bands = schoolGrades?.length ? schoolGrades.flatMap((grades) => bandsFor(card, grades)) : bandsFor(card, null);
    const starts = bands.map((b) => b.from).sort();
    if (starts.length) return starts[0];
  }
  if (card.effectiveDate) return card.effectiveDate;
  const year = card.appliesFrom?.match(/^(\d{4})-\d{2}$/)?.[1];
  if (!year) throw new Error("Card has neither effectiveDate nor appliesFrom");
  return `${year}-07-01`;
}

const MS_PER_DAY = 86_400_000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / MS_PER_DAY);

export function summarize(copies: readonly CopyCheck[], lawStart: string): TimelineSummary {
  const sorted = [...copies].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const readable = sorted.filter((c) => c.quotePresent !== "unreadable");
  const before = readable.filter((c) => c.date < lawStart);
  const after = readable.filter((c) => c.date >= lawStart);
  const withQuote = readable.filter((c) => c.quotePresent === true);
  const afterWithQuote = after.filter((c) => c.quotePresent === true);
  const newest = readable.at(-1);
  const lastWithQuote = withQuote.at(-1)?.date ?? null;

  let story: Story;
  if (readable.length < 2) story = "too-few";
  else if (withQuote.length === 0) story = "never-found";
  else if (newest?.quotePresent !== true) story = "removed";
  else if (before.some((c) => c.quotePresent === true)) story = "still-there";
  else story = "after-only";

  return {
    copies: sorted.length,
    readable: readable.length,
    beforeLaw: { readable: before.length, withQuote: before.filter((c) => c.quotePresent === true).length },
    afterLaw: { readable: after.length, withQuote: afterWithQuote.length },
    firstWithQuote: withQuote[0]?.date ?? null,
    lastWithQuote,
    daysAfterLawStillThere: afterWithQuote.length ? daysBetween(lawStart, afterWithQuote.at(-1)!.date) : null,
    story,
  };
}

/** Story strength for picking the best few: still-there beats removed beats after-only; then longer spans. */
export function storyScore(s: TimelineSummary): number {
  const rank: Record<Story, number> = { "still-there": 3, removed: 2, "after-only": 1, "never-found": 0, "too-few": 0 };
  return rank[s.story] * 100_000 + s.readable * 1_000 + (s.daysAfterLawStillThere ?? 0);
}

/** A finding id has ":" in it; file names use "_" instead so they work everywhere. */
export function timelineFileName(findingId: string): string {
  return `${findingId.replace(/[^A-Za-z0-9._-]/g, "_")}.json`;
}
