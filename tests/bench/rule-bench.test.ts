// One rule's bench (Card 2): the sampler draws only that card's passages with a chosen dev/hidden split and blank
// labels; the engine can read just those passages; bench.ts scores every bench/<dir>/labels-*.csv key for that rule.
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Doc, School } from "@/lib/schema";
import { sampleForLabels } from "@/scripts/sample-for-labels";
import { runRuleBench } from "@/scripts/bench";
import { runEngine } from "@/scripts/run-engine";

const RULE = "defiance-suspension";
const school = { cds: "99000000000001", name: "Maple Sample School", district: "Maple Sample District", districtCds: "99000000000000", county: "Sample", city: "Sample", gradeLow: "K", gradeHigh: "8", charter: false, website: null, lat: null, lng: null } satisfies School;
const doc = (id: string, schoolYear: string): Doc => ({ id, cds: school.cds, districtCds: school.districtCds, scope: "school", url: `https://maple.example.org/${id}.pdf`, title: `Maple Student Handbook ${schoolYear}`, schoolYear, fetchedAt: "2026-11-25T00:00:00.000Z", kind: "pdf", pages: 6, textStatus: "ok", lang: "en" });
const current = doc("0123456789abcdef", "2025-26");
const old = doc("fedcba9876543210", "2022-23"); // before the law applies (2024-25): never sampled for this rule
const defiancePage = (n: number) => `Rule ${n}. A student may receive a suspension for willful defiance or disruption of school activities, number ${n}.`;
const recessPage = "Students who repeatedly disrupt class will sit out at recess.";

