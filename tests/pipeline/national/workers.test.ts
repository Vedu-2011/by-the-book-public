import { describe, expect, it } from "vitest";
import { mapConcurrent } from "@/pipeline/national/workers";

describe("national crawl worker pool", () => {
  it("keeps independent work within the requested concurrency and visits every item once", async () => {
    const seen: number[] = [];
    let active = 0;
    let peak = 0;
    await mapConcurrent(Array.from({ length: 19 }, (_, index) => index), 4, async (item) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, item % 3));
      seen.push(item);
      active -= 1;
    });
    expect(peak).toBe(4);
    expect(seen.sort((a, b) => a - b)).toEqual(Array.from({ length: 19 }, (_, index) => index));
  });

  it("rejects invalid concurrency instead of silently running serially", async () => {
    await expect(mapConcurrent([1], 0, async () => {})).rejects.toThrow("positive integer");
  });
});
