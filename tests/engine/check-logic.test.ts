import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createCheckDocument } from "@/engine/check";
import { savedChecks, savedLogicEvents, type LogicEvent, type LogicSummaryEvent } from "@/engine/check/logic";
import type { MessageClient } from "@/engine/reader";
import { closeZ3 } from "@/engine/logic/z3check";
import { runCheck, type CheckEngine, type CheckEvent, type CheckStreamEvent } from "@/lib/ui/check";
import type { Finding } from "@/lib/schema";

// The logic check inside /api/check (prompts/logic-3-claude.md step 3). No network: a made-up handbook text and a fake
// AI client that answers by the shape of what it is asked (today's reading, the fact reader, the defender).

const PAGE1 = "2025-26 Student Handbook\nStudents who repeatedly disrupt class will sit out at recess.";
// Page 2 holds an excuse-like line ("except"), so the defender is asked; it finds nothing that changes the answer.
const PAGE2 = "Playground Rules\nStudents play safely at recess, except on rainy days when recess is indoors.";
const QUOTE = "Students who repeatedly disrupt class will sit out at recess.";

function fakeClient(calls: string[]): MessageClient {
  return {
    messages: {
      countTokens: async () => ({ input_tokens: 400 }),
      create: async (req) => {
        const schema = JSON.stringify(req.output_config.format.schema);
        let answer: unknown;
        if (schema.includes('"verdict"')) {
          calls.push("reading");
          answer = { verdict: "conflict", quote: QUOTE, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "Losing recess is a consequence." };
        } else if (schema.includes('"rules"')) {
          calls.push("facts");
          answer = { rules: [{ facts: [
            { slot: "consequence", value: "recess_lost", words: "sit out at recess" },
            { slot: "force", value: "required", words: "will sit out at recess" },
            { slot: "reason", value: "misbehavior", words: "repeatedly disrupt class" },
          ] }] };
        } else {
          calls.push("defender");
          answer = { facts: [] };
        }
        return { content: [{ type: "text", text: JSON.stringify(answer) }], usage: { input_tokens: 400, output_tokens: 60 }, stop_reason: "end_turn" };
      },
    },
  };
}

const dirs: string[] = [];
afterAll(async () => { await closeZ3(); for (const d of dirs) await rm(d, { recursive: true, force: true }); });

async function liveCheck(options: { z3?: boolean } = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), "btb-check-logic-"));
  dirs.push(dataDir);
  const calls: string[] = [];
  const order: string[] = [];
  const checkDocument = createCheckDocument({
    extractPdf: async () => ({ pages: [{ page: 1, text: PAGE1 }, { page: 2, text: PAGE2 }], totalPages: 2 }),
  });
  const result = await checkDocument({ pdfBytes: Buffer.from("%PDF-1.7 made-up") }, {
    mode: "live", dataDir, client: fakeClient(calls), maxCostUsd: 0.05, z3: options.z3,
    onFindings: () => order.push("findings"), onLogic: () => order.push("logic"),
  });
  return { result, calls, order };
}

describe("live check: the logic path on a new handbook", () => {
  it("sends one logic event per clear or possible passage, after today's findings", async () => {
    const { result, calls, order } = await liveCheck();
    expect(result.findings.length).toBe(1);
    expect(order).toEqual(["findings", "logic"]);
    expect(calls).toEqual(["reading", "facts", "defender"]);
    const e = result.logic!.events[0];
    expect(e.source).toBe("live");
    expect(e.quote).toBe(QUOTE);
    expect(e.facts.map((f) => f.words)).toContain("repeatedly disrupt class");
    expect(e.facts.every((f) => PAGE1.includes(f.words))).toBe(true);
    expect(e.cases).toBeGreaterThan(0);
    expect(e.conflictCases).toBeGreaterThan(0);
    expect(["clear", "possible"]).toContain(e.answer);
    expect(e.excuse.asked).toBe(true);
    expect(e.excuse.pagesSearched).toBe(2);
    // Both checkers ran here and agree; each has its own time.
    expect(e.checkers.z3).toBe(e.checkers.typescript);
    expect(e.checkers.ms?.z3).not.toBeNull();
    const s = result.logic!.summary;
    expect(s).toMatchObject({ type: "logic-summary", passages: 1, checked: 1, z3: "ran" });
    expect(s.costUsd).toBeGreaterThan(0);
  }, 30_000);

  it("with Z3 off, says so in plain words and never shows a second answer", async () => {
    const { result } = await liveCheck({ z3: false });
    const e = result.logic!.events[0];
    expect(e.checkers.z3).toBeNull();
    expect(e.checkers.ms?.z3).toBeNull();
    expect(e.checkers.note).toMatch(/Only the TypeScript checker ran here/);
    expect(result.logic!.summary.z3).toBe("not_run");
    expect(result.logic!.summary.note).toMatch(/Only the TypeScript checker ran/);
  }, 30_000);
});

