// "Compared with the simple ways" on /method, read from public-data/live/baseline.json (written by the lead's
// scripts/baseline*.ts; shape in prompts/baseline-claude.md step 4). This is the site's own small copy of that shape:
// the page shows every row in the file, including any where plain AI ties or wins. No file → no block.
import { z } from "zod";

const count = z.number().int().nonnegative();

export const BaselineSearchRowSchema = z.object({
  ruleId: z.string(),
  state: z.string(),
  word: z.string(),
  handbooksWithWord: count,
  handbooksClear: count,
  pagesWithWord: count,
  pagesClear: count,
});

export const BASELINE_SYSTEMS = ["by-the-book", "plain-ai", "plain-ai-with-law"] as const;
export type BaselineSystem = (typeof BASELINE_SYSTEMS)[number];

export const BaselinePassageRowSchema = z.object({
  set: z.string(),
  ruleId: z.string(),
  n: count,
  system: z.enum(BASELINE_SYSTEMS),
  keyName: z.string(),
  clearCalls: count,
  clearRight: count,
  decided: count,
  quotesNotInText: count.nullable(),
});

export const BaselineHandbookRowSchema = z.object({
  system: z.string(),
  foundKnown: count,
  ofKnown: count,
  quoteOnPage: count,
  quotesGiven: count,
  flagsOnClean: count,
  ofClean: count,
  usd: z.number().nonnegative(),
  seconds: z.number().nonnegative(),
});

export const BaselineFileSchema = z.object({
  generatedAt: z.string(),
  model: z.string(),
  search: z.array(BaselineSearchRowSchema),
  passages: z.array(BaselinePassageRowSchema),
  handbooks: z.object({
    n: count,
    seed: z.string(),
    rows: z.array(BaselineHandbookRowSchema),
  }),
  /** Cost per handbook at scale (round 2); older files don't have it. */
  scale: z
    .array(z.object({ system: z.string(), usdPerHandbook: z.number().nonnegative(), laws: z.string(), basis: z.string() }))
    .optional(),
});

export type BaselineFile = z.infer<typeof BaselineFileSchema>;
export type BaselineSearchRow = z.infer<typeof BaselineSearchRowSchema>;
export type BaselinePassageRow = z.infer<typeof BaselinePassageRowSchema>;
export type BaselineHandbookRow = z.infer<typeof BaselineHandbookRowSchema>;

export interface PassageGroup {
  set: string;
  ruleId: string;
  rows: BaselinePassageRow[];
}

/** Is there anything to show? A file with no rows at all shows no block. */
export function hasBaselineRows(file: BaselineFile | null): file is BaselineFile {
  return file !== null && file.search.length + file.passages.length + file.handbooks.rows.length > 0;
}

/** Passage rows grouped by test set, in file order (each set's rows stay together, every row kept). */
export function passageGroups(rows: readonly BaselinePassageRow[]): PassageGroup[] {
  const groups = new Map<string, PassageGroup>();
  for (const row of rows) {
    const group = groups.get(row.set) ?? {
      set: row.set,
      ruleId: row.ruleId,
      rows: [],
    };
    groups.set(row.set, { ...group, rows: [...group.rows, row] });
  }
  return [...groups.values()];
}

/** "$0.04"; "<$0.01" rather than a misleading "$0.00" for a tiny but real cost. */
/** A small cost with two significant digits ("$0.0016", "$0.016"), for the per-handbook cost on the home strip. */
export function formatUsdSmall(usd: number): string {
  if (usd <= 0) return "$0";
  return `$${Number(usd.toPrecision(2)).toString()}`;
}

export function formatUsd(usd: number): string {
  if (usd > 0 && usd < 0.01) return "<$0.01";
  return `$${usd.toFixed(2)}`;
}

/** Seconds as "4 s" or "1.5 s" (one decimal only when it matters). */
export function formatSeconds(seconds: number): string {
  const s = Math.round(seconds * 10) / 10;
  return Number.isInteger(s) ? `${s} s` : `${s.toFixed(1)} s`;
}

/** One side of the home page strip "A plain chatbot next to By the Book" (whole-handbook test + cost at scale). */
export interface StripSide {
  foundKnown: number;
  ofKnown: number;
  flagsOnClean: number;
  ofClean: number;
  quoteOnPage: number;
  quotesGiven: number;
  usdPerHandbook: number;
}

/**
 * By the Book next to the plain chatbot that was given the law's text (the stronger chatbot): the found, flag and quote rows from the same
 * 20-handbook test in baseline.json; the cost row is not (By the Book's is its whole bill ÷ every handbook read, the
 * chatbot's is its average on the 20), and the home note says so. Null unless both rows and both costs are there.
 */
export function chatbotStrip(file: BaselineFile | null): { btb: StripSide; chatbot: StripSide; handbooks: number } | null {
  if (!file) return null;
  const side = (system: BaselineSystem): StripSide | null => {
    const row = file.handbooks.rows.find((r) => r.system === system);
    const cost = file.scale?.find((r) => r.system === system);
    if (!row || !cost) return null;
    return {
      foundKnown: row.foundKnown,
      ofKnown: row.ofKnown,
      flagsOnClean: row.flagsOnClean,
      ofClean: row.ofClean,
      quoteOnPage: row.quoteOnPage,
      quotesGiven: row.quotesGiven,
      usdPerHandbook: cost.usdPerHandbook,
    };
  };
  const btb = side("by-the-book");
  const chatbot = side("plain-ai-with-law");
  return btb && chatbot ? { btb, chatbot, handbooks: file.handbooks.n } : null;
}
