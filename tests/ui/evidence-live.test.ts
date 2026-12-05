// The real page pictures (public/evidence, Codex's evidence job) pass the schema and reach the home proof and the cards.
import { describe, expect, it } from "vitest";
import { loadEvidence } from "@/lib/ui/data";
import { evidenceFor } from "@/lib/ui/evidence";

describe("page pictures on next", () => {
  it("the index parses and Capri p.31 has its picture with a mark", () => {
    const index = loadEvidence();
    expect(index).not.toBeNull();
    expect(index!.rows.length).toBeGreaterThan(100);
    const capri = evidenceFor(index, "43693936046536:3a281f5099871b09:recess-punishment:p31");
    expect(capri.length).toBeGreaterThan(0);
    expect(capri[0].boxes.length).toBeGreaterThan(0);
    expect(capri[0].image).toMatch(/^\/evidence\/[0-9a-f]+\.webp$/);
  });
});
