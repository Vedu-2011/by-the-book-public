import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sampleTargeted, type TargetedOptions } from "@/scripts/sample-targeted";
import { passageIdFor } from "@/engine/bench";

const school = {
  cds: "99000000000001", name: "Maple Sample School", district: "Maple Sample District",
  districtCds: "99000000000000", county: "Sample", city: "Sample", gradeLow: "K", gradeHigh: "12",
  charter: false, website: null, lat: null, lng: null,
};
const doc = (id: string, schoolYear: string | null, pages: number) => ({
  id, cds: school.cds, districtCds: school.districtCds, scope: "school", url: `https://maple.example.org/${id}.pdf`,
  title: `Maple Student Handbook ${schoolYear ?? "undated"}`, schoolYear, fetchedAt: "2026-11-25T00:00:00.000Z",
  kind: "pdf", pages, textStatus: "ok", lang: "en",
});
const pagesFor = (docId: string, count: number) => Array.from({ length: count }, (_, i) => ({
  docId,
  page: i + 1,
  text: i === 0
    ? "Maple Student Handbook. School rules and discipline."
    : `Students must pay a required fee for activity ${i}. A suspension may follow disruption for rule ${i}. The activity fee is listed in the handbook.`,
}));

let dataDir: string;
let firstRoot: string;
let secondRoot: string;

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "btb-targeted-data-"));
  firstRoot = await mkdtemp(join(tmpdir(), "btb-targeted-out-"));
  secondRoot = await mkdtemp(join(tmpdir(), "btb-targeted-repeat-"));
  await mkdir(join(dataDir, "text"), { recursive: true });
  await writeFile(join(dataDir, "schools.json"), JSON.stringify([school]));
  const current = doc("0123456789abcdef", "2025-26", 201);
  const old = doc("fedcba9876543210", "2012-13", 5);
  const unknown = doc("abcdef0123456789", null, 5);
  await writeFile(join(dataDir, "documents.jsonl"), [current, old, unknown].map((row) => JSON.stringify(row)).join("\n") + "\n");
  await writeFile(join(dataDir, "text", `${current.id}.jsonl`), pagesFor(current.id, 201).map((row) => JSON.stringify(row)).join("\n") + "\n");
  await writeFile(join(dataDir, "text", `${old.id}.jsonl`), pagesFor(old.id, 5).map((row) => JSON.stringify(row)).join("\n") + "\n");
  await writeFile(join(dataDir, "text", `${unknown.id}.jsonl`), pagesFor(unknown.id, 5).map((row) => JSON.stringify(row)).join("\n") + "\n");
});

afterEach(async () => {
  await Promise.all([dataDir, firstRoot, secondRoot].map((path) => rm(path, { recursive: true, force: true })));
});

function parseCsv(source: string): string[][] {
  return source.trim().split("\n").slice(1).map((line) => JSON.parse(`[${line}]`) as string[]);
}

describe("targeted bench sampler", () => {
  it("creates deterministic 60/100 blind sets with half consequence-weighted and only applicable handbook years", async () => {
    const options = { dataDir, count: 160, devCount: 60, seeds: { "defiance-suspension": 41, "pupil-fees": 42 } } as const;
    const first = await sampleTargeted({ ...options, benchRoot: firstRoot, replay: false });
    const second = await sampleTargeted({ ...options, benchRoot: secondRoot, replay: false });
    expect(first.map(({ selected, consequenceMatches, targetedGroup, random, dev, frozen, candidates }) => ({ selected, consequenceMatches, targetedGroup, random, dev, frozen, candidates }))).toEqual([
      { selected: 160, consequenceMatches: 80, targetedGroup: 80, random: 80, dev: 60, frozen: 100, candidates: 200 },
      { selected: 160, consequenceMatches: 80, targetedGroup: 80, random: 80, dev: 60, frozen: 100, candidates: 200 },
    ]);
    expect(second.map(({ selected, consequenceMatches, targetedGroup, random, dev, frozen, candidates }) => ({ selected, consequenceMatches, targetedGroup, random, dev, frozen, candidates }))).toEqual(first.map(({ selected, consequenceMatches, targetedGroup, random, dev, frozen, candidates }) => ({ selected, consequenceMatches, targetedGroup, random, dev, frozen, candidates })));
    for (const folder of ["defiance2", "pupil2"]) {
      const csv = await readFile(join(firstRoot, folder, "to-label.csv"), "utf8");
      expect(csv).toBe(await readFile(join(secondRoot, folder, "to-label.csv"), "utf8"));
      const rows = parseCsv(csv);
      expect(rows).toHaveLength(160);
      expect(new Set(rows.map(([id]) => id)).size).toBe(160);
      expect(rows.every((row) => row[4] === "" && row[5] === "" && row[6] === "")).toBe(true);
      expect(rows.slice(0, 80).every((row) => folder === "defiance2"
        ? /\b(?:defiance|disrupt\w*|suspend\w*)\b/i.test(row[3])
        : /\bmust\s+pay\b|\brequired\s+fees?\b|\bwill\s+not\s+be\s+allowed\b|\bwithheld\b/i.test(row[3]))).toBe(true);
      const split = JSON.parse(await readFile(join(firstRoot, folder, "split.json"), "utf8")) as { dev: string[]; frozen: string[] };
      expect(split.dev).toHaveLength(60);
      expect(split.frozen).toHaveLength(100);
      expect(new Set([...split.dev, ...split.frozen]).size).toBe(160);
    }
  });

  it("fails clearly when the corpus cannot supply the required weighted sample", async () => {
    await expect(sampleTargeted({ dataDir, benchRoot: firstRoot, ruleIds: ["pupil-fees"], count: 500, devCount: 60, replay: false }))
      .rejects.toThrow(/need 500 unique passages/);
  });

  it("replays only selected passages with saved answers and saves no missing-answer predictions", async () => {
    const options: TargetedOptions = { dataDir, benchRoot: firstRoot, ruleIds: ["defiance-suspension"], count: 8, devCount: 3, seeds: { "defiance-suspension": 7 } };
    await sampleTargeted({ ...options, replay: false });
    const row = parseCsv(await readFile(join(firstRoot, "defiance2", "to-label.csv"), "utf8"))[0];
    const [passageId, docId, pageText, text] = row;
    const page = Number(pageText);
    const passage = { docId, page, text };
    expect(passageIdFor(passage, "defiance-suspension")).toBe(passageId);
    const key = `${docId}:${page}:defiance-suspension:${passageId}`;
    const recordings = join(dataDir, "recordings");
    await mkdir(recordings, { recursive: true });
    await writeFile(join(recordings, `${encodeURIComponent(key)}.json`), JSON.stringify({
      reading: { verdict: "unclear", quote: "", isPunishment: false, gradesNamed: null, safetyExceptionOnly: false, why: "Recorded fixture answer." },
    }));

    const [result] = await sampleTargeted({ ...options, replay: true });
    expect(result.replay).toEqual({ savedAnswers: 1, skippedNoAnswer: 7, predictionsSaved: 1 });
    const predictions = (await readFile(join(dataDir, "bench-predictions.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line) as { passageId: string; prediction: string });
    expect(predictions).toEqual([{ passageId, docId, page, ruleId: "defiance-suspension", prediction: "none" }]);
  });
});
