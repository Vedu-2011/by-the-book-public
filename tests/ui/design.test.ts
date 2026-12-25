// Design pass 1: the home proof pick, the law excerpt, the pasted-link search and comma numbers.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isSourceNote, lawExcerpt, pickProof } from "@/app/_lib/proof";
import { looksLikeLink } from "@/components/school-search";
import type { Finding, SchoolResult } from "@/lib/schema";
import { formatNumber, tCount } from "@/lib/ui/i18n";
import { lawBlocks } from "@/lib/ui/law-text";

function finding(over: Partial<Finding>): Finding {
  return {
    id: "f",
    cds: "99000010100001",
    docId: "0123456789abcdef",
    ruleId: "recess-punishment",
    level: "clear",
    quote: "Students may lose recess.",
    page: 3,
    sourceUrl: "https://example.org/handbook.pdf",
    schoolYear: "2025-26",
    checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true },
    humanChecked: false,
    firstSeen: "2026-11-25T00:00:00.000Z",
    lastSeen: "2026-11-25T00:00:00.000Z",
    status: "open",
    ...over,
  };
}

function result(cds: string, findings: Finding[]): SchoolResult {
  return { cds, state: "findings", findings, docs: [], checkedAt: "2026-11-25T00:00:00.000Z" } as SchoolResult;
}

describe("pickProof (home page proof card)", () => {
  it("prefers the featured school", () => {
    const a = result("99000010100001", [finding({ cds: "99000010100001", quote: "A" })]);
    const b = result("99000010100002", [finding({ cds: "99000010100002", quote: "B" })]);
    expect(pickProof([a, b], "99000010100002")?.finding.quote).toBe("B");
  });

  it("skips possible, fixed and link-less findings, then falls back by school code", () => {
    const a = result("99000010100003", [finding({ level: "possible" }), finding({ status: "fixed" })]);
    const b = result("99000010100002", [finding({ sourceUrl: "upload.pdf" })]);
    const c = result("99000010100004", [finding({ quote: "C" })]);
    expect(pickProof([a, b, c], "nope")?.finding.quote).toBe("C");
    expect(pickProof([a, b], "nope")).toBeNull();
  });

  it("shows the featured school's recess sentence even when a defiance finding comes first", () => {
    const a = result("99000010100001", [
      finding({ ruleId: "defiance-suspension", quote: "B= Defiance of authority" }),
      finding({ quote: "Recess A" }),
    ]);
    expect(pickProof([a], "99000010100001")?.finding.quote).toBe("Recess A");
    const onlyDefiance = result("99000010100001", [finding({ ruleId: "defiance-suspension", quote: "D" })]);
    expect(pickProof([onlyDefiance], "99000010100001")?.finding.quote).toBe("D");
  });
});

describe("lawExcerpt", () => {
  const law = readFileSync(path.resolve(__dirname, "../../engine/laws/edc-49056.md"), "utf8");
  const paragraphs = lawBlocks(law)
    .filter((b) => b.kind === "paragraph")
    .map((b) => b.text);

  it("finds the recess-denial paragraph for the recess rule", () => {
    const text = lawExcerpt(paragraphs, "Recess cannot be denied except for immediate safety threats");
    expect(text).toMatch(/shall not be denied recess/);
  });

  it("never picks our own source note, and returns null when nothing matches", () => {
    expect(paragraphs.some(isSourceNote)).toBe(true);
    expect(lawExcerpt(paragraphs, "Bus routes and lunch menus")).toBeNull();
  });
});

describe("pasted handbook links in the school search", () => {
  it("spots links and file names", () => {
    expect(looksLikeLink("https://example.org/handbook")).toBe(true);
    expect(looksLikeLink("www.example.org/x")).toBe(true);
    expect(looksLikeLink("family-handbook.PDF")).toBe(true);
    expect(looksLikeLink("rules.docx")).toBe(true);
  });

  it("leaves school names alone", () => {
    expect(looksLikeLink("Quillmere Elementary")).toBe(false);
    expect(looksLikeLink("St. Quillon's")).toBe(false);
    expect(looksLikeLink("")).toBe(false);
  });
});

describe("numbers with commas", () => {
  it("formats counts", () => {
    expect(formatNumber(1387)).toBe("1,387");
    expect(tCount("home.read", 1387)).toBe("I pulled the text from 1,387 school documents.");
    expect(tCount("home.read", 1)).toBe("I pulled the text from 1 school document.");
  });
});
