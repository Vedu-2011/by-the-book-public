// The Minnesota targeted sample (bench/mn2) weights passages that take recess away as a consequence.
import { describe, expect, it } from "vitest";
import { RULES } from "@/scripts/sample-targeted";

describe("mn-recess targeted sample spec", () => {
  it("writes to bench/mn2 and counts recess-as-consequence wording", () => {
    const spec = RULES["mn-recess"];
    expect(spec.dir).toBe("mn2");
    for (const text of [
      "Students who break the rule will serve recess detention.",
      "Repeated tardies result in loss of recess for the day.",
      "A student may be kept in from recess to finish incomplete work.",
      "Students who miss homework will miss their next recess.",
    ]) expect(spec.consequence.test(text), text).toBe(true);
    expect(spec.consequence.test("Recess is from 11:30 to noon on the north playground.")).toBe(false);
  });
});
