import { describe, expect, it } from "vitest";
import { staleArtifacts } from "@/scripts/check-live-freshness";

describe("derived live file freshness", () => {
  it("requires exact findings source provenance even when an artifact looks newer", () => {
    const source = "CA:2026-11-29T08:50:27.480Z;IL:2026-11-29T08:50:57.300Z";
    expect(staleArtifacts(source, {
      current: { sourceFindingsGeneratedAt: source },
      older: { sourceFindingsGeneratedAt: "CA:2026-11-29T04:50:22.061Z;IL:2026-11-29T04:50:25.000Z" },
      newerButUnproven: {},
    })).toEqual(["older", "newerButUnproven"]);
  });
});
