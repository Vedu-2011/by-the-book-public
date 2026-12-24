// The /check logic box lists what the handbook "does not say". It must never list a slot whose words it quotes
// two lines above (a passage can hold two rules: one leaves a slot out, the other states it).
import { describe, expect, it } from "vitest";
import { logicEventFromCheck, savedChecks, slotsNeverStated, slotsStatedInPart } from "@/engine/check/logic";

describe("logic box: what the handbook does not say", () => {
  it("drops a slot that another rule in the same passage states", () => {
    const byRule = [{ slots: ["grades", "condition"] }, { slots: ["grades", "force", "reason"] }];
    const facts = [{ slot: "force" }, { slot: "consequence" }];
    expect(slotsNeverStated(byRule, facts)).toEqual(["grades", "condition", "reason"]);
    // the gap is still told, in its own line: one rule here does not say it
    expect(slotsStatedInPart(byRule, facts)).toEqual(["force"]);
  });

  it("keeps every slot when nothing is quoted, and lists each once", () => {
    expect(slotsNeverStated([{ slots: ["grades"] }, { slots: ["grades", "force"] }], [])).toEqual(["grades", "force"]);
  });

  it("no published check quotes a slot and also says the handbook does not say it", () => {
    const checks = savedChecks("public-data/live/logic");
    expect(checks.length).toBeGreaterThan(250);
    let hadOverlapBefore = 0;
    for (const check of checks) {
      const event = logicEventFromCheck(check, "");
      const quoted = new Set(event.facts.map((f) => f.slot));
      expect(event.notStated.filter((slot) => quoted.has(slot as never)), check.findingId).toEqual([]);
      const leftOut = new Set(check.notStated.flatMap((n) => n.slots));
      // nothing is lost: every slot a rule leaves out is in one list or the other
      expect(new Set([...event.notStated, ...(event.notStatedInPart ?? [])])).toEqual(leftOut);
      if (check.notStated.some((n) => n.slots.some((slot) => quoted.has(slot as never)))) hadOverlapBefore += 1;
    }
    // the saved files themselves still carry the per-rule lists; this is the case the fix is for
    expect(hadOverlapBefore).toBeGreaterThan(0);
  });
});
