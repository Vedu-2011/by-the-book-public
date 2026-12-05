import { describe, expect, it } from "vitest";
import { shortlistText } from "@/pipeline/national/shortlist";

describe("national recess shortlist", () => {
  it("keeps exact source context around recess and consequence terms", () => {
    const text = "Students may lose recess for repeated classroom disruption. Recess can also be shortened for detention.";
    const candidates = shortlistText("0000001", 0, 3, text);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({ leaid: "0000001", document: 0, page: 3 });
    expect(candidates[0].text).toContain(text);
  });

  it("does not shortlist schedule-only or unrelated punishment text", () => {
    expect(shortlistText("0000001", 0, 1, `Recess is at 10:00. ${"The school day follows its posted schedule. ".repeat(8)}Detention is after school.`)).toEqual([]);
    expect(shortlistText("0000001", 0, 1, "Students may lose lunch for repeated disruption.")).toEqual([]);
  });

  it("deduplicates nearby matched phrases into one bounded passage", () => {
    const text = `${"x ".repeat(300)}Recess may be withheld for misconduct. Recess may be shortened as discipline.${" y".repeat(300)}`;
    const candidates = shortlistText("0000001", 0, 2, text);
    expect(candidates).toHaveLength(1);
    expect(candidates[0].text.length).toBeLessThanOrEqual(1_800);
    expect(candidates[0].text).toContain("Recess may be withheld for misconduct.");
  });

  it("changes a passage key when the source window text changes, preserving resumability", () => {
    const first = shortlistText("0000001", 0, 2, "Recess may be withheld for misconduct.")[0];
    const changed = shortlistText("0000001", 0, 2, "Recess may be withheld for repeated misconduct.")[0];
    expect(first.key).not.toBe(changed.key);
  });
});
