// Round 3 on /judges: 100 held-out whole handbooks, By the Book vs plain AI, read from public-data/live/whole-v2.json
// (written by `npx tsx scripts/whole-v2.ts score`, job 081b). Counts only; the page works out the 95% ranges.
import { z } from "zod";
import { shortRange } from "@/lib/ui/bench";

const count = z.number().int().nonnegative();
const part = z.object({ right: count, of: count });
const system = z.object({ precision: part, recall: part, cleanFlagged: part, handbooksCorrect: part });
const test = z.object({ b: count, c: count, p: z.number().min(0).max(1) });

export const WHOLE_V2_KEYS = ["keyA", "keyB", "agreed"] as const;

export const WholeV2FileSchema = z.object({
  round: z.literal(3),
  generatedAt: z.string(),
  seed: z.string(),
  handbooks: z.object({ total: count, known: count, clean: count, CA: count, IL: count }),
  models: z.object({ plain: z.string(), keyA: z.string(), keyB: z.string() }),
  spentUsd: z.number().nonnegative(),
  alpha: z.number().positive().max(1),
  keys: z.array(z.object({ key: z.enum(WHOLE_V2_KEYS), byTheBook: system, plainAi: system, mcnemar: z.object({ handbooks: test, conflicts: test }) })),
  quotesOnPage: z.object({ byTheBook: part, plainAi: part }),
  worthALookItems: count,
  disagreements: count,
  plainUsdPerHandbook: z.number().nonnegative(),
});

export type WholeV2File = z.infer<typeof WholeV2FileSchema>;
export type WholeV2Key = WholeV2File["keys"][number];

/** "p = 0.064"; very small ones read "p < 0.001". */
export function formatP(p: number): string {
  return p < 0.001 ? "p < 0.001" : `p = ${p.toFixed(3)}`;
}

const rate = ({ right, of }: { right: number; of: number }) => (of === 0 ? 0 : right / of);

/** The "careful, not complete" sentence only fits when plain AI catches more and By the Book's flags are more often right. */
export function plainCatchesMoreButFlagsWorse(row: WholeV2Key): boolean {
  return row.plainAi.recall.right > row.byTheBook.recall.right && rate(row.byTheBook.precision) > rate(row.plainAi.precision);
}

/** The newer test for the home table: the /judges counts plus plain AI's cost there. Null when headlineCounts is. */
export function newerTest(file: WholeV2File) {
  const counts = headlineCounts(file);
  return counts && { line: counts.line, note: counts.note, plainUsdPerHandbook: file.plainUsdPerHandbook };
}

/** The first-screen line (/judges and the Devpost drafts). Null unless the data says what the sentence says. */
export function headlineCounts(file: WholeV2File) {
  const row = file.keys.find((k) => k.key === "agreed");
  if (!row || !plainCatchesMoreButFlagsWorse(row)) return null;
  const { byTheBook: b, plainAi: p } = row;
  const h = row.mcnemar.handbooks;
  return {
    line: {
      n: file.handbooks.total,
      btbRight: b.precision.right, btbOf: b.precision.of, plainRight: p.precision.right, plainOf: p.precision.of,
      btbCaught: b.recall.right, plainCaught: p.recall.right, of: p.recall.of,
      // 95% ranges for the four rates in the sentence, worked out here so /judges and the write-ups print the same ones
      btbRightRange: shortRange(b.precision.right, b.precision.of), plainRightRange: shortRange(p.precision.right, p.precision.of),
      btbCaughtRange: shortRange(b.recall.right, b.recall.of), plainCaughtRange: shortRange(p.recall.right, p.recall.of),
    },
    note: {
      // every flag has one quote, so the quote totals are the flag totals (checked against results.json in the tests)
      btbFlags: file.quotesOnPage.byTheBook.of, plainFlags: file.quotesOnPage.plainAi.of,
      known: file.handbooks.known, clean: file.handbooks.clean, n: file.handbooks.total,
      btbBooks: b.handbooksCorrect.right, plainBooks: p.handbooksCorrect.right, p: formatP(h.p),
    },
    verdictKey: h.p < file.alpha ? "rigor.v2.headlineApart" : "rigor.v2.headlineNotApart",
  };
}
