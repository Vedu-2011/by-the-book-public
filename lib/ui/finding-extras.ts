// Optional fields the engine lane is adding to findings (prompts/badge-and-rules-claude.md):
//   handbookYear        "2025-26": the school year printed on the handbook we read
//   newerVersionUnread  true when the same site has a newer handbook we could not read
//   alsoOnPage          other flagged sentences from the same page ({ quote, level, note? }; plain strings also work)
//   note                plain-words reason a finding is only "possible" (e.g. the meal-time note)
// The pages show them only when present, so this works before and after those fields land.

export interface OtherSentence {
  quote: string;
  /** true when the engine only rated it "possible". */
  maybe: boolean;
  note: string | null;
}

export interface FindingExtras {
  handbookYear: string | null;
  newerVersionUnread: boolean;
  alsoOnPage: OtherSentence[];
  note: string | null;
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

function sentenceOf(item: unknown): OtherSentence | null {
  if (typeof item === "string") return text(item) ? { quote: item.trim(), maybe: false, note: null } : null;
  if (!item || typeof item !== "object") return null;
  const raw = item as { quote?: unknown; level?: unknown; note?: unknown };
  const quote = text(raw.quote);
  return quote ? { quote, maybe: raw.level === "possible", note: text(raw.note) } : null;
}

export function findingExtras(finding: object): FindingExtras {
  const raw = finding as { handbookYear?: unknown; newerVersionUnread?: unknown; alsoOnPage?: unknown; note?: unknown };
  const also = Array.isArray(raw.alsoOnPage)
    ? raw.alsoOnPage.map(sentenceOf).filter((q): q is OtherSentence => q !== null)
    : [];
  return {
    handbookYear: text(raw.handbookYear),
    newerVersionUnread: raw.newerVersionUnread === true,
    alsoOnPage: also,
    note: text(raw.note),
  };
}
