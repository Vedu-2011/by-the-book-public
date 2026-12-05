import { describe, expect, it } from "vitest";
import { dayOf, pickCopies, verdictOf } from "@/pipeline/history/pick";

const snap = (day: string) => ({ timestamp: `${day.replace(/-/g, "")}120000` });
const LAW = "2024-07-01";

describe("pickCopies", () => {
  it("returns nothing when the Archive holds no copy", () => {
    expect(pickCopies([], LAW)).toEqual([]);
  });

  it("one copy fills every role it can", () => {
    const [only] = pickCopies([snap("2025-03-01")], LAW);
    expect(only.picks).toEqual(["oldest", "first-after-law", "newest"]);
  });

  it("picks oldest, last before, first after, middle and newest — at most five, in date order", () => {
    const days = ["2021-01-22", "2022-05-01", "2024-06-30", "2024-07-01", "2025-01-10", "2025-07-20", "2026-01-05", "2026-08-13"];
    const picked = pickCopies(days.map(snap), LAW);
    expect(picked.map((p) => dayOf(p.snapshot.timestamp))).toEqual(["2021-01-22", "2024-06-30", "2024-07-01", "2025-07-20", "2026-08-13"]);
    expect(picked.map((p) => p.picks)).toEqual([["oldest"], ["last-before-law"], ["first-after-law"], ["middle"], ["newest"]]);
  });

  it("never picks more than five, whatever the number of copies", () => {
    const days = Array.from({ length: 40 }, (_, i) => `20${20 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-15`);
    expect(pickCopies(days.map(snap), LAW).length).toBeLessThanOrEqual(5);
  });

  it("has no middle copy when only two copies come after the law", () => {
    const picked = pickCopies(["2023-01-01", "2024-08-01", "2025-08-01"].map(snap), LAW);
    expect(picked.flatMap((p) => p.picks)).not.toContain("middle");
  });
});

describe("verdictOf", () => {
  const c = (date: string, mark: "present" | "not present" | "could not read") => ({ date, timestamp: `${date.replace(/-/g, "")}000000`, mark });

  it("present before the law and in the newest copy", () => {
    const v = verdictOf([c("2023-01-01", "present"), c("2026-08-01", "present")], LAW);
    expect(v).toEqual({ firstSeen: "2023-01-01", lastSeen: "2026-08-01", thereBeforeLaw: "yes", newestCopy: "present", removedInLaterCopy: false });
  });

  it("removed in a later copy: present, then not present", () => {
    const v = verdictOf([c("2023-01-01", "present"), c("2025-01-01", "present"), c("2026-08-01", "not present")], LAW);
    expect(v.removedInLaterCopy).toBe(true);
    expect(v.lastSeen).toBe("2025-01-01");
    expect(v.newestCopy).toBe("not present");
  });

  it("an unreadable copy is never counted as removed or as there", () => {
    const v = verdictOf([c("2023-01-01", "could not read"), c("2025-01-01", "present"), c("2026-08-01", "could not read")], LAW);
    expect(v).toEqual({ firstSeen: "2025-01-01", lastSeen: "2025-01-01", thereBeforeLaw: "no copy before the law", newestCopy: "could not read", removedInLaterCopy: false });
  });

  it("not there before the law, then appears", () => {
    const v = verdictOf([c("2023-01-01", "not present"), c("2025-01-01", "present")], LAW);
    expect(v.thereBeforeLaw).toBe("no");
    expect(v.removedInLaterCopy).toBe(false);
  });

  it("no copies at all", () => {
    expect(verdictOf([], LAW)).toEqual({ firstSeen: null, lastSeen: null, thereBeforeLaw: "no copy before the law", newestCopy: "no copy", removedInLaterCopy: false });
  });
});
