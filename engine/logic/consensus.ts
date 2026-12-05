import type { Verdict } from "@/engine/logic/check";

// The two checks voting together (prompts/compiler-claude.md part A). The rule was fixed by the planner before the
// table existed, after the per-path results were known; it is confirmed or thrown out on the census set, not on the
// hidden passages it was first measured on.
//   clear    = both paths say clear
//   possible = at least one path says clear, or both say possible
//   none     = everything else (one "possible" and one "none" is none)

/** Both paths together, by the fixed rule above. */
export function bothVote(today: Verdict, logic: Verdict): Verdict {
  if (today === "clear" && logic === "clear") return "clear";
  if (today === "clear" || logic === "clear") return "possible";
  if (today === "possible" && logic === "possible") return "possible";
  return "none";
}

const RANK: Record<Verdict, number> = { none: 0, possible: 1, clear: 2 };

/** Either path: the stronger of the two answers (shown beside BOTH for comparison only). */
export const eitherVote = (today: Verdict, logic: Verdict): Verdict => (RANK[today] >= RANK[logic] ? today : logic);
