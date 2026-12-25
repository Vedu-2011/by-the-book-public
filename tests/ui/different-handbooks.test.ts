import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { SchoolResult } from "@/lib/schema";
import { clearDocuments, differentHandbooksFrom } from "@/lib/ui/different-handbooks";
import pairsFile from "@/lib/ui/same-handbook-pairs.json";

const LIVE = path.join(process.cwd(), "public-data", "live");
const DIRS = { CA: "results", IL: "states/il/results", MN: "states/mn/results", OK: "states/ok/results" };

const read = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const results = (dir: string) =>
  readdirSync(path.join(LIVE, dir))
    .filter((f) => f.endsWith(".json"))
    .map((f) => read<SchoolResult>(path.join(LIVE, dir, f)));

describe("different handbooks behind the headline", () => {
  const clear = clearDocuments(Object.fromEntries(Object.entries(DIRS).map(([st, dir]) => [st, results(dir)])));
  const headline = ["index.json", "states/il/index.json", "states/mn/index.json", "states/ok/index.json"]
    .map((f) => read<{ counts: { handbooksWithConflict: number } }>(path.join(LIVE, f)).counts.handbooksWithConflict)
    .reduce((a, b) => a + b, 0);

  it("counts the published documents down to different handbooks", () => {
    expect(differentHandbooksFrom(headline, pairsFile, clear)).toEqual({
      documents: 120,
      handbooks: 111,
      repeats: 9,
      sameEdition: 3,
      olderYear: 6,
    });
  });

  it("uses each document in one pair only, so no repeat is taken out twice", () => {
    const ids = pairsFile.pairs.flatMap((p) => [p.counted, p.repeat]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(pairsFile.pairs.every((p) => ["same_edition", "older_year"].includes(p.kind))).toBe(true);
  });

  it("says nothing when the documents changed after they were compared", () => {
    expect(differentHandbooksFrom(headline + 1, pairsFile, clear)).toBeNull();
    expect(differentHandbooksFrom(headline, pairsFile, new Set())).toBeNull();
  });

  it("says nothing when one document was swapped for another and the count stayed the same", () => {
    const paired = new Set(pairsFile.pairs.flatMap((p) => [`${p.state}:${p.counted}`, `${p.state}:${p.repeat}`]));
    const [gone] = [...clear].filter((id) => !paired.has(id));
    const swapped = new Set([...clear].filter((id) => id !== gone).concat("CA:made-up"));
    expect(swapped.size).toBe(clear.size);
    expect(differentHandbooksFrom(headline, pairsFile, swapped)).toBeNull();
  });
});
