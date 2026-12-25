// "Report a mistake": what is rejected, the daily limit, and that nothing personal is stored.
import { describe, expect, it } from "vitest";
import {
  REPORT_MAX_CHARS,
  REPORTS_PER_DAY_TOTAL,
  hasPersonalData,
  reportStatus,
  reportsKey,
  submitReport,
  type ReportStore,
} from "@/lib/ui/report";

function memoryStore() {
  const counters = new Map<string, number>();
  const lists = new Map<string, string[]>();
  const store: ReportStore = {
    async increment(key) {
      const n = (counters.get(key) ?? 0) + 1;
      counters.set(key, n);
      return n;
    },
    async append(key, value) {
      lists.set(key, [...(lists.get(key) ?? []), value]);
    },
  };
  return { store, counters, lists };
}

const CDS = "99000010100001";
const NOW = new Date("2026-12-01T18:00:00.000Z");

describe("report a mistake", () => {
  it("stores a normal report with only the school, finding, text and time", async () => {
    const { store, lists } = memoryStore();
    const out = await submitReport({ cds: CDS, findingId: "f-1", text: "  This rule was removed\nin the new handbook. " }, "visitor-a", store, NOW);
    expect(out).toEqual({ ok: true });
    expect(reportStatus(out)).toBe(201);
    const saved = (lists.get(reportsKey(NOW)) ?? []).map((s) => JSON.parse(s));
    expect(saved).toEqual([{ cds: CDS, findingId: "f-1", text: "This rule was removed in the new handbook.", at: NOW.toISOString() }]);
    expect(Object.keys(saved[0]).sort()).toEqual(["at", "cds", "findingId", "text"]);
    expect(JSON.stringify(saved)).not.toContain("visitor-a");
  });

  it("rejects empty text", async () => {
    const { store, lists } = memoryStore();
    expect(await submitReport({ cds: CDS, text: "   \n " }, "v", store, NOW)).toEqual({ ok: false, error: "empty" });
    expect(lists.size).toBe(0);
  });

  it("rejects text over 500 characters, and accepts exactly 500", async () => {
    const { store } = memoryStore();
    expect(await submitReport({ cds: CDS, text: "a".repeat(REPORT_MAX_CHARS + 1) }, "v", store, NOW)).toEqual({ ok: false, error: "too_long" });
    expect(await submitReport({ cds: CDS, text: "a".repeat(REPORT_MAX_CHARS) }, "v", store, NOW)).toEqual({ ok: true });
  });

  it("rejects text with an email address or a phone number, and stores nothing", async () => {
    const { store, lists } = memoryStore();
    for (const text of ["write me at someone@example.org", "call 555-123-4567", "call (555) 123 4567 please"]) {
      const out = await submitReport({ cds: CDS, text }, "v", store, NOW);
      expect(out).toEqual({ ok: false, error: "personal" });
      expect(reportStatus(out)).toBe(400);
    }
    expect(lists.size).toBe(0);
    expect(hasPersonalData("Page 12, section 4.3, grades 1-5")).toBe(false);
  });

  it("rejects the 6th report from one visitor in a day, but not another visitor's", async () => {
    const { store, lists } = memoryStore();
    for (let i = 1; i <= 5; i++) {
      expect(await submitReport({ cds: CDS, text: `report ${i}` }, "visitor-a", store, NOW)).toEqual({ ok: true });
    }
    const sixth = await submitReport({ cds: CDS, text: "report 6" }, "visitor-a", store, NOW);
    expect(sixth).toEqual({ ok: false, error: "limit" });
    expect(reportStatus(sixth)).toBe(429);
    expect(await submitReport({ cds: CDS, text: "other" }, "visitor-b", store, NOW)).toEqual({ ok: true });
    expect(lists.get(reportsKey(NOW))).toHaveLength(6);
  });

  it("starts a new count the next day", async () => {
    const { store, counters } = memoryStore();
    for (let i = 0; i < 6; i++) await submitReport({ cds: CDS, text: "x" }, "visitor-a", store, NOW);
    const tomorrow = new Date("2026-12-02T18:00:00.000Z");
    expect(await submitReport({ cds: CDS, text: "x" }, "visitor-a", store, tomorrow)).toEqual({ ok: true });
    expect([...counters.keys()].every((k) => k.startsWith("bythebook:"))).toBe(true);
  });

  it("stops everyone once the daily total is reached", async () => {
    const { store, counters } = memoryStore();
    counters.set("bythebook:report-limit:2026-12-01:all", REPORTS_PER_DAY_TOTAL);
    expect(await submitReport({ cds: CDS, text: "x" }, "new-visitor", store, NOW)).toEqual({ ok: false, error: "limit" });
  });

  it("rejects bad input: wrong school code, extra fields such as a name or email", async () => {
    const { store } = memoryStore();
    expect(await submitReport({ cds: "123", text: "x" }, "v", store, NOW)).toEqual({ ok: false, error: "bad_request" });
    expect(await submitReport({ cds: CDS, text: "x", email: "a@example.org" }, "v", store, NOW)).toEqual({ ok: false, error: "bad_request" });
    expect(await submitReport({ cds: CDS, text: "x", name: "Someone" }, "v", store, NOW)).toEqual({ ok: false, error: "bad_request" });
    expect(await submitReport("not json", "v", store, NOW)).toEqual({ ok: false, error: "bad_request" });
  });

  it("says 'unavailable' instead of crashing when the store is down", async () => {
    const broken: ReportStore = {
      increment: async () => {
        throw new Error("down");
      },
      append: async () => undefined,
    };
    const out = await submitReport({ cds: CDS, text: "x" }, "v", broken, NOW);
    expect(out).toEqual({ ok: false, error: "unavailable" });
    expect(reportStatus(out)).toBe(503);
  });
});
