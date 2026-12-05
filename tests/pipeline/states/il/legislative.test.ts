import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { assertResultSnapshotMatchesIndex, locateDistrict, type PolygonDistrict } from "@/pipeline/states/il/legislative";

const districts: PolygonDistrict[] = [
  { geoid: "17001", code: "001", name: "District 1", parts: [
    [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]],
    [[1, 1], [1, 2], [2, 2], [2, 1], [1, 1]],
  ] },
  { geoid: "17002", code: "002", name: "District 2", parts: [[[4, 0], [8, 0], [8, 4], [4, 4], [4, 0]]] },
];

describe("locateDistrict", () => {
  it("places inside a district and respects polygon holes", () => {
    expect(locateDistrict({ lng: 0.5, lat: 0.5 }, districts).district?.code).toBe("001");
    expect(locateDistrict({ lng: 1.5, lat: 1.5 }, districts).reason).toContain("outside");
  });

  it("does not guess on boundaries or overlapping shapes", () => {
    expect(locateDistrict({ lng: 4, lat: 2 }, districts).reason).toContain("boundary");
    expect(locateDistrict({ lng: 3, lat: 3 }, [...districts, { ...districts[0], geoid: "17003", code: "003" }]).reason).toContain("ambiguous");
  });
});

describe("Illinois snapshot reconciliation", () => {
  it("rejects school results from a different index snapshot", () => {
    expect(() => assertResultSnapshotMatchesIndex([{ cds: "school", checkedAt: "old" }], "new"))
      .toThrow(/different index snapshot/);
    expect(() => assertResultSnapshotMatchesIndex([{ cds: "school", checkedAt: "same" }], "same")).not.toThrow();
  });

  it("records the exact Illinois index snapshot in the published district output", () => {
    const index = JSON.parse(readFileSync("public-data/live/states/il/index.json", "utf8")) as { generatedAt: string };
    const legislative = JSON.parse(readFileSync("public-data/live/states/il/legislative.json", "utf8")) as { indexGeneratedAt?: string };
    expect(legislative.indexGeneratedAt).toBe(index.generatedAt);
  });
});