let dataDir: string;
let benchDir: string;
beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "btb-rule-bench-data-"));
  benchDir = await mkdtemp(join(tmpdir(), "btb-rule-bench-out-"));
  await mkdir(join(dataDir, "text"), { recursive: true });
  await writeFile(join(dataDir, "schools.json"), JSON.stringify([school]));
  await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(current)}\n${JSON.stringify(old)}\n`);
  for (const d of [current, old]) {
    const pages = [{ page: 1, text: "Student handbook" }, ...[2, 3, 4, 5].map((page) => ({ page, text: defiancePage(page) })), { page: 6, text: recessPage }];
    await writeFile(join(dataDir, "text", `${d.id}.jsonl`), pages.map((p) => JSON.stringify(p)).join("\n") + "\n");
  }
});
afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
  await rm(benchDir, { recursive: true, force: true });
});

describe("Card 2 bench sample", () => {
  it("draws only this rule's passages from files the law applies to, with blank labels and the chosen split", async () => {
    const sampled = await sampleForLabels({ dataDir, outputPath: join(benchDir, "to-label.csv"), ruleId: RULE, count: 4, devCount: 1, seed: 7 });
    expect(sampled).toMatchObject({ selected: 4, dev: 1, frozen: 3 });
    const csv = await readFile(join(benchDir, "to-label.csv"), "utf8");
    expect(csv).not.toContain(old.id);
    expect(csv).not.toContain("sit out at recess");
    expect(csv.trim().split("\n").slice(1).every((line) => line.endsWith(',"","",""'))).toBe(true); // builders don't label
    const split = JSON.parse(await readFile(join(benchDir, "split.json"), "utf8"));
    expect([split.dev.length, split.frozen.length]).toEqual([1, 3]);
    await expect(sampleForLabels({ dataDir, outputPath: join(benchDir, "x.csv"), ruleId: "no-such-rule", count: 1 })).rejects.toThrow(/No rule card/);
  });

  it("the engine reads only the sampled passages, and the bench scores each labels-*.csv key", async () => {
    await sampleForLabels({ dataDir, outputPath: join(benchDir, "to-label.csv"), ruleId: RULE, count: 4, devCount: 1, seed: 7 });
    const rows = (await readFile(join(benchDir, "to-label.csv"), "utf8")).trim().split("\n").slice(1).map((line) => JSON.parse(`[${line}]`) as string[]);
    const ids = rows.map((row) => row[0]);
    // Replay with no saved answers: every passage is "unclear"; no network, no cost.
    await runEngine({ dataDir, mode: "replay", cardIds: [RULE], passageIds: ids.slice(0, 2), recordingsDir: join(dataDir, "recordings") });
    const predictions = (await readFile(join(dataDir, "bench-predictions.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line) as { passageId: string });
    expect(new Set(predictions.map((p) => p.passageId))).toEqual(new Set(ids.slice(0, 2)));

    const empty = await runRuleBench({ ruleId: RULE, benchDir, dataDir });
    expect(empty.missing).toHaveLength(2);
    expect(empty.report.gate).toMatchObject({ passed: false });
    expect(empty.report.gate.reason).toContain("0 of 2 AI answer keys");
    expect(empty.report.sampleCoverage.dev.sampled + empty.report.sampleCoverage.frozen.sampled).toBe(4);
    expect(empty.report.sampleCoverage.dev.missingDecision + empty.report.sampleCoverage.frozen.missingDecision).toBe(2);
    expect(empty.report.sampleCoverage.dev.scored + empty.report.sampleCoverage.frozen.scored).toBe(2);

    await runEngine({ dataDir, mode: "replay", cardIds: [RULE], passageIds: ids, recordingsDir: join(dataDir, "recordings") });
    const key = (label: string) => `passageId,label,labeler,date\n${ids.map((id) => `${id},${label},test key,2026-11-26`).join("\n")}\n`;
    await writeFile(join(benchDir, "labels-planner.csv"), key("not"));
    await writeFile(join(benchDir, "labels-codex.csv"), key("conflict"));
    const { report, missing } = await runRuleBench({ ruleId: RULE, benchDir, dataDir });
    expect(missing).toHaveLength(0);
    expect(report.sampleCoverage.dev.scored + report.sampleCoverage.frozen.scored).toBe(4);
    expect(report.sampleCoverage.dev.missingDecision + report.sampleCoverage.frozen.missingDecision).toBe(0);
    expect(report.keys.map((k) => [k.id, k.kind, k.labeled])).toEqual([["codex", "ai", 4], ["planner", "ai", 4]]);
    expect(report.scores.planner.frozen.decided).toBe(3);
    expect(report.gate.passed).toBe(false); // too few decided passages, and no clear answers at all

    // A practice-set key file (labels-dev-<x>.csv) joins key <x>; it is not a third key with no hidden labels.
    const split = JSON.parse(await readFile(join(benchDir, "split.json"), "utf8")) as { dev: string[]; frozen: string[] };
    await writeFile(join(benchDir, "labels-codex.csv"), `passageId,label,labeler,date\n${split.frozen.map((id) => `${id},conflict,test key,2026-11-26`).join("\n")}\n`);
    await writeFile(join(benchDir, "labels-dev-codex.csv"), `passageId,label,labeler,date\n${split.dev.map((id) => `${id},not,test key,2026-11-27`).join("\n")}\n`);
    const merged = await runRuleBench({ ruleId: RULE, benchDir, dataDir });
    expect(merged.report.keys.map((k) => [k.id, k.labeled])).toEqual([["codex", 4], ["planner", 4]]);
    expect(merged.report.scores.codex.dev.decided).toBe(1);
    expect(merged.report.scores.codex.frozen.decided).toBe(3);

    // --out writes the score sheet to a chosen file (a state's public folder), with "benchmarked" = gate passed.
    const out = join(dataDir, "state-public", "bench.json");
    await mkdir(join(dataDir, "state-public"), { recursive: true });
    await runRuleBench({ ruleId: RULE, benchDir, dataDir, outPath: out });
    const sheet = JSON.parse(await readFile(out, "utf8")) as { rule: string; benchmarked: boolean; gate: { passed: boolean } };
    expect(sheet.rule).toBe(RULE);
    expect(sheet.benchmarked).toBe(sheet.gate.passed);
  });
});
