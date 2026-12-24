// /es/method shows the credits list in Spanish: every section title and "used for" line in docs/CREDITS.md
// needs a line in lib/ui/credits-es.ts. Add one when you add a credit (it shows in English until you do).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCredits } from "@/lib/ui/credits";
import { CREDITS_ES } from "@/lib/ui/credits-es";

const sections = parseCredits(readFileSync("docs/CREDITS.md", "utf8"));

describe("Spanish credits (/es/method)", () => {
  it("has Spanish for every section title", () => {
    expect(sections.map((s) => s.title).filter((title) => !CREDITS_ES[title])).toEqual([]);
  });

  it('has Spanish for every "used for" line', () => {
    const lines = sections.flatMap((s) => s.items.map((item) => item.usedFor)).filter(Boolean);
    expect(lines.filter((line) => !CREDITS_ES[line])).toEqual([]);
  });
});
