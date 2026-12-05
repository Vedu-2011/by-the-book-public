import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SchoolResultSchema } from "@/lib/schema";
import { keepShortEnding } from "@/lib/ui/i18n";
import { isOfficialLawUrl, lawBlocks } from "@/lib/ui/law-text";
import { schoolStatus } from "@/lib/ui/school-status";

const RESULTS = path.resolve(__dirname, "../../public-data/sample/results");

describe("school status", () => {
  it("gives each sample school a status, covering every kind", () => {
    const statuses = readdirSync(RESULTS).map((f) =>
      schoolStatus(SchoolResultSchema.parse(JSON.parse(readFileSync(path.join(RESULTS, f), "utf8")))),
    );
    expect(new Set(statuses)).toEqual(new Set(["clear", "possible", "none_found", "no_handbook", "unreadable", "fixed"]));
    expect(schoolStatus(null)).toBe("not_checked");
  });
});

describe("law text", () => {
  it("splits a saved law file into headings and paragraphs", () => {
    const file = "# Education Code 49056\nSource: https://example.org\n\n(a) First line\ncontinues here.\n\n## (b)\n\n(b) Second.";
    expect(lawBlocks(file)).toEqual([
      { kind: "heading", text: "Education Code 49056" },
      { kind: "paragraph", text: "Source: https://example.org" },
      { kind: "paragraph", text: "(a) First line continues here." },
      { kind: "heading", text: "(b)" },
      { kind: "paragraph", text: "(b) Second." },
    ]);
  });

  it("only calls the state's own site official", () => {
    expect(isOfficialLawUrl("https://leginfo.legislature.ca.gov/faces/codes.xhtml")).toBe(true);
    expect(isOfficialLawUrl("https://codes.findlaw.com/ca/education-code/edc-sect-49056/")).toBe(false);
    expect(isOfficialLawUrl("not a url")).toBe(false);
  });
});

describe("keepShortEnding", () => {
  it("joins a short last word to the word before it, and leaves longer endings alone", () => {
    expect(keepShortEnding("Payson CUSD 1")).toBe("Payson CUSD 1");
    expect(keepShortEnding("Quincy SD 172")).toBe("Quincy SD 172");
    expect(keepShortEnding("Los Angeles Unified")).toBe("Los Angeles Unified");
  });
});
