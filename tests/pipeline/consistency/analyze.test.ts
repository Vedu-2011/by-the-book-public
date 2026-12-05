import { describe, expect, it } from "vitest";
import { consistencyTotals, groupConsistencyObservations, resolvePublishedAnswer, type ConsistencyObservation } from "@/pipeline/consistency/analyze";

const observation = (docId: string, answer: ConsistencyObservation["answer"], gradeBand = "within"): ConsistencyObservation => ({
  familyId: "sf-family", wording: "Students may lose recess for behavior.", normalized: "students may lose recess for behavior",
  ruleId: "recess-punishment", state: "CA", gradeBand, yearBand: "after",
  docId, title: `Handbook ${docId}`, page: 4, school: { cds: docId, name: `School ${docId}`, grades: "K-5" },
  sourceUrl: null, findingIds: [], answer, savedFacts: [], schoolYear: "2025-26",
});

describe("same words consistency groups", () => {
  it("uses an active published finding even when its reader recording is absent", () => {
    expect(resolvePublishedAnswer({ level: "clear", status: "open" }, false)).toBe("clear");
    expect(resolvePublishedAnswer(undefined, true)).toBe("none");
    expect(resolvePublishedAnswer(undefined, false)).toBeNull();
    expect(resolvePublishedAnswer({ level: "clear", status: "fixed" }, false)).toBe("none");
  });

  it("reports one odd answer and separates schools on different sides of a grade line", () => {
    const groups = groupConsistencyObservations([
      observation("book-a", "clear"),
      observation("book-b", "none"),
      observation("book-c", "possible", "above"),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.agrees).toBe(false);
    expect(groups[0]?.answers).toEqual(["clear", "none"]);
    expect(consistencyTotals(groups)).toMatchObject({ groupsChecked: 1, groupsAgree: 0, groupsDisagree: 1 });
  });

  it("keeps every linked school grade profile while counting one handbook page", () => {
    const groups = groupConsistencyObservations([
      observation("book-a", "clear"),
      { ...observation("book-a", "clear"), school: { cds: "book-a-k8", name: "K-8", grades: "K-8" } },
      observation("book-b", "possible"),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0]?.handbookCount).toBe(2);
    expect(groups[0]?.members[0]?.schoolProfiles?.map((school) => school.grades).sort()).toEqual(["K-5", "K-8"]);
  });

  it("does not compare pages whose grade side is unknown", () => {
    const groups = groupConsistencyObservations([
      observation("book-a", "clear", "unknown:book-a:4"),
      observation("book-b", "none", "unknown:book-b:4"),
    ]);

    expect(groups).toHaveLength(0);
  });
});
