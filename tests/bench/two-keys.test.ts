// scripts/bench.ts --two-keys: scores the engine against each answer key separately, keeps "unclear" out of right and
// wrong, ranks disagreements, and sets benchmarked only when the human-key gate passes.
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { clearCallsBothDecided, clearCallsGate, disagreements, isBlindLabeler, keyAgreement, parseKeyCsv, passesBadge, passesGate, PUBLIC_WORDING, runTwoKeyBench, scoreKey, type KeyLabel, type Level } from "@/scripts/bench";

const ids = ["a", "b", "c", "d", "e", "f"];
const levels = new Map<string, Level>([["a", "clear"], ["b", "clear"], ["c", "possible"], ["d", "none"], ["e", "none"], ["f", "clear"]]);
const key = new Map<string, KeyLabel>([["a", "conflict"], ["b", "not"], ["c", "conflict"], ["d", "conflict"], ["e", "not"], ["f", "unclear"]]);

describe("scoreKey", () => {
  it("scores clear and clear-or-possible, and leaves unclear out of right and wrong", () => {
    const s = scoreKey(ids, key, levels);
    expect(s).toMatchObject({ labeled: 6, decided: 5, unclear: 1, conflicts: 3 });
    expect(s.clear).toEqual({ predicted: 2, truePositive: 1, precision: 0.5, recall: 1 / 3 });
    expect(s.clearOrPossible).toEqual({ predicted: 3, truePositive: 2, precision: 2 / 3, recall: 2 / 3 });
    expect(s.matrix.clear.unclear).toBe(1); // reported, not counted
  });

  it("skips unlabeled passages and fails loudly when a decision is missing", () => {
    expect(scoreKey(["a", "zz"], key, levels).labeled).toBe(1);
    expect(() => scoreKey(["a"], key, new Map())).toThrow(/No engine decision/);
  });

  it("gives n/a (null) when nothing was predicted", () => {
    expect(scoreKey(["d", "e"], key, levels).clear.precision).toBeNull();
  });
});

describe("disagreements and the gate", () => {
  const rows = ids.map((passageId, i) => ({ passageId, docId: "doc", page: i + 1, text: `text ${passageId}`, label: "", labeler: "", date: "" }));

  it("lists disagreements worst first: false clear, missed conflict, false possible, conflict only possible; never unclear", () => {
    const list = disagreements(rows, key, levels);
    expect(list.map((d) => [d.passageId, d.level, d.label])).toEqual([
      ["b", "clear", "not"],
      ["d", "none", "conflict"],
      ["c", "possible", "conflict"],
    ]);
    expect(list.some((d) => d.label === "unclear")).toBe(false);
  });

  it("passes only at ≥ 90% clear precision on ≥ 20 decided passages", () => {
    const base = scoreKey(ids, key, levels);
    expect(passesGate({ ...base, decided: 34, clear: { ...base.clear, precision: 8 / 9 } }).passed).toBe(false);
    expect(passesGate({ ...base, decided: 34, clear: { ...base.clear, precision: 0.9 } }).passed).toBe(true);
    expect(passesGate({ ...base, decided: 19, clear: { ...base.clear, precision: 1 } })).toMatchObject({ passed: false, reason: expect.stringMatching(/only 19/) });
    expect(passesGate({ ...base, decided: 25, clear: { ...base.clear, precision: null } }).passed).toBe(false);
  });

  it("counts how often the keys agree, and conflict-vs-not splits", () => {
    const other = new Map<string, KeyLabel>([["a", "conflict"], ["b", "unclear"], ["c", "not"]]);
    expect(keyAgreement(key, other)).toEqual({ bothLabeled: 3, agree: 1, conflictVsNot: 1 });
  });

  it("reads either key file shape and rejects unknown labels", () => {
    expect(parseKeyCsv('passageId,label,labeler,date\na,conflict,"x, y",2026-11-25\nb,,,\n')).toEqual(new Map([["a", "conflict"]]));
    expect(() => parseKeyCsv("passageId,label\na,yes\n")).toThrow(/Invalid label/);
  });
});

describe("blind labelers", () => {
  it("reads 'not blind' in any case", () => {
    expect(isBlindLabeler("planner (Claude Opus 5.5, blind)")).toBe(true);
    expect(isBlindLabeler("planner (relabelled; not blind)")).toBe(false);
    expect(isBlindLabeler("planner (relabelled; NOT  Blind)")).toBe(false);
    expect(isBlindLabeler("Vedhanth")).toBe(false);
  });
});

