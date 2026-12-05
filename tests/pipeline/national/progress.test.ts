import { describe, expect, it } from "vitest";
import { savedDistrictCounter } from "@/pipeline/national/progress";

describe("national crawl saved counter", () => {
  it("counts unique district files across retries", () => {
    const saved = savedDistrictCounter(["a", "b"]);
    expect(saved.size).toBe(2);
    expect(saved.add("b")).toBe(2);
    expect(saved.add("c")).toBe(3);
    expect(saved.add("c")).toBe(3);
  });
});
