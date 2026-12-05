// Illinois's own accuracy test: the score sheet is published beside its data, the index follows it, /method shows it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const IL = path.join(process.cwd(), "public-data/live/states/il");

describe("Illinois accuracy test (public-data/live/states/il/bench.json)", () => {
  it("is published for il-recess, and the Illinois index's benchmarked follows its gate", () => {
    const bench = JSON.parse(readFileSync(path.join(IL, "bench.json"), "utf8")) as { rule: string; state: string; gate: { passed: boolean }; benchmarked: boolean };
    const index = JSON.parse(readFileSync(path.join(IL, "index.json"), "utf8")) as { benchmarked: boolean };
    expect(bench.rule).toBe("il-recess");
    expect(bench.state).toBe("IL");
    expect(bench.benchmarked).toBe(bench.gate.passed);
    expect(index.benchmarked).toBe(bench.gate.passed);
  });

  it("/method's accuracy block shows Illinois's two AI keys with their hidden-set numbers", async () => {
    const { loadIlBench } = await import("@/lib/ui/state-data");
    const { AccuracyTest } = await import("@/components/accuracy-test");
    const bench = loadIlBench();
    expect(bench).not.toBeNull();
    const html = renderToStaticMarkup(createElement(AccuracyTest, { bench, benchmarked: true }));
    expect(html).toContain("Tested on 80 hidden passages against 2 independent AI answer keys; the keys decided 75 and 76 of them.");
    expect(html).toContain("AI answer key 1");
    expect(html).toContain("AI answer key 2");
  });
});

describe("Spanish card text (titleEs, plain.es, whatToDo.es)", () => {
  it("the recess cards and defiance have real Spanish text in usted form, using 'parece estar en conflicto'", async () => {
    const { loadRules } = await import("@/lib/ui/data");
    for (const id of ["recess-punishment", "il-recess", "defiance-suspension"]) {
      const card = loadRules().find((r) => r.id === id);
      expect(card?.titleEs, id).toBeTruthy();
      expect(card?.plain.es, id).toBeTruthy();
      expect(card?.whatToDo.es, id).toMatch(/^Pida /);
      expect(card?.whatToDo.es, id).toContain("parece estar en conflicto");
      expect(`${card?.titleEs} ${card?.plain.es} ${card?.whatToDo.es}`, id).not.toMatch(/\b(tú|pide|ilegal|viola)\b/i);
    }
  });
  it("cardText picks the Spanish title on /es and keeps English (lang en) when there is none", async () => {
    const { cardText } = await import("@/lib/ui/i18n");
    expect(cardText({ en: "Title", es: "Título" }, "es")).toEqual({ text: "Título", lang: "es" });
    expect(cardText({ en: "Title", es: undefined }, "es").text).toBe("Title");
  });
});