describe("runTwoKeyBench on the real files", () => {
  it("matches the planner's agreement count and writes bench.json + benchmarked only with --write", async () => {
    const root = path.resolve(__dirname, "../..");
    const dir = mkdtempSync(path.join(tmpdir(), "btb-bench-"));
    const live = path.join(dir, "live");
    mkdirSync(live);
    for (const f of ["to-label.csv", "labels-planner.csv", "split.json"]) copyFileSync(path.join(root, "bench", f), path.join(dir, f));
    copyFileSync(path.join(root, "public-data/live/index.json"), path.join(live, "index.json"));
    // Made-up engine decisions: every passage "clear".
    const all = readFileSync(path.join(dir, "to-label.csv"), "utf8").split("\n").slice(1).filter(Boolean).map((l) => l.slice(1, 17));
    writeFileSync(path.join(dir, "p.jsonl"), all.map((passageId) => JSON.stringify({ passageId, docId: "d", page: 1, ruleId: "recess-punishment", prediction: "clear" })).join("\n"));
    // dataDir = the empty temp folder: no documents, so nothing is skipped and no Codex key exists.
    const opts = { labelsPath: path.join(dir, "to-label.csv"), predictionsPath: path.join(dir, "p.jsonl"), publicDir: live, dataDir: dir, now: new Date("2026-11-26T03:00:00Z") };

    const dry = await runTwoKeyBench(opts);
    expect(dry.report.keyAgreement.humanPlanner).toEqual({ bothLabeled: 41, agree: 32, conflictVsNot: 0 });
    expect(dry.report.skipped).toEqual([]);
    expect(dry.report.scores.planner.all.labeled).toBe(150);
    expect(dry.report.benchmarked).toBe(false);
    // The badge needs a second AI key on the hidden set; without labels-codex.csv it can't pass.
    expect(dry.report.scores.human.frozen.decided).toBe(0);
    expect(dry.report.gate.reason).toMatch(/AI key 2 is not labelled yet/);
    expect(dry.report.publicWording).toBeNull();
    const indexBefore = readFileSync(path.join(live, "index.json"), "utf8");

    await runTwoKeyBench({ ...opts, write: true });
    const bench = JSON.parse(readFileSync(path.join(live, "bench.json"), "utf8"));
    expect(bench).toMatchObject({ rule: "recess-punishment", date: "2026-11-25", passages: 150, benchmarked: false });
    expect(bench.keys.map((k: { id: string; kind: string }) => [k.id, k.kind])).toEqual([["human", "person"], ["planner", "ai"]]);
    const plannerKey = bench.keys[1] as { labelers: Record<string, number>; blind: boolean };
    expect(Object.values(plannerKey.labelers).reduce((a, b) => a + b, 0)).toBe(150);
    expect(plannerKey.blind).toBe(Object.keys(plannerKey.labelers).every((l) => !/not blind/.test(l)));
    expect(JSON.stringify(bench)).not.toMatch(/"text"/); // no passage text in the public file
    const indexAfter = JSON.parse(readFileSync(path.join(live, "index.json"), "utf8"));
    expect(indexAfter.benchmarked).toBe(false);
    expect({ ...indexAfter, benchmarked: undefined }).toEqual({ ...JSON.parse(indexBefore), benchmarked: undefined });
  });
});

describe("the tested badge (docs/BIG-PLAN.md)", () => {
  const good = { ...scoreKey(ids, key, levels), decided: 80, clear: { predicted: 20, truePositive: 19, precision: 0.95, recall: 0.7 } };
  const person = { ...good, decided: 28, clear: { predicted: 7, truePositive: 6, precision: 6 / 7, recall: 0.5 } };

  it("needs ≥ 90% on the hidden set against BOTH AI keys and ≥ 85% on the person's labels", () => {
    expect(passesBadge({ person, aiFrozen: [good, good], clearCalls: 19 }).passed).toBe(true);
    expect(passesBadge({ person, aiFrozen: [good, null], clearCalls: 19 })).toMatchObject({ passed: false, reason: expect.stringMatching(/AI key 2 is not labelled/) });
    expect(passesBadge({ person, aiFrozen: [good, { ...good, clear: { ...good.clear, precision: 0.89 } }], clearCalls: 19 }).passed).toBe(false);
    expect(passesBadge({ person: { ...person, clear: { ...person.clear, precision: 0.84 } }, aiFrozen: [good, good], clearCalls: 19 }).passed).toBe(false);
  });

  it("also needs ≥ 10 clear calls on the hidden set that both AI keys decided (1 of 1 = 100% is not enough)", () => {
    expect(passesBadge({ person, aiFrozen: [good, good], clearCalls: 9 })).toMatchObject({ passed: false, reason: expect.stringMatching(/only 9 clear calls/) });
    expect(passesBadge({ person, aiFrozen: [good, good], clearCalls: 10 }).passed).toBe(true);
  });

  it("counts a clear call only when every AI key decided it (conflict or not)", () => {
    const lv = new Map<string, Level>([["a", "clear"], ["b", "clear"], ["c", "clear"], ["d", "possible"]]);
    const k1 = new Map<string, KeyLabel>([["a", "conflict"], ["b", "not"], ["c", "unclear"], ["d", "conflict"]]);
    const k2 = new Map<string, KeyLabel>([["a", "conflict"], ["b", "conflict"], ["d", "conflict"]]);
    expect(clearCallsBothDecided(["a", "b", "c", "d"], [k1, k2], lv)).toBe(2);
    expect(clearCallsGate(2)).toMatchObject({ passed: false });
  });

  it("public wording never calls an AI key human", () => {
    expect(PUBLIC_WORDING).toMatch(/two AI answer keys/);
    expect(PUBLIC_WORDING).not.toMatch(/human|independent/i);
  });
});

