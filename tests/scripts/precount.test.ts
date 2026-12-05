import { describe, expect, it } from "vitest";
import { eligible, excerpt, seededShuffle, uniquePassages } from "../../scripts/precount";

describe("precount helpers", () => {
  it("filters handbooks by school-year start against the law's effective year", () => {
    expect(eligible("2026-27", "2025-01-01")).toBe(true);
    expect(eligible("2024-25", "2025-01-01")).toBe(false);
    expect(eligible(undefined, "2025-01-01")).toBe(false);
  });
  it("redacts email addresses and US phone numbers in sampled quotes", () => {
    expect(excerpt("Contact me at jane@example.org or (555) 555-1212 now", 0, 55)).toContain("[email redacted]");
    expect(excerpt("Contact me at jane@example.org or (555) 555-1212 now", 0, 55)).toContain("[phone redacted]");
  });
  it("counts identical review windows once", () => {
    const rows = [{ id: "fake", page: 1, quote: "same" }, { id: "fake", page: 1, quote: "same" }, { id: "fake", page: 2, quote: "same" }];
    expect(uniquePassages(rows)).toHaveLength(2);
  });
  it("returns a stable shuffled order for a fixed seed", () => {
    expect(seededShuffle([1, 2, 3, 4, 5], 7)).toEqual(seededShuffle([1, 2, 3, 4, 5], 7));
  });
});
