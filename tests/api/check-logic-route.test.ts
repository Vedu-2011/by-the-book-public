import { beforeEach, describe, expect, it, vi } from "vitest";

// POST /api/check passes the page's "logic" opt-in to the engine and streams the logic events (no network, no AI).
const mocks = vi.hoisted(() => ({ getCheckEngine: vi.fn(), takeCheckSlot: vi.fn(), visitorKey: vi.fn() }));
vi.mock("@/lib/ui/data", () => ({ dataSource: () => "sample", loadAllResults: () => [], loadRule: () => null }));
vi.mock("@/lib/ui/check-engine", () => ({ getCheckEngine: mocks.getCheckEngine }));
vi.mock("@/lib/ui/kv", () => ({ upstashReportStore: {} }));
vi.mock("@/lib/ui/visitor", () => ({ visitorKey: mocks.visitorKey }));
vi.mock("@/lib/ui/check", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ui/check")>("@/lib/ui/check");
  return { ...actual, takeCheckSlot: mocks.takeCheckSlot };
});

import { POST } from "@/app/api/check/route";
import type { CheckEngine, LogicEvent } from "@/lib/ui/check";

const logicEvent = { type: "logic", source: "live", quote: "q" } as unknown as LogicEvent;
const seen: Array<boolean | undefined> = [];
const engine: CheckEngine = async (_input, opts) => {
  seen.push(opts.logic);
  if (opts.logic) opts.onLogic?.(logicEvent);
  return { findings: [], pagesRead: 1, costUsd: 0, notes: [], ...(opts.logic ? { logic: { events: [logicEvent], summary: { type: "logic-summary", passages: 1, checked: 1, costUsd: 0, z3: "ran", note: null } } } : {}) };
};

async function types(body: unknown) {
  const res = await POST(new Request("https://x.test/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  const text = await res.text();
  return text.trim().split("\n").map((l) => (JSON.parse(l) as { type: string }).type);
}

describe("POST /api/check and the logic opt-in", () => {
  beforeEach(() => {
    seen.length = 0;
    mocks.getCheckEngine.mockReturnValue(engine);
    mocks.takeCheckSlot.mockResolvedValue(null);
    mocks.visitorKey.mockReturnValue("v");
  });
  it("logic: true reaches the engine and the stream gets the logic events", async () => {
    expect(await types({ url: "https://example.org/h.pdf", logic: true })).toEqual(["result", "logic", "logic-summary"]);
    expect(seen).toEqual([true]);
  });
  it("without it, the engine is told no and the stream is as before", async () => {
    expect(await types({ url: "https://example.org/h.pdf" })).toEqual(["result"]);
    expect(seen).toEqual([false]);
  });
});