describe("third key and skipped documents", () => {
  it("adds labels-codex.csv as a third AI key and reports passages from skipped documents separately", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "btb-bench3-"));
    const live = path.join(dir, "live");
    mkdirSync(live);
    mkdirSync(path.join(dir, "raw"));
    const root = path.resolve(__dirname, "../..");
    copyFileSync(path.join(root, "public-data/live/index.json"), path.join(live, "index.json"));
    const header = "passageId,docId,page,text,label,labeler,date";
    const row = (id: string, doc: string, label: string, who: string) => `${id},${doc},1,"text ${id}",${label},${who},2026-11-25`;
    writeFileSync(path.join(dir, "to-label.csv"), [header, row("p1", "aaaaaaaaaaaaaaaa", "conflict", "Vedhanth"), row("p2", "bbbbbbbbbbbbbbbb", "conflict", "Vedhanth")].join("\n"));
    writeFileSync(path.join(dir, "labels-planner.csv"), [header, row("p1", "aaaaaaaaaaaaaaaa", "conflict", "planner (blind)"), row("p2", "bbbbbbbbbbbbbbbb", "conflict", "planner (blind)")].join("\n"));
    writeFileSync(path.join(dir, "labels-codex.csv"), [header, row("p1", "aaaaaaaaaaaaaaaa", "conflict", "codex (blind)"), row("p2", "bbbbbbbbbbbbbbbb", "not", "codex (blind)")].join("\n"));
    writeFileSync(path.join(dir, "split.json"), JSON.stringify({ dev: ["p1"], frozen: ["p2"] }));
    const doc = (id: string, schoolYear: string) => JSON.stringify({ id, cds: null, districtCds: "01000000000000", scope: "district", url: `https://x.org/${id}.pdf`,
      title: "Parent Handbook", schoolYear, fetchedAt: "2026-11-25T00:00:00Z", kind: "pdf", pages: 10, textStatus: "ok", lang: "en" });
    writeFileSync(path.join(dir, "documents.jsonl"), `${doc("aaaaaaaaaaaaaaaa", "2025-26")}\n${doc("bbbbbbbbbbbbbbbb", "2018-19")}\n`);
    writeFileSync(path.join(dir, "p.jsonl"), ["p1", "p2"].map((passageId) => JSON.stringify({ passageId, docId: "d", page: 1, ruleId: "recess-punishment", prediction: passageId === "p1" ? "clear" : "none" })).join("\n"));
    const { report } = await runTwoKeyBench({ labelsPath: path.join(dir, "to-label.csv"), predictionsPath: path.join(dir, "p.jsonl"), publicDir: live, dataDir: dir });
    expect(report.keys.map((k) => k.id)).toEqual(["human", "planner", "codex"]);
    expect(report.keys[2]).toMatchObject({ kind: "ai", blind: true });
    expect(report.skipped).toEqual([{ passageId: "p2", docId: "bbbbbbbbbbbbbbbb", group: "frozen", reason: expect.stringMatching(/old school year/), labels: { human: "conflict", planner: "conflict", codex: "not" } }]);
    // The old-year conflict is not a miss: recall on the person's labels is 1/1, not 1/2.
    expect(report.scores.human.all.clear.recall).toBe(1);
    expect(report.scores.codex?.frozen.labeled).toBe(0);
  });
});
