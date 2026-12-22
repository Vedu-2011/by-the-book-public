import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bucketCall, CallsFileSchema, countCalls, share } from "@/lib/ui/calls";

describe("bucketCall", () => {
  it("keeps clear as clear even if the reader verdict is missing", () => {
    expect(bucketCall("clear", null)).toBe("clear");
  });
  it("puts a reader 'unclear' in can't tell, whether or not it was shown", () => {
    expect(bucketCall("possible", "unclear")).toBe("cantTell");
    expect(bucketCall("none", "unclear")).toBe("cantTell");
  });
  it("puts a reader conflict that code turned into a maybe in possible", () => {
    expect(bucketCall("possible", "conflict")).toBe("possible");
  });
  it("puts dropped conflicts and no-conflicts in none", () => {
    expect(bucketCall("none", "conflict")).toBe("none");
    expect(bucketCall("none", "no_conflict")).toBe("none");
    expect(bucketCall("none", null)).toBe("none");
  });
});

describe("countCalls", () => {
  it("counts four buckets that add up to the passages read", () => {
    const law = countCalls("r", "CA", [
      { prediction: "clear", verdict: "conflict" },
      { prediction: "possible", verdict: "conflict" },
      { prediction: "possible", verdict: "unclear" },
      { prediction: "none", verdict: "unclear" },
      { prediction: "none", verdict: null },
    ]);
    expect(law).toMatchObject({ read: 5, clear: 1, possible: 1, cantTell: 2, cantTellShown: 1, none: 1, noSavedAnswer: 1 });
  });
  it("share is 0 when nothing was read", () => {
    expect(share(3, 0)).toBe(0);
    expect(share(1, 4)).toBe(0.25);
  });
});

describe("published calls.json", () => {
  const file = CallsFileSchema.parse(JSON.parse(readFileSync("public-data/live/calls.json", "utf8")));
  it("has the five live laws and buckets that add up", () => {
    expect(file.laws.map((l) => l.ruleId)).toEqual(["recess-punishment", "defiance-suspension", "il-recess", "mn-recess", "ok-recess"]);
    for (const l of file.laws) {
      expect(l.clear + l.possible + l.cantTell + l.none).toBe(l.read);
      expect(l.cantTellShown).toBeLessThanOrEqual(l.cantTell);
    }
  });
});
