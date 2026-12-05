import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCredits } from "@/lib/ui/credits";

describe("credits parser for /method", () => {
  it("reads sections, names, links and 'used for' from a Markdown table", () => {
    const md = [
      "# Credits",
      "## App",
      "| What | Version | Used for | License |",
      "|---|---|---|---|",
      "| [Next.js](https://nextjs.org) (template) | 16 | The [site](https://x.example) framework | MIT |",
      "| Plain tool | 1 | Tests | MIT |",
      "## AI tools",
      "| What | Used for |",
      "|---|---|",
      "| Claude Code | Wrote code |",
      "## Empty",
      "Nothing here.",
    ].join("\n");
    expect(parseCredits(md)).toEqual([
      {
        title: "App",
        items: [
          { name: "Next.js (template)", url: "https://nextjs.org", usedFor: "The site framework" },
          { name: "Plain tool", url: null, usedFor: "Tests" },
        ],
      },
      { title: "AI tools", items: [{ name: "Claude Code", url: null, usedFor: "Wrote code" }] },
    ]);
  });

  it("reads the real docs/CREDITS.md and finds the main tools", () => {
    const sections = parseCredits(readFileSync(path.resolve(__dirname, "../../docs/CREDITS.md"), "utf8"));
    const names = sections.flatMap((s) => s.items.map((i) => i.name)).join(" | ");
    expect(names).toContain("Next.js");
    expect(names).toContain("MiniSearch");
    expect(names).toContain("Claude Code");
  });
});
