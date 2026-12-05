import type { Context } from "@/engine/logic/check";
import type { HandbookRule } from "@/engine/logic/facts";
import type { LogicRule } from "@/engine/logic/rule";
import { CONDITIONS, CONSEQUENCES, FORCES, REASONS, type Consequence, type Reason } from "@/engine/logic/vocab";

// Made-up handbook rules for the two-checker agreement test (seeded, so repeatable).

/** A small seeded random generator (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickSome<T>(r: () => number, list: readonly T[], max: number): T[] {
  const n = Math.floor(r() * (max + 1));
  return [...new Set(Array.from({ length: n }, () => list[Math.floor(r() * list.length)]))];
}

/**
 * One made-up handbook rule. With a law rule given, half the cases also name one of its forbidden actions and one
 * of its forbidden reasons, so every verdict shows up often (uniform picks almost never hit "suspension for defiance").
 */
export function randomCase(r: () => number, rule?: LogicRule): { hr: HandbookRule; ctx: Context } {
  const lo = Math.floor(r() * 14) - 1;
  const hi = Math.min(12, lo + Math.floor(r() * 8));
  const focus = rule !== undefined && r() < 0.5;
  const clause = rule ? rule.forbids[Math.floor(r() * rule.forbids.length)] : undefined;
  const consequences = pickSome(r, CONSEQUENCES, 2);
  const reasons = pickSome(r, REASONS, 3);
  const plus = <T>(list: T[], extra: T | undefined) => (focus && extra !== undefined ? [...new Set([extra, ...list])] : list);
  return {
    hr: {
      consequences: plus<Consequence>(consequences, clause?.action),
      forces: pickSome(r, FORCES, 2),
      reasons: plus<Reason>(reasons, clause?.behaviors[Math.floor(r() * clause.behaviors.length)] as Reason | undefined),
      conditions: pickSome(r, CONDITIONS, 2),
      grades: r() < 0.5 ? null : [lo, hi],
      words: {},
    },
    ctx: { schoolYear: r() < 0.4 ? null : 2022 + Math.floor(r() * 9), schoolGrades: r() < 0.5 ? null : [Math.max(-1, lo - 1), Math.min(12, hi + 2)] },
  };
}
