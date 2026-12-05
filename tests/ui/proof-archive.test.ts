// The home and /story proof is the planner's hand-checked sentence, and it must be the one with saved archive history
// (the /story "copies" step needs it). Real published data, not a fixture.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { SchoolResult } from "@/lib/schema";
import { FEATURED_PROOF_CDS, pickProof } from "@/app/_lib/proof";

describe("featured proof on the live data", () => {
  it("is the featured school's recess-punishment p31 finding, which has an archive timeline", () => {
    const dir = path.join(process.cwd(), "public-data/live/results");
    const featured = JSON.parse(readFileSync(path.join(dir, `${FEATURED_PROOF_CDS}.json`), "utf8")) as SchoolResult;
    const proof = pickProof([featured]);
    expect(proof?.finding.id).toBe(`${FEATURED_PROOF_CDS}:3a281f5099871b09:recess-punishment:p31`);
    const archive = JSON.parse(readFileSync(path.join(process.cwd(), "public-data/archive/index.json"), "utf8")) as { timelines: { publishedFindingIds: string[] }[] };
    expect(archive.timelines.some((t) => t.publishedFindingIds.includes(proof!.finding.id))).toBe(true);
    expect(readdirSync(dir).length).toBeGreaterThan(1000);
  });
});
