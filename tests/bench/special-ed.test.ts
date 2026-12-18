// scripts/special-ed.ts helpers, on made-up rows only.
import { describe, expect, it } from "vitest";
import { distinctByText, kindOf, pickSet, toLabelCsv } from "@/scripts/special-ed";

const card = { overrides: ["serious physical harm", "shall not use"], ignore: ["seat belt"], maybeWhen: [{ phrases: ["property"], unless: [], note: "n" }] };
const row = (i: number, text: string) => ({ passageId: `p${i}`, docId: `d${i}`, page: 1, text });

describe("special-ed label set", () => {
  it("keeps one row per wording, ignoring case and punctuation", () => {
    expect(distinctByText([row(1, "Staff may restrain a student."), row(2, "staff may RESTRAIN a student"), row(3, "Other words.")]).map((r) => r.passageId)).toEqual(["p1", "p3"]);
  });
  it("marks rows with a limit, exclusion or maybe word as guarded", () => {
    expect(kindOf("Restraint only for serious physical harm.", card)).toBe("guarded");
    expect(kindOf("Wear a seat belt on the bus.", card)).toBe("guarded");
    expect(kindOf("Restraint to protect property.", card)).toBe("guarded");
    expect(kindOf("Seclusion is a consequence for refusing.", card)).toBe("open");
  });
  it("picks the same set for the same seed, capped open share, topped up when guarded runs out", () => {
    const rows = [...Array.from({ length: 30 }, (_, i) => row(i, `open rule ${i}`)), ...Array.from({ length: 5 }, (_, i) => row(100 + i, `shall not use ${i}`))];
    const a = pickSet(rows, card, 20, 10, 7);
    expect(a).toEqual(pickSet(rows, card, 20, 10, 7));
    expect(a).toHaveLength(20);
    expect(a.filter((r) => kindOf(r.text, card) === "guarded")).toHaveLength(5);
    expect(new Set(a.map((r) => r.passageId)).size).toBe(20);
  });
  it("writes a CSV with masked contacts and empty label columns", () => {
    const out = toLabelCsv([{ ...row(1, 'Call (555) 555-0100 or "x"'), url: "https://example.org/h.pdf", schoolYear: "2026-27" }]);
    expect(out.split("\n")[0]).toBe("row,passageId,docId,page,schoolYear,url,text,label,labeler,date");
    expect(out).toContain('"Call [phone] or ""x"""');
    expect(out.trim().endsWith(',"","",""')).toBe(true);
  });
});
