import { describe, expect, it } from "vitest";
import { bothVote, eitherVote } from "@/engine/logic/consensus";
import type { Verdict } from "@/engine/logic/check";

const V: Verdict[] = ["clear", "possible", "none"];

describe("the two checks voting (fixed rule)", () => {
  it("matches the planner's table for all nine pairs", () => {
    const want: Record<string, Verdict> = {
      "clear/clear": "clear", "clear/possible": "possible", "clear/none": "possible",
      "possible/clear": "possible", "possible/possible": "possible", "possible/none": "none",
      "none/clear": "possible", "none/possible": "none", "none/none": "none",
    };
    for (const a of V) for (const b of V) expect(bothVote(a, b), `${a}/${b}`).toBe(want[`${a}/${b}`]);
  });

  it("is symmetric and never stronger than either path alone", () => {
    const rank = { none: 0, possible: 1, clear: 2 } as const;
    for (const a of V) for (const b of V) {
      expect(bothVote(a, b)).toBe(bothVote(b, a));
      expect(rank[bothVote(a, b)]).toBeLessThanOrEqual(rank[eitherVote(a, b)]);
    }
  });
});
