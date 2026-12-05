// lib/ui/prefetch.ts: only /map and /method opt out of prefetch (docs/AUDIT-1.md P5/P6).
import { describe, expect, it } from "vitest";
import { prefetchFor } from "@/lib/ui/prefetch";

describe("prefetchFor", () => {
  it("turns prefetch off for /map and /method, with or without a #part", () => {
    expect(prefetchFor("/map")).toBe(false);
    expect(prefetchFor("/method")).toBe(false);
    expect(prefetchFor("/method#test")).toBe(false);
  });

  it("leaves every other link on Next's default", () => {
    for (const path of ["/", "/check", "/data", "/school/01100170112607", "/methodology"]) {
      expect(prefetchFor(path)).toBeUndefined();
    }
  });
});
