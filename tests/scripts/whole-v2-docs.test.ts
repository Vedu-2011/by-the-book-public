// The round-3 paragraph in each Devpost draft must match what public-data/live/whole-v2.json says (job 081b).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOCS, END, resultLine, roundThreeParagraph, START, withLine, withParagraph } from "@/scripts/whole-v2-docs";
import { WholeV2FileSchema } from "@/lib/ui/whole-v2";
import type { PoolFile } from "@/scripts/whole-v2-pool";

const file = WholeV2FileSchema.parse(JSON.parse(readFileSync("public-data/live/whole-v2.json", "utf8")));
const pool = JSON.parse(readFileSync("data/bench/whole-handbook-v2/pool-rate.json", "utf8")) as PoolFile;

describe("round-3 Devpost paragraph", () => {
  it.each(DOCS)("%s matches the published file", (doc) => {
    const text = readFileSync(doc, "utf8");
    expect(withParagraph(text, roundThreeParagraph(file, pool))).toBe(text);
  });

  it.each(DOCS)("%s has the result line above the team line, matching the published file", (doc) => {
    const text = readFileSync(doc, "utf8");
    expect(withLine(text, resultLine(file))).toBe(text);
    expect(text.indexOf(resultLine(file))).toBeLessThan(text.indexOf("**Team:**"));
  });

  it("the result line gives both sides: flags right and conflicts found", () => {
    const { byTheBook: b, plainAi: p } = file.keys.find((k) => k.key === "agreed")!;
    const line = resultLine(file);
    for (const s of [`${b.precision.right} of ${b.precision.of}`, `${p.precision.right} of ${p.precision.of}`, `${p.recall.right} of ${p.recall.of}`]) expect(line).toContain(s);
    expect(line).toContain(`By the Book's ${b.recall.right}`);
    expect(() => resultLine({ ...file, keys: [] })).toThrow();
  });

  it("says plainly when the handbook difference is not significant and keeps the wording rule", () => {
    const p = roundThreeParagraph(file, pool);
    const agreed = file.keys.find((k) => k.key === "agreed")!;
    if (agreed.mcnemar.handbooks.p >= file.alpha) expect(p).toContain("not significant");
    expect(p).not.toMatch(/illegal|violat|broke the law/i);
  });

  it("refuses a draft without markers", () => {
    expect(() => withParagraph("no markers", "x")).toThrow(/markers/);
    expect(withParagraph(`a\n${START}\nold\n${END}\nb`, "new")).toBe(`a\n${START}\nnew\n${END}\nb`);
  });
});
