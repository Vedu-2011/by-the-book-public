import { describe, expect, it } from "vitest";
import { allocate, censusRegion, censusRegionOrNull, drawSample, type District } from "@/pipeline/national/draw";

const rows = (stratum: District["stratum"], n: number): District[] => Array.from({ length: n }, (_, i) => ({
  leaid: `${stratum}-${String(i).padStart(4, "0")}`, name: `Made-up district ${i}`, state: "CA", website: null,
  locale: stratum.split("-")[1] as District["locale"], enrollment: i * 100, stratum,
}));

describe("national stratified draw", () => {
  it("maps states to Census regions", () => {
    expect(censusRegion("NY")).toBe("Northeast");
    expect(censusRegion("IL")).toBe("Midwest");
    expect(censusRegion("TX")).toBe("South");
    expect(censusRegion("CA")).toBe("West");
    expect(censusRegionOrNull("BI")).toBeNull();
  });

  it("allocates proportionally and honors the per-stratum floor", () => {
    expect(allocate(new Map([["small", 100], ["large", 900]]), 100)).toEqual(new Map([["large", 74], ["small", 26]]));
  });

  it("repeats the fixed-seed sample, keeps reserves separate, and uses frame/sample weights", () => {
    const frame = [...rows("West-city", 80), ...rows("South-rural", 40)];
    const first = drawSample(frame, "fixture-seed", 40, 20);
    const second = drawSample(frame, "fixture-seed", 40, 20);
    expect(first).toEqual(second);
    expect(first.filter((row) => !row.reserve)).toHaveLength(40);
    expect(first.filter((row) => row.reserve)).toHaveLength(20);
    expect(new Set(first.map((row) => row.leaid)).size).toBe(60);
    expect(first.filter((row) => row.stratum === "West-city" && !row.reserve).every((row) => row.weight === 4)).toBe(true);
  });
});
