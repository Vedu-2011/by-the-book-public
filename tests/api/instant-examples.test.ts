import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  dataSource: vi.fn(),
  loadAllResults: vi.fn(),
  dataVersion: vi.fn(),
  loadRule: vi.fn(),
  getCheckEngine: vi.fn(),
  takeCheckSlot: vi.fn(),
  visitorKey: vi.fn(),
}));

vi.mock("@/lib/ui/data", () => ({
  dataSource: mocks.dataSource,
  loadAllResults: mocks.loadAllResults,
  loadResult: (cds: string) => (mocks.loadAllResults() as { cds: string }[]).find((r) => r.cds === cds) ?? null,
  loadIndex: () => null,
  publicRoot: () => `made-up-data-${mocks.dataVersion()}`,
  loadRule: mocks.loadRule,
}));
vi.mock("@/lib/ui/check-engine", () => ({ getCheckEngine: mocks.getCheckEngine }));
vi.mock("@/lib/ui/kv", () => ({ upstashReportStore: {} }));
vi.mock("@/lib/ui/visitor", () => ({ visitorKey: mocks.visitorKey }));
vi.mock("@/lib/ui/check", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ui/check")>("@/lib/ui/check");
  return { ...actual, takeCheckSlot: mocks.takeCheckSlot };
});

import { POST } from "@/app/api/check/route";
import { RuleCardSchema, SchoolResultSchema, type Finding } from "@/lib/schema";
import type { CheckEngine, CheckEvent } from "@/lib/ui/check";

const rule = RuleCardSchema.parse({
  schemaVersion: 2,
  id: "recess-punishment",
  title: "Recess cannot be denied as punishment",
  status: "on",
  law: {
    cite: "Education Code",
    url: "https://example.org/law",
    textFile: "law.md",
    fetchedAt: "2026-11-26",
  },
  appliesFrom: "2024-25",
  scope: { gradeLow: "K", gradeHigh: "12", charters: true },
  find: { must: ["recess"], near: ["punishment"], window: 45 },
  overrides: [],
  ignore: [],
  question: "Does the handbook withhold recess as punishment?",
  plain: { en: "Schools may not take away recess as punishment.", es: "" },
  whatToDo: { en: "Ask the school to review the handbook.", es: "" },
});

const sourceUrl = "https://example.org/family-handbook.pdf";
const document = {
  id: "0123456789abcdef",
  cds: null,
  districtCds: "external",
  scope: "school",
  url: sourceUrl,
  title: "Family handbook",
  schoolYear: "2026-27",
  fetchedAt: "2026-11-26T22:00:00.000Z",
  kind: "pdf",
  pages: 90,
  textStatus: "ok",
  lang: "en",
};

const finding = (
  id: string,
  status: Finding["status"] = "open",
  level: Finding["level"] = "clear",
  url: string = sourceUrl,
  quote = "A student may miss recess after repeated classroom disruptions.",
): Finding => ({
  id,
  cds: "99000010100001",
  docId: document.id,
  ruleId: rule.id,
  level,
  quote,
  page: 4,
  sourceUrl: url,
  schoolYear: "2026-27",
  checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true },
  humanChecked: false,
  firstSeen: "2026-11-26",
  lastSeen: "2026-11-26",
  status,
});

const publishedResult = SchoolResultSchema.parse({
  cds: "99000010100001",
  state: "findings",
  findings: [finding("open-possible", "open", "possible"), finding("hidden-finding", "hidden")],
  docs: [document],
  checkedAt: "2026-11-26",
});
const duplicatePublishedResult = SchoolResultSchema.parse({
  cds: "99000010100002",
  state: "findings",
  findings: [
    finding("fixed-clear", "fixed", "clear"),
    finding("unrelated-same-id", "open", "clear", "https://other.example.org/other-handbook.pdf"),
    finding("open-second-quote", "open", "clear", sourceUrl, "A student may also lose play time for unfinished classwork."),
  ],
  docs: [document, { ...document, url: "https://other.example.org/other-handbook.pdf" }],
  checkedAt: "2026-11-26",
});

async function postUrl(url: string): Promise<{ response: Response; events: CheckEvent[] }> {
  const response = await POST(
    new Request("http://localhost/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
    }),
  );
  const events = (await response.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as CheckEvent);
  return { response, events };
}

describe("POST /api/check published examples", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.dataSource.mockReturnValue("live");
    mocks.dataVersion.mockReturnValue(expect.getState().currentTestName);
    mocks.loadAllResults.mockReturnValue([publishedResult, duplicatePublishedResult]);
    mocks.loadRule.mockReturnValue(rule);
    mocks.visitorKey.mockReturnValue("fixture-visitor");
    mocks.takeCheckSlot.mockResolvedValue(null);
  });

  it("returns a normalized known URL from published results without engine or quota calls", async () => {
    const { response, events } = await postUrl("https://EXAMPLE.org:443/family-handbook.pdf#page=4");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    expect(events).toEqual([
      { type: "progress", stage: "done" },
      {
        type: "result",
        findings: [
          finding("open-possible", "open", "possible"),
          finding("open-second-quote", "open", "clear", sourceUrl, "A student may also lose play time for unfinished classwork."),
        ],
        pagesRead: 80,
        rules: { [rule.id]: rule },
        scanned: false,
        pageLimit: 80,
        notHandbook: false,
      },
    ]);
    expect(mocks.getCheckEngine).not.toHaveBeenCalled();
    expect(mocks.takeCheckSlot).not.toHaveBeenCalled();
  });

  it("uses the normal engine and consumes one slot for an unknown URL", async () => {
    mocks.loadAllResults.mockReturnValue([]);
    const engine: CheckEngine = vi.fn(async (_input, { onProgress }) => {
      onProgress?.({ stage: "reading", done: 1, total: 1 });
      return { findings: [], pagesRead: 1, costUsd: 0.01, notes: [] };
    });
    mocks.getCheckEngine.mockReturnValue(engine);

    const { response, events } = await postUrl("https://other.example.org/handbook.pdf");

    expect(response.status).toBe(200);
    expect(mocks.getCheckEngine).toHaveBeenCalledOnce();
    expect(mocks.takeCheckSlot).toHaveBeenCalledOnce();
    expect(engine).toHaveBeenCalledOnce();
    expect(events[0]).toEqual({ type: "progress", stage: "reading", done: 1, total: 1 });
    expect(events.at(-1)).toMatchObject({ type: "result", findings: [], pagesRead: 1 });
  });
});
