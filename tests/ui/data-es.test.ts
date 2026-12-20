// Every English data sentence that /es shows (logic test cases in public-data/live/logic, bench wording, key makers,
// failed trap cases, docs/LOGIC.md's "where it is worse") has a Spanish line, so the Spanish pages don't fall back to
// English. A new sentence with no entry fails here with the exact text to translate.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dataText } from "@/lib/ui/data-es";
import { whereWorse } from "@/lib/ui/logic";
import { gradeEs, logicText } from "@/lib/ui/testcase-es";

const LIVE = path.join(process.cwd(), "public-data/live");
const readJson = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

function walk(node: unknown, visit: (key: string, value: unknown) => void): void {
  if (Array.isArray(node)) node.forEach((child) => walk(child, visit));
  else if (node && typeof node === "object")
    for (const [key, value] of Object.entries(node)) {
      visit(key, value);
      walk(value, visit);
    }
}

function logicLines(): string[] {
  const dir = path.join(LIVE, "logic");
  const lines = new Set<string>();
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    walk(readJson(path.join(dir, file)), (key, value) => {
      if (["whatHappened", "handbookSays", "lawSays", "question"].includes(key) && typeof value === "string") lines.add(value);
      if (key === "assumptions" && Array.isArray(value)) value.forEach((v) => typeof v === "string" && lines.add(v));
    });
  }
  return [...lines];
}

describe("logicText", () => {
  it("keeps English on English pages", () => {
    expect(logicText("A student in grade 3 did not finish a schoolwork assignment.", "en")).toEqual({
      text: "A student in grade 3 did not finish a schoolwork assignment.",
      lang: "en",
    });
  });

  it("rebuilds a test case in Spanish from the same slot words", () => {
    expect(logicText("A student in kindergarten did not finish a schoolwork assignment.", "es").text).toBe(
      "Un estudiante de kínder no terminó una tarea escolar.",
    );
    expect(logicText("The handbook says this may happen: the student is suspended from school.", "es").text).toBe(
      "El manual dice que esto puede pasar: el estudiante es suspendido de la escuela.",
    );
    expect(logicText("105 ILCS 5/27-715(e) does not allow this, and it has no exception for it.", "es").text).toBe(
      "105 ILCS 5/27-715(e) no permite esto, y no tiene ninguna excepción para ello.",
    );
  });

  it("leaves an unknown sentence in English, marked so", () => {
    expect(logicText("Something the templates never wrote.", "es")).toEqual({ text: "Something the templates never wrote.", lang: "en" });
  });

  it("names grades the way the Spanish pages do", () => {
    expect([gradeEs("TK"), gradeEs("kindergarten"), gradeEs("grade 6"), gradeEs("grade six")]).toEqual(["TK", "kínder", "6.º grado", null]);
  });

  it("has Spanish for every test-case line in the live logic files", () => {
    const lines = logicLines();
    expect(lines.length).toBeGreaterThan(10);
    expect(lines.filter((line) => logicText(line, "es").lang !== "es")).toEqual([]);
  });
});

describe("dataText", () => {
  it("has Spanish for the bench wording and every key maker", () => {
    const benches = ["bench.json", "states/il/bench.json", "bench-defiance-suspension.json"].map((f) => readJson(path.join(LIVE, f)));
    const sentences: string[] = [];
    for (const bench of benches)
      walk(bench, (key, value) => {
        if (key === "publicWording" && typeof value === "string") sentences.push(value);
        if (key === "labelers" && value && typeof value === "object") sentences.push(...Object.keys(value));
      });
    expect(sentences.length).toBeGreaterThan(3);
    expect(sentences.filter((s) => dataText(s, "es").lang !== "es")).toEqual([]);
  });

  it("has Spanish for every failed trap case", () => {
    const trap = readJson(path.join(LIVE, "trap.json")) as { results: { passed: boolean; why?: string }[] };
    const whys = trap.results.filter((r) => !r.passed && r.why).map((r) => r.why as string);
    expect(whys.filter((w) => dataText(w, "es").lang !== "es")).toEqual([]);
  });

  it("has Spanish for every 'where it is worse' line in docs/LOGIC.md", () => {
    const lines = whereWorse(readFileSync(path.join(process.cwd(), "docs/LOGIC.md"), "utf8"));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.filter((l) => dataText(l, "es").lang !== "es")).toEqual([]);
  });

  it("keeps English on English pages", () => {
    expect(dataText("Codex (blind)", "en")).toEqual({ text: "Codex (blind)", lang: "en" });
  });
});
