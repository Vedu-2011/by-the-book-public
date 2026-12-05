// /check: the logic events (docs/LOGIC.md "Live check events"), put under the finding they belong to. Pure functions,
// so the page and the tests share them. A checker that did not run is never shown as if it had.
import type { LogicEvent } from "@/engine/check/logic";

type FindingLike = { id: string; ruleId: string; page: number; quote: string };

/**
 * One logic event per finding: same law card and page, and the finding whose quote the event carries when there are
 * several on that page (the stream sends one event per law and page). An event with no finding is left out.
 */
export function attachLogic(
  findings: readonly FindingLike[],
  events: readonly LogicEvent[],
): Map<string, LogicEvent> {
  const out = new Map<string, LogicEvent>();
  for (const event of events) {
    const onPage = findings.filter(
      (f) =>
        f.ruleId === event.cardId && f.page === event.page && !out.has(f.id),
    );
    const finding = onPage.find((f) => f.quote === event.quote) ?? onPage[0];
    if (finding) out.set(finding.id, event);
  }
  return out;
}

/**
 * What to say about the two checkers.
 * both: Z3 ran and gave the same answer · differ: Z3 ran and gave another answer · oneLive: Z3 did not run in this check
 * · oneSaved: only the TypeScript answer was kept when the handbook was checked for the site.
 */
export type CheckerState = "both" | "differ" | "oneLive" | "oneSaved";

export function checkerState(
  event: Pick<LogicEvent, "source" | "checkers">,
): CheckerState {
  const { z3, typescript } = event.checkers;
  if (z3 === null) return event.source === "saved" ? "oneSaved" : "oneLive";
  return z3 === typescript ? "both" : "differ";
}

/** The no-AI rerun command a saved event's note names, or null. */
export function rerunCommand(note: string): string | null {
  return note.match(/npx tsx scripts\/logic\.ts verify "[^"]+"/)?.[0] ?? null;
}

/** The reason in brackets ("Only the TypeScript checker ran here (Z3 could not start …)"), or the whole note. */
export function oneCheckerReason(note: string): string {
  return note.match(/\(([^()]+)\)/)?.[1] ?? note;
}

/** Plain names for the fact slots; an unknown slot keeps its own name. */
export const SLOTS = [
  "consequence",
  "force",
  "reason",
  "condition",
  "grades",
] as const;
export const slotKey = (slot: string) =>
  (SLOTS as readonly string[]).includes(slot)
    ? `checkLogic.slot.${slot}`
    : null;
