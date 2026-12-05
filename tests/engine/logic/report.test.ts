import { describe, expect, it } from "vitest";
import { kappa, wilson } from "@/scripts/logic-report";

describe("report numbers", () => {
  it("Wilson 95% ranges match the research notes", () => {
    expect(wilson(22, 22)).toBe("85–100%");
    expect(wilson(20, 21)).toBe("77–99%");
    expect(wilson(0, 10)).toBe("0–28%");
    expect(wilson(0, 0)).toBe("—");
  });
  it("Cohen's kappa: perfect, chance-level and unclear rows skipped", () => {
    expect(kappa(["conflict", "not", "not"], ["conflict", "not", "not"])).toBe(1);
    expect(kappa(["conflict", "not", "conflict", "not"], ["conflict", "conflict", "not", "not"])).toBeCloseTo(0);
    expect(kappa(["unclear", "not"], ["conflict", "not"])).toBe(1);
  });
});
