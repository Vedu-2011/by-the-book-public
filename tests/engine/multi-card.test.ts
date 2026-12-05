// One read of a passage answers every card whose prefilter picked it; saved answers stay per card.
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RuleCardSchema, type Reading } from "@/lib/schema";
import { promptVersion, readPassageForCards, type MessageClient } from "@/engine/reader";
import { passagePlan } from "@/scripts/run-engine";

const load = (id: string) => RuleCardSchema.parse(JSON.parse(readFileSync(join(__dirname, `../../engine/cards/${id}.json`), "utf8")));
const recess = load("recess-punishment");
const defiance = load("defiance-suspension");
const reading = (quote: string): Reading => ({ verdict: "conflict", quote, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "test" });
const text = "Willful defiance at recess leads to loss of recess and may lead to suspension from school for repeated behavior.";

function fakeClient(log: string[]): MessageClient {
  return {
    messages: {
      countTokens: async () => ({ input_tokens: 200 }),
      create: async (input) => {
        const prompt = input.messages[0].content;
        log.push(prompt);
        const answer = prompt.includes("QUESTION ")
          ? { answers: { "recess-punishment": reading(text), "defiance-suspension": reading(text) } }
          : reading(text);
        return { content: [{ type: "text", text: JSON.stringify(answer) }], usage: { input_tokens: 200, output_tokens: 80 }, stop_reason: "end_turn" };
      },
    },
  };
}

describe("passagePlan", () => {
  it("cards that pick the same passage share it; a card-only passage stays single", () => {
    const page = { docId: "0123456789abcdef", page: 3, text: `${text}\nPhones must stay in backpacks during class time.\nRepeated misbehavior results in loss of recess for one day.` };
    const plan = passagePlan(page, [recess, defiance]);
    const shared = plan.filter((p) => p.cards.length === 2);
    expect(shared.length).toBeGreaterThan(0);
    expect(shared[0].cards.map((c) => c.id)).toEqual(["recess-punishment", "defiance-suspension"]);
    // Every recess passage is exactly what the recess card alone would pick (saved recess answers stay valid).
    const recessOnly = passagePlan(page, [recess]).map((p) => p.passage.text);
    expect(plan.filter((p) => p.cards.some((c) => c.id === recess.id)).map((p) => p.passage.text)).toEqual(recessOnly);
  });
});

describe("readPassageForCards", () => {
  const keys = new Map([["recess-punishment", "k-recess"], ["defiance-suspension", "k-defiance"]]);

  it("asks both cards in ONE call, saves per card, and never pays twice", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "btb-multi-"));
    const recordingsDir = join(dataDir, "recordings");
    try {
      const log: string[] = [];
      const opts = { mode: "live" as const, dataDir, recordingsDir, budgetUsd: 1, client: fakeClient(log) };
      const first = await readPassageForCards([recess, defiance], keys, text, opts);
      expect(log).toHaveLength(1);
      expect(log[0]).toContain("QUESTION recess-punishment");
      expect(log[0]).toContain("QUESTION defiance-suspension");
      expect(first.get("recess-punishment")?.verdict).toBe("conflict");
      const saved = JSON.parse(await readFile(join(recordingsDir, "k-defiance.json"), "utf8"));
      expect(saved).toMatchObject({ prompt: promptVersion(defiance), askedWith: ["recess-punishment", "defiance-suspension"] });
      await readPassageForCards([recess, defiance], keys, text, opts);
      expect(log).toHaveLength(1);
      const ledger = (await readFile(join(dataDir, "ai-ledger.jsonl"), "utf8")).trim().split("\n");
      expect(ledger).toHaveLength(1);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("a card already answered is skipped; one card left uses the plain one-card prompt", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "btb-multi2-"));
    const recordingsDir = join(dataDir, "recordings");
    try {
      const log: string[] = [];
      const opts = { mode: "live" as const, dataDir, recordingsDir, budgetUsd: 1, client: fakeClient(log) };
      await readPassageForCards([recess], keys, text, opts);
      await readPassageForCards([recess, defiance], keys, text, opts);
      expect(log).toHaveLength(2);
      expect(log.every((prompt) => !prompt.includes("QUESTION "))).toBe(true);
      expect(log[1]).toContain(defiance.question);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("replay mode reads each card's saved answer and makes no call", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "btb-multi3-"));
    const recordingsDir = join(dataDir, "recordings");
    try {
      const log: string[] = [];
      await readPassageForCards([recess, defiance], keys, text, { mode: "live", dataDir, recordingsDir, budgetUsd: 1, client: fakeClient(log) });
      const replay = await readPassageForCards([recess, defiance], keys, text, { mode: "replay", recordingsDir });
      expect(log).toHaveLength(1);
      expect([...replay.values()].map((r) => r.verdict)).toEqual(["conflict", "conflict"]);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});
