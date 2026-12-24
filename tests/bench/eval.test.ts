// scripts/eval.ts: picks real hidden-test cases without looking at the engine's answer and labels each outcome.
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { classify, pickCases, tally, CLEAN_PER_LAW, CONFLICTS_PER_LAW, type EvalCase } from "@/scripts/eval";

describe("classify", () => {
  it("labels every engine call against the agreed answer", () => {
    expect(classify("conflict", "clear")).toBe("right");
    expect(classify("conflict", "none")).toBe("missed");
    expect(classify("not", "clear")).toBe("false alarm");
    expect(classify("not", "none")).toBe("right");
    expect(classify("conflict", "possible")).toBe("worth a look");
    expect(classify("not", "possible")).toBe("worth a look");
  });
});

describe("pickCases", () => {
  const ids = ["f1", "a1", "b1", "c1", "d1", "e1", "g1"];
  const rows = ids.map((passageId, index) => ({ passageId, page: index + 1, text: `text ${passageId}` }));
  const keyA = new Map([["a1", "conflict"], ["b1", "conflict"], ["c1", "conflict"], ["d1", "conflict"], ["e1", "not"], ["f1", "not"], ["g1", "not"]] as const);
  const keyB = new Map([["a1", "conflict"], ["b1", "not"], ["c1", "conflict"], ["d1", "conflict"], ["e1", "not"], ["f1", "not"], ["g1", "not"]] as const);
  const decisions = { a1: "none", b1: "clear", c1: "clear", d1: "clear", e1: "possible", f1: "none", g1: "clear" } as const;

  it("keeps only passages both keys agree on, sorted by ID, and ignores the engine's answer when picking", () => {
    const { sample, all } = pickCases({ law: "test", frozen: ids, rows, keyA, keyB, decisions });
    expect(all.map((row) => row.passageId)).toEqual(["a1", "c1", "d1", "e1", "f1", "g1"]);
    expect(sample.map((row) => row.passageId)).toEqual(["a1", "c1", "d1", "e1", "f1"].slice(0, CONFLICTS_PER_LAW + CLEAN_PER_LAW));
    expect(sample[0]).toMatchObject({ outcome: "missed", page: 2 });
  });

  it("skips passages with no saved engine call", () => {
    const { all } = pickCases({ law: "test", frozen: ["a1", "zz"], rows, keyA, keyB, decisions });
    expect(all.map((row) => row.passageId)).toEqual(["a1"]);
  });

  it("tallies outcomes without changing the input", () => {
    const cases = [{ outcome: "right" }, { outcome: "right" }, { outcome: "missed" }] as EvalCase[];
    expect(tally(cases)).toEqual({ right: 2, missed: 1, "false alarm": 0, "worth a look": 0 });
    expect(cases).toHaveLength(3);
  });
});

describe("npm run eval on the saved repo data", () => {
  it("prints a 15-case table with no API key", () => {
    const env = { ...process.env, ANTHROPIC_API_KEY: "" };
    const out = execFileSync("npx", ["tsx", "scripts/eval.ts"], { cwd: process.cwd(), encoding: "utf8", env });
    expect(out).toContain("15 real hidden-test passages");
    expect(out.match(/^\| \d+ \|/gm)).toHaveLength(15);
    expect(out).toMatch(/All \d+ hidden passages where both keys agree/);
  }, 60_000);
});

describe("/judges links the eval", () => {
  it("has the link text in English and Spanish and points at docs/EVAL.md", async () => {
    const { readFileSync } = await import("node:fs");
    const page = readFileSync("app/(en)/judges/page.tsx", "utf8");
    expect(page).toContain("by-the-book-public/blob/main/docs/EVAL.md");
    expect(page).toContain('t("judges.moreEval")');
    for (const lang of ["en", "es"]) {
      const messages = JSON.parse(readFileSync(`messages/${lang}.json`, "utf8")) as { judges: Record<string, string> };
      expect(messages.judges.moreEval).toContain("npm run eval");
    }
  });
});
