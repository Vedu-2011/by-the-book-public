// Which banner the site shows. Pure, so it is easy to test.
import type { PublicIndex } from "@/lib/schema";

export type DataSource = "live" | "sample";

/** "sample" = made-up data · "unchecked" = real data that hasn't passed the accuracy test · null = no banner. */
export type Banner = "sample" | "unchecked" | null;

export function bannerFor(source: DataSource, index: PublicIndex | null): Banner {
  if (source === "sample") return "sample";
  // A live index that is missing or unreadable is treated as not checked yet: the safe default.
  return index?.benchmarked === true ? null : "unchecked";
}
