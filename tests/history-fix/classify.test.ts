import { describe, expect, it } from "vitest";
import { classifyCopies, type CheckedCopy } from "@/pipeline/history-fix/classify";

const LAW = "2024-07-01";
const copy = (day: string, mark: CheckedCopy["mark"]): CheckedCopy => ({ date: day, timestamp: `${day.replace(/-/g, "")}120000`, mark });

describe("classifyCopies", () => {
  it("can't tell when the Archive never saved the handbook", () => {
    const r = classifyCopies([], 0, LAW);
    expect(r).toMatchObject({ outcome: "cant-tell", reason: "no-saved-copy", copiesRead: 0, firstSeen: null, newestReadableDate: null });
  });

  it("can't tell when copies are saved but none could be read", () => {
    const r = classifyCopies([copy("2025-01-01", "could not read"), copy("2025-06-01", "could not read")], 2, LAW);
    expect(r).toMatchObject({ outcome: "cant-tell", reason: "none-readable", copiesRead: 0 });
  });

  it("can't tell when readable copies never have the sentence", () => {
    const r = classifyCopies([copy("2023-01-01", "not present"), copy("2025-06-01", "not present")], 2, LAW);
    expect(r).toMatchObject({ outcome: "cant-tell", reason: "never-in-a-readable-copy", copiesRead: 2 });
  });

  it("still there: one saved copy that has it", () => {
    const r = classifyCopies([copy("2025-10-28", "present")], 1, LAW);
    expect(r).toMatchObject({ outcome: "still-there", reason: null, firstSeen: "2025-10-28", lastSeen: "2025-10-28", thereBeforeLaw: "no copy before the law", olderCopyLackedIt: false });
  });

  it("still there, and it was there before the law", () => {
    const r = classifyCopies([copy("2021-01-22", "present"), copy("2026-08-13", "present")], 24, LAW);
    expect(r).toMatchObject({ outcome: "still-there", thereBeforeLaw: "yes", firstSeen: "2021-01-22", lastSeen: "2026-08-13", newestReadableDate: "2026-08-13" });
  });

  it("removed: gives the date of the first copy without it, after the last one that has it", () => {
    const r = classifyCopies([copy("2023-05-01", "present"), copy("2024-09-01", "present"), copy("2025-02-01", "not present"), copy("2026-01-01", "not present")], 4, LAW);
    expect(r).toMatchObject({ outcome: "removed", lastSeen: "2024-09-01", firstCopyWithout: "2025-02-01", changeOnOrAfterLaw: true });
  });

  it("removed before the law began is flagged as a change before the law", () => {
    const r = classifyCopies([copy("2022-05-01", "present"), copy("2023-02-01", "not present")], 2, LAW);
    expect(r).toMatchObject({ outcome: "removed", firstCopyWithout: "2023-02-01", changeOnOrAfterLaw: false });
  });

  it("added after the law: oldest readable copy lacks it, a later one on or after the law start has it", () => {
    const r = classifyCopies([copy("2023-03-01", "not present"), copy("2024-06-30", "not present"), copy("2024-07-01", "present"), copy("2025-09-01", "present")], 4, LAW);
    expect(r).toMatchObject({ outcome: "added-after-law", firstSeen: "2024-07-01", lastCopyWithout: "2024-06-30", thereBeforeLaw: "no" });
  });

  it("a sentence that first showed up before the law is not 'added after the law'", () => {
    const r = classifyCopies([copy("2022-01-01", "not present"), copy("2023-01-01", "present"), copy("2025-01-01", "present")], 3, LAW);
    expect(r).toMatchObject({ outcome: "still-there", olderCopyLackedIt: true });
  });

  it("an unreadable copy never counts as there or gone", () => {
    const r = classifyCopies([copy("2023-01-01", "present"), copy("2025-01-01", "could not read")], 2, LAW);
    expect(r).toMatchObject({ outcome: "still-there", copiesRead: 1, newestReadableDate: "2023-01-01" });
  });

  it("puts copies in date order itself", () => {
    const r = classifyCopies([copy("2025-02-01", "not present"), copy("2023-05-01", "present")], 2, LAW);
    expect(r.outcome).toBe("removed");
  });

  it("present, gone, then back: still there, with the gap noted", () => {
    const r = classifyCopies([copy("2023-01-01", "present"), copy("2024-01-01", "not present"), copy("2025-01-01", "present")], 3, LAW);
    expect(r).toMatchObject({ outcome: "still-there", olderCopyLackedIt: true });
  });
});