describe("the summary says why a passage got no logic check", () => {
  it("over the 6-passage cap: said as the cap, not as a failure", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "btb-check-logic-"));
    dirs.push(dataDir);
    const pages = Array.from({ length: 7 }, (_, i) => ({ page: i + 1, text: `${i === 0 ? "2025-26 Student Handbook\n" : ""}Section ${i + 1}\n${QUOTE}` }));
    const checkDocument = createCheckDocument({ extractPdf: async () => ({ pages, totalPages: 7 }) });
    const result = await checkDocument({ pdfBytes: Buffer.from("%PDF-1.7 made-up") }, { mode: "live", dataDir, client: fakeClient([]), maxCostUsd: 0.05, z3: false });
    const s = result.logic!.summary;
    expect(s.passages).toBe(result.findings.filter((f) => f.level === "clear" || f.level === "possible").length);
    expect(s.passages).toBeGreaterThan(6);
    expect(s.checked).toBe(6);
    expect(s.note).toContain(`${s.passages - 6} of ${s.passages} passages got no logic check (at most 6 per check).`);
    expect(s.note).not.toMatch(/could not be read|limit was/);
  }, 60_000);
});

describe("the stream: logic events only when the page asks", () => {
  const finding = { ruleId: "recess-punishment", page: 1, quote: QUOTE, level: "clear", status: "open" } as unknown as Finding;
  const logicEvent = { type: "logic", source: "live", quote: QUOTE } as unknown as LogicEvent;
  const summary: LogicSummaryEvent = { type: "logic-summary", passages: 1, checked: 1, costUsd: 0.001, z3: "ran", note: null };
  const engine: CheckEngine = async (_input, opts) => {
    const base = { findings: [finding], pagesRead: 2, costUsd: 0.002, notes: [] };
    opts.onFindings?.(base);
    opts.onLogic?.(logicEvent);
    return { ...base, logic: { events: [logicEvent], summary } };
  };

  it("sends result, then logic, then the summary, once each", async () => {
    const events: CheckStreamEvent[] = [];
    await runCheck({ url: "https://example.org/h.pdf", logic: true }, engine, () => null, (e) => events.push(e));
    expect(events.map((e) => e.type)).toEqual(["result", "logic", "logic-summary"]);
  });

  it("without logic: true, the stream is exactly as before", async () => {
    const events: CheckEvent[] = [];
    await runCheck({ url: "https://example.org/h.pdf" }, engine, () => null, (e) => events.push(e));
    expect(events.map((e) => e.type)).toEqual(["result"]);
  });
});

describe("a published handbook: logic events from its saved check file (no AI)", () => {
  it("rebuilds the event from the saved file", () => {
    const check = savedChecks().find((c) => c.verdict === "clear" && c.solverAgrees && c.testCase);
    expect(check).toBeTruthy();
    const f = { ruleId: check!.cardId, page: check!.page, quote: "q", level: "clear", status: "open" } as unknown as Finding;
    const out = savedLogicEvents(check!.doc.id, [f]);
    const e = out[0] as LogicEvent;
    expect(e).toMatchObject({ type: "logic", source: "saved", answer: "clear", page: check!.page });
    expect(e.cases).toBe(check!.checkerOutput.cases);
    expect(e.checkers).toMatchObject({ typescript: "clear", z3: "clear", ms: null });
    expect(e.checkers.note).toContain(`verify "${check!.findingId}"`);
    expect(out.at(-1)).toMatchObject({ type: "logic-summary", checked: 1, costUsd: 0, z3: "saved" });
  });
  it("says how many passages have no saved file", () => {
    const f = { ruleId: "recess-punishment", page: 999, quote: "q", level: "possible", status: "open" } as unknown as Finding;
    expect(savedLogicEvents("no-such-doc", [f]).at(-1)).toMatchObject({ checked: 0, note: "1 of 1 passages have no saved logic check yet." });
  });
});
