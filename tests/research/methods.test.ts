// docs/METHODS.md quotes totals; they must equal the released files, and the PDF must be in the manifest.
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadManifest, loadValidation } from "@/lib/ui/research";

const md = readFileSync(path.join(process.cwd(), "docs", "METHODS.md"), "utf8");
const fmt = (n: number) => n.toLocaleString("en-US");

describe("docs/METHODS.md", () => {
  it("states the same totals as the manifest", () => {
    const s = loadManifest().states;
    const sum = (k: "findings" | "clear" | "possible" | "panelRows" | "schoolsRead") => s.reduce((a, x) => a + x[k], 0);
    expect(md).toContain(`${fmt(sum("findings"))} findings (${fmt(sum("clear"))} clear, ${fmt(sum("possible"))} possible)`);
    expect(md).toContain(`${fmt(sum("panelRows"))} school-by-law rows`);
    expect(md).toContain(`${fmt(sum("schoolsRead"))} schools`);
    for (const x of s) expect(md).toContain(`| ${x.name} | ${x.dataDate} | ${x.findings} | ${x.clear} | ${x.possible} |`);
  });

  it("states the same reader agreement as validation.json", () => {
    const c = loadValidation().censusReaders[0]!;
    expect(md).toContain(`${c.agree} (${Math.round(c.agreeRate * 100)}%) | ${c.kappa.toFixed(2)}`);
  });

  it("has a PDF listed in the manifest with the right size", () => {
    const pdf = loadManifest().extras.find((e) => e.file === "methods.pdf");
    expect(pdf).toBeDefined();
    expect(statSync(path.join(process.cwd(), "public-data", "research", "methods.pdf")).size).toBe(pdf!.bytes);
  });

  it("never says a school broke the law", () => {
    expect(md).not.toMatch(/illegal|violat/i);
  });
});
