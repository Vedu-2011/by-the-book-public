import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyCensus, CENSUS_NOTE, placeKey } from "@/engine/census-join";
import { readStateCensusVerdicts } from "@/pipeline/states/census";
import { buildStateCensusSummary } from "@/scripts/build-state-census";

describe("state-specific census results", () => {
  it("keeps only both-reader confirmations clear, including newly added clear pages", () => {
    const root = mkdtempSync(join(tmpdir(), "state-census-"));
    const data = join(root, "states/mn");
    const bench = join(root, "bench/census/mn");
    mkdirSync(data, { recursive: true });
    mkdirSync(bench, { recursive: true });

    const docs = [
      { url: "https://district-1.test/handbook", textStatus: "ok" },
      { url: "https://district-2.test/handbook", textStatus: "ok" },
      { url: "https://district-3.test/handbook", textStatus: "ok" },
      { url: "https://district-1.test/handbook", textStatus: "ok" },
    ];
    const findings = [1, 2, 3, 4].map((n) => ({
      id: `0000000000000${n}:doc-${n}:mn-recess:p${n}`,
      docId: `doc-${n}`,
      sourceUrl: `https://district-${n === 4 ? 1 : n}.test/handbook`,
      page: n === 4 ? 1 : n,
      ruleId: "mn-recess",
      level: "clear",
      quote: "loss of recess",
    }));
    writeFileSync(join(data, "documents.jsonl"), `${docs.map((row) => JSON.stringify(row)).join("\n")}\n`);
    writeFileSync(join(data, "findings.jsonl"), `${findings.map((row) => JSON.stringify(row)).join("\n")}\n`);
    writeFileSync(join(bench, "to-label.csv"), [
      "id,state,rule,grades,school_year,passage_text,page,handbook link",
      "row-one,MN,mn-recess,PK-12,2026-27,loss of recess,1,https://district-1.test/handbook",
      "row-two,MN,mn-recess,PK-12,2026-27,loss of recess,2,https://district-2.test/handbook",
    ].join("\n"));
    writeFileSync(join(bench, "labels-claude.csv"), "id,answer,words,why\nrow-one,conflict,loss,clear\nrow-two,conflict,loss,clear\n");
    writeFileSync(join(bench, "labels-codex.csv"), "id,answer,words,why\nrow-one,conflict,loss,clear\nrow-two,cannot tell,loss,unclear\n");

    try {
      const verdicts = readStateCensusVerdicts("mn", data, bench);
      expect(verdicts.confirmed).toEqual(new Set([
        placeKey("doc-1", "mn-recess", 1),
        placeKey("doc-4", "mn-recess", 1),
      ]));
      expect(verdicts.unconfirmed).toEqual(new Set([
        placeKey("doc-2", "mn-recess", 2),
        placeKey("doc-3", "mn-recess", 3),
      ]));
      const rowsForCensus: Parameters<typeof applyCensus>[0] = findings.map(({ docId, page, ruleId, level, ...rest }) => ({ docId, page, ruleId, level: level as "clear", ...rest }));
      const applied = applyCensus(rowsForCensus, verdicts);
      expect(applied.findings.map((finding) => finding.level)).toEqual(["clear", "possible", "possible", "clear"]);
      expect(applied.findings[1].note).toBe(CENSUS_NOTE);
      expect(applied.findings[2].note).toBe(CENSUS_NOTE);
      expect(applied).toMatchObject({ confirmed: 2, demoted: 2, noRow: 0 });

      const output = join(root, "public/states/mn");
      mkdirSync(join(output, "results"), { recursive: true });
      writeFileSync(join(output, "schools.json"), JSON.stringify([{ cds: "school" }]));
      writeFileSync(join(output, "index.json"), JSON.stringify({ generatedAt: "2026-12-01T00:00:00.000Z", counts: { handbooksWithConflict: 1 } }));
      const publicDocs = [1, 2, 3, 4].map((n) => ({ id: `doc-${n}`, title: "District Student Handbook 2026-27", url: `https://district-${n === 4 ? 1 : n}.test/handbook`, scope: "district", districtCds: "district", cds: null, schoolYear: "2026-27", textStatus: "ok" }));
      writeFileSync(join(output, "results", "school.json"), JSON.stringify({ cds: "school", docs: publicDocs, findings: applied.findings.filter((finding) => finding.level === "clear") }));
      const summary = buildStateCensusSummary({ state: "mn", stateDataDir: data, benchDir: bench, outputDir: output });
      expect(summary).toMatchObject({
        generatedAt: "2026-12-01T00:00:00.000Z",
        clearFindingsChecked: 3,
        confirmedByBothReaders: 2,
        handbooksWithConfirmedClearFindings: 1,
        publishedClearFindings: 2,
        publishedHandbooksWithClearFindings: 1,
      });

      writeFileSync(join(bench, "labels-codex.csv"), "id,answer,words,why\nrow-two,cannot tell,loss,unclear\n");
      writeFileSync(join(output, "results", "school.json"), JSON.stringify({ cds: "school", docs: publicDocs, findings: [] }));
      const incomplete = buildStateCensusSummary({ state: "mn", stateDataDir: data, benchDir: bench, outputDir: output });
      expect(incomplete).toMatchObject({ clearFindingsChecked: 1, confirmedByBothReaders: 0, publishedClearFindings: 0 });
      expect(JSON.parse(readFileSync(join(output, "census.json"), "utf8"))).toMatchObject({ generatedAt: "2026-12-01T00:00:00.000Z" });

      writeFileSync(join(bench, "labels-codex.csv"), "id,answer,words,why\nrow-one,conflict,loss,clear\nrow-two,cannot tell,loss,unclear\n");
      const originalSet = readFileSync(join(bench, "to-label.csv"), "utf8");
      writeFileSync(join(bench, "to-label.csv"), originalSet.replace("loss of recess,1,https://district-1.test/handbook", "loss-of recess,1,https://district-1.test/handbook"));
      expect(readStateCensusVerdicts("mn", data, bench).confirmed).toEqual(new Set());
      const quoteMismatch = buildStateCensusSummary({ state: "mn", stateDataDir: data, benchDir: bench, outputDir: output });
      expect(quoteMismatch).toMatchObject({ clearFindingsChecked: 1, confirmedByBothReaders: 0 });

      writeFileSync(join(bench, "to-label.csv"), originalSet);
      writeFileSync(join(bench, "labels-codex.csv"), "id,answer,words,why\nrow-one,conflict,loss,clear\nrow-two,cannot tell,loss,unclear\n");
      const unreadableEdition = { id: "doc-newer-unreadable", title: "District Student Handbook 2027-28", url: "https://district-1.test/handbook", scope: "district", districtCds: "district", cds: null, schoolYear: "2027-28", textStatus: "failed" };
      writeFileSync(join(output, "results", "school.json"), JSON.stringify({ cds: "school", docs: [...publicDocs, unreadableEdition], findings: applied.findings.filter((finding) => finding.level === "clear") }));
      const readableEditionWins = buildStateCensusSummary({ state: "mn", stateDataDir: data, benchDir: bench, outputDir: output });
      expect(readableEditionWins).toMatchObject({ handbooksWithConfirmedClearFindings: 1, publishedHandbooksWithClearFindings: 1 });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("published state census summaries", () => {
  it.each([
    ["mn", 17, 14, 9],
    ["ok", 11, 6, 5],
  ] as const)("matches the documented source counts for %s", (state, checked, confirmed, handbooks) => {
    const summary = JSON.parse(readFileSync(`public-data/live/states/${state}/census.json`, "utf8")) as Record<string, unknown>;
    const index = JSON.parse(readFileSync(`public-data/live/states/${state}/index.json`, "utf8")) as { generatedAt: string };
    expect(summary).toMatchObject({
      clearFindingsChecked: checked,
      confirmedByBothReaders: confirmed,
      handbooksWithConfirmedClearFindings: handbooks,
    });
    expect(Date.parse(String(summary.generatedAt))).toBeGreaterThanOrEqual(Date.parse(index.generatedAt));
  });
});
