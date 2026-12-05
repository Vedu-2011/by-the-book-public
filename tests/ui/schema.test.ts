import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DocSchema,
  FindingSchema,
  ReadingSchema,
  RuleCardSchema,
  SchoolResultSchema,
  SchoolSchema,
} from "@/lib/schema";

const SAMPLE = path.resolve(__dirname, "../../public-data/sample");
const read = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

const schools = SchoolSchema.array().parse(read(path.join(SAMPLE, "schools.json")));
const resultFiles = readdirSync(path.join(SAMPLE, "results")).filter((f) => f.endsWith(".json"));

describe("sample data matches the contracts", () => {
  it("has 6 made-up schools, each ending in (sample)", () => {
    expect(schools).toHaveLength(6);
    for (const s of schools) expect(s.name.endsWith("(sample)")).toBe(true);
  });

  it("has one results file per school, and each parses", () => {
    expect([...resultFiles].sort()).toEqual(schools.map((s) => `${s.cds}.json`).sort());
    for (const file of resultFiles) {
      const result = SchoolResultSchema.parse(read(path.join(SAMPLE, "results", file)));
      expect(`${result.cds}.json`).toBe(file);
      for (const f of result.findings) {
        expect(f.cds).toBe(result.cds);
        expect(result.docs.some((d) => d.id === f.docId)).toBe(true);
      }
    }
  });

  it("covers every state the site must show", () => {
    const results = resultFiles.map((f) => SchoolResultSchema.parse(read(path.join(SAMPLE, "results", f))));
    const states = new Set(results.map((r) => r.state));
    expect(states).toEqual(new Set(["findings", "none_found", "no_handbook", "unreadable"]));
    const findings = results.flatMap((r) => r.findings);
    expect(findings.some((f) => f.level === "clear" && f.status === "open")).toBe(true);
    expect(findings.some((f) => f.level === "possible")).toBe(true);
    expect(findings.some((f) => f.status === "fixed")).toBe(true);
  });

  it("has a recess-punishment rule card with no invented law text", () => {
    const card = RuleCardSchema.parse(read(path.join(SAMPLE, "rules", "recess-punishment.json")));
    expect(card.id).toBe("recess-punishment");
    expect(card.law.cite).toBe("California Education Code § 49056");
    expect(card.law.textFile).toBe("");
    expect(card.status).toBe("draft");
  });
});

describe("the contracts reject wrong fields", () => {
  const goodSchool = schools[0];

  it("rejects an unknown field", () => {
    expect(() => SchoolSchema.parse({ ...goodSchool, schoolName: "x" })).toThrow();
  });

  it("rejects a missing field", () => {
    const missing: Record<string, unknown> = { ...goodSchool };
    delete missing.district;
    expect(() => SchoolSchema.parse(missing)).toThrow();
  });

  it("rejects a misspelled nested field", () => {
    const result = read(path.join(SAMPLE, "results", `${schools[0].cds}.json`)) as {
      findings: Record<string, unknown>[];
    };
    const finding = result.findings[0];
    const checks = { ...(finding.checks as object), quoteIntext: true };
    expect(() => FindingSchema.parse({ ...finding, checks })).toThrow();
  });

  it("rejects a bad cds and a bad doc id", () => {
    expect(() => SchoolSchema.parse({ ...goodSchool, cds: "123" })).toThrow();
    expect(() =>
      DocSchema.parse({
        id: "not-hex",
        cds: null,
        districtCds: "1",
        scope: "school",
        url: "u",
        title: "",
        schoolYear: null,
        fetchedAt: "2026-11-20",
        kind: "pdf",
        pages: 1,
        textStatus: "ok",
        lang: "en",
      }),
    ).toThrow();
  });

  it("accepts a valid Reading and rejects a wrong verdict", () => {
    const reading = {
      verdict: "conflict",
      quote: "q",
      isPunishment: true,
      gradesNamed: null,
      safetyExceptionOnly: false,
      why: "w",
    };
    expect(ReadingSchema.parse(reading)).toEqual(reading);
    expect(() => ReadingSchema.parse({ ...reading, verdict: "maybe" })).toThrow();
  });
});
