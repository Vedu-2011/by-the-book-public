import { describe, expect, it } from "vitest";
import { gradeSpanOf, holdsPassage } from "@/scripts/logic-census";

describe("census rows as logic items (made-up text)", () => {
  it("reads the grades the readers see", () => {
    expect(gradeSpanOf("K–5")).toEqual([0, 5]);
    expect(gradeSpanOf("6–12; K–5")).toEqual([0, 12]);
    expect(gradeSpanOf("PK–8")).toEqual([-1, 8]);
    expect(gradeSpanOf("TK–5")).toEqual([-1, 5]);
    expect(gradeSpanOf("not stated")).toBeNull();
  });
  it("finds a passage whose contact details were masked", () => {
    const page = "Maple School\n(555) 010-0000\nStudent Dress Code\nThe dress code keeps students safe while they learn and play at recess.";
    expect(holdsPassage(page, "[phone] Student Dress Code The dress code keeps students safe while they learn and play at recess.")).toBe(true);
    expect(holdsPassage(page, "[phone] Students who skip class lose recess for the rest of the week.")).toBe(false);
  });
});
