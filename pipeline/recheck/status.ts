import { normalizeForMatch } from "@/engine/recheck";

export type RecheckStatus = "still there" | "not there now" | "file gone" | "could not read";

export function quoteStatus(text: string, quote: string): "still there" | "not there now" {
  const needle = normalizeForMatch(quote);
  return needle && normalizeForMatch(text).includes(needle) ? "still there" : "not there now";
}

export function downloadStatus(status: number | null): RecheckStatus {
  return status === 404 || status === 410 ? "file gone" : "could not read";
}
