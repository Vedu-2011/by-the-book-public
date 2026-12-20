import { describe, expect, it } from "vitest";
import { groupByDate } from "@/lib/ui/data-dates";

describe("groupByDate", () => {
  it("groups states that share a data date, keeping first-seen order", () => {
    const rows = [
      { state: "CA", date: "2026-11-26" },
      { state: "IL", date: "2026-11-26" },
      { state: "MN", date: "2026-11-28" },
      { state: "OK", date: "2026-11-28" },
    ];
    expect(groupByDate(rows)).toEqual([
      { date: "2026-11-26", states: ["CA", "IL"] },
      { date: "2026-11-28", states: ["MN", "OK"] },
    ]);
  });

  it("returns one group when every state shares a date", () => {
    expect(groupByDate([{ state: "CA", date: "2026-11-26" }])).toEqual([{ date: "2026-11-26", states: ["CA"] }]);
  });
});
