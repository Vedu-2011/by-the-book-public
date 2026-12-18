// The topics "Ask your handbook" keeps from each handbook: the plain-word list retrieval already knows plus every
// checked rule card's own trigger words. Used by the slim builder (what is saved) and shown on the page (so the
// site says honestly what it read). No I/O.
import type { RuleCard } from "@/lib/schema";
import { stem, SYNONYMS } from "./retrieve";
import { normalizeQuestion } from "./text";

/** Words too common to mark a sentence as on-topic by themselves. */
const TOO_COMMON = new Set(["work", "play", "taking", "inside", "make", "time", "free", "late", "sit", "wall", "field", "trip", "behavior", "behaviour", "remove", "removed", "miss", "missed", "structured"]);

type CardFind = Pick<RuleCard["find"], "must" | "near"> & { mustAny?: string[] };

/** Word stems that make a sentence worth saving. */
export function topicStems(cards: readonly { find: CardFind }[]): Set<string> {
  const words = new Set<string>();
  for (const list of Object.values(SYNONYMS)) for (const w of list) words.add(w);
  for (const card of cards) for (const phrase of [...card.find.must, ...(card.find.mustAny ?? []), ...card.find.near]) {
    for (const w of normalizeQuestion(phrase).split(" ")) if (w.length > 3) words.add(w);
  }
  return new Set([...words].filter((w) => !TOO_COMMON.has(w)).map(stem));
}

/** True when a sentence names one of the topics. */
export function onTopic(sentence: string, stems: ReadonlySet<string>): boolean {
  return normalizeQuestion(sentence).split(" ").some((w) => stems.has(stem(w)));
}
