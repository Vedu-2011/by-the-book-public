// The two blocks that appear only when their data file exists:
//   /method "Compared with the simple ways"   ← public-data/live/baseline.json
//   school + district "What the state's own data shows" ← public-data/live/practice/defiance.json
// Built against small fixture files (tests/ui/fixtures/proof-blocks). With no file, nothing renders.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const FIXTURE = path.join(process.cwd(), "tests/ui/fixtures/proof-blocks");
const BANNED = /illegal|violat|broke the law|caused (?!a suspension)/i;

async function withData(root: string) {
  vi.stubEnv("BTB_PUBLIC_DATA", root);
  return import("@/lib/ui/data");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("baseline.json → Compared with the simple ways", () => {
  it("reads the fixture file and keeps every row", async () => {
    const { loadBaseline } = await withData(FIXTURE);
    const file = loadBaseline();
    expect(file?.search).toHaveLength(1);
    expect(file?.passages).toHaveLength(3);
    expect(file?.handbooks.rows).toHaveLength(2);
  });

  it("is null when the file is missing", async () => {
    const { loadBaseline } = await withData(mkdtempSync(path.join(tmpdir(), "btb-empty-")));
    expect(loadBaseline()).toBeNull();
  });

  it("rejects a file that breaks the shape (a made-up system name)", async () => {
    const { BaselineFileSchema } = await import("@/lib/ui/baseline");
    const bad = {
      generatedAt: "x",
      model: "m",
      search: [],
      handbooks: { n: 0, seed: "s", rows: [] },
    };
    const row = {
      set: "s",
      ruleId: "r",
      n: 1,
      keyName: "k",
      clearCalls: 0,
      clearRight: 0,
      decided: 0,
      quotesNotInText: null,
    };
    expect(
      BaselineFileSchema.safeParse({
        ...bad,
        passages: [{ ...row, system: "magic" }],
      }).success,
    ).toBe(false);
    expect(
      BaselineFileSchema.safeParse({
        ...bad,
        passages: [{ ...row, system: "plain-ai" }],
      }).success,
    ).toBe(true);
  });

  it("shows every row with one plain sentence, including the row where plain AI does better", async () => {
    const { loadBaseline, loadRules } = await withData(FIXTURE);
    const { BaselineCompare } = await import("@/components/baseline-compare");
    const html = renderToStaticMarkup(
      createElement(BaselineCompare, {
        file: loadBaseline(),
        rules: loadRules(),
      }),
    );
    expect(html).toContain("Compared with the simple ways");
    expect(html).toContain(
      "A parent searching for “recess” would open 900 handbooks to find the 76 that appear to conflict.",
    );
    // Plain AI got more clear calls right in the fixture; it is shown as it is.
    expect(html).toContain(
      "Plain AI: 30 of 30 clear calls were right, checked against the Key A answer key. 4 quotes were not word for word in the passage.",
    );
    expect(html).toContain(
      "By the Book: 19 of 20 clear calls were right, checked against the Key A answer key. 0 quotes were not word for word",
    );
    expect(html).toContain("Plain AI, given the law text made no clear calls, checked against the Key A answer key.");
    expect(html).toContain("not measured");
    expect(html).toContain("By the Book found 10 of 10 known sentences.");
    expect(html).toContain("It flagged 2 of 10 handbooks that have none, at $0.05 and 8.3 s per handbook.");
    expect(html).toContain("&lt;$0.01");
    expect((html.match(/<tr class="odd:bg-paper/g) ?? []).length).toBe(6); // 1 search + 3 passages + 2 handbooks
    expect(html).not.toMatch(BANNED);
  });

  it("renders nothing without a file", async () => {
    const { BaselineCompare } = await import("@/components/baseline-compare");
    expect(renderToStaticMarkup(createElement(BaselineCompare, { file: null, rules: [] }))).toBe("");
  });
});

describe("practice/defiance.json → What the state's own data shows", () => {
  it("a school with its own rows gets them, oldest year first", async () => {
    const { loadDefiancePractice } = await withData(FIXTURE);
    const { practiceForSchool } = await import("@/lib/ui/practice");
    const rows = practiceForSchool(loadDefiancePractice(), "11111111111111", "11111110000000");
    expect(rows.map((r) => [r.year, r.defianceOnlySuspensions])).toEqual([
      ["2021-22", 1],
      ["2023-24", 3],
    ]);
  });

  it("a school the state hid shows nothing (not its district's number)", async () => {
    const { loadDefiancePractice } = await withData(FIXTURE);
    const { practiceForSchool } = await import("@/lib/ui/practice");
    expect(practiceForSchool(loadDefiancePractice(), "22222222222222", "22222220000000")).toEqual([]);
  });

  it("a school not in the file falls back to its district; a district matches either code form", async () => {
    const { loadDefiancePractice } = await withData(FIXTURE);
    const { practiceForDistrict, practiceForSchool } = await import("@/lib/ui/practice");
    const file = loadDefiancePractice();
    expect(practiceForSchool(file, "33333330000001", "33333330000000").map((r) => r.name)).toEqual(["Other District"]);
    expect(practiceForDistrict(file, "3333333").map((r) => r.defianceOnlySuspensions)).toEqual([7]);
    expect(practiceForDistrict(file, "9999999")).toEqual([]);
  });

  it("is null / empty when the file is missing", async () => {
    const { loadDefiancePractice } = await withData(mkdtempSync(path.join(tmpdir(), "btb-empty-")));
    const { practiceForSchool } = await import("@/lib/ui/practice");
    expect(loadDefiancePractice()).toBeNull();
    expect(practiceForSchool(null, "11111111111111", "1111111")).toEqual([]);
  });

  it("renders side by side with the state-data line, year and https source links only", async () => {
    const { loadDefiancePractice } = await withData(FIXTURE);
    const { practiceForSchool } = await import("@/lib/ui/practice");
    const { StatePractice } = await import("@/components/state-practice");
    const file = loadDefiancePractice();
    const html = renderToStaticMarkup(
      createElement(StatePractice, {
        file,
        rows: practiceForSchool(file, "11111111111111", "1111111"),
        quote: {
          text: "Willful defiance may lead to suspension.",
          pageLabel: "Page 4",
          docTitle: "Handbook",
        },
      }),
    );
    expect(html).toContain("What the state&#x27;s own data shows");
    expect(html).toContain("State data. It does not show that this handbook caused a suspension.");
    expect(html).toContain("Willful defiance may lead to suspension.");
    expect(html).toContain("School year 2023-24");
    expect(html).toContain("3 suspensions for defiance only");
    expect(html).toContain("1 suspension for defiance only");
    expect(html).toContain('href="https://example.org/susp.txt"');
    expect(html).not.toContain("javascript:");
    expect(html).not.toMatch(/illegal|violat|broke the law/i);
  });

  it("renders nothing when every number is hidden or there is no file", async () => {
    const { StatePractice } = await import("@/components/state-practice");
    const quote = { text: "q", pageLabel: "Page 1", docTitle: "t" };
    expect(renderToStaticMarkup(createElement(StatePractice, { file: null, rows: [], quote }))).toBe("");
  });
});
