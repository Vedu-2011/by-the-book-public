// lib/ui/data.ts: sample vs live data, and the banner for each case.
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { bannerFor } from "@/lib/ui/banner";
import { districtCode, districtHref } from "@/lib/ui/district";
import { SchoolSchema } from "@/lib/schema";
import {
  dataSource,
  loadDistrictIds,
  loadDistrictSchools,
  loadCoverage,
  loadIndex,
  loadLawText,
  loadRule,
  loadSchool,
  loadSchools,
  readOptional,
  siteBanner,
} from "@/lib/ui/data";

const SAMPLE = path.resolve(__dirname, "../../public-data/sample");

const liveSchool = {
  cds: "99000020200001",
  name: "Live Test Elementary (sample)",
  district: "Test Unified (sample)",
  districtCds: "9900002",
  county: "Sample County",
  city: "Testville",
  gradeLow: "K",
  gradeHigh: "5",
  charter: false,
  website: null,
  lat: null,
  lng: null,
};

function index(benchmarked: boolean) {
  return {
    dataDate: "2026-12-01",
    generatedAt: "2026-12-01T10:00:00.000Z",
    benchmarked,
    aiSpendUsd: 0.5,
    counts: { schools: 1, handbooksRead: 0, handbooksWithConflict: 0, handbooksFixed: 0 },
  };
}

let root: string;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "btb-data-"));
  cpSync(SAMPLE, path.join(root, "public-data", "sample"), { recursive: true });
  mkdirSync(path.join(root, "public-data", "live", "results"), { recursive: true });
  writeFileSync(path.join(root, "public-data", "live", "schools.json"), JSON.stringify([liveSchool]));
  mkdirSync(path.join(root, "engine"), { recursive: true });
  process.env.BTB_PUBLIC_DATA = path.join(root, "public-data");
  process.env.BTB_ENGINE_DIR = path.join(root, "engine");
});

afterEach(() => {
  delete process.env.BTB_PUBLIC_DATA;
  delete process.env.BTB_ENGINE_DIR;
  rmSync(root, { recursive: true, force: true });
});

const writeIndex = (value: unknown) =>
  writeFileSync(path.join(root, "public-data", "live", "index.json"), JSON.stringify(value));

describe("which data the site shows", () => {
  it("applies each requested schema to one cached file's raw JSON", () => {
    const file = path.join(root, "public-data", "live", "schema-cache.json");
    writeFileSync(file, JSON.stringify({ gate: { passed: true }, keys: ["k1"] }));
    const gateSchema = z.object({ gate: z.object({ passed: z.boolean() }) });
    const fullSchema = z.object({ gate: z.object({ passed: z.boolean() }), keys: z.array(z.string()) });

    expect(readOptional(file, gateSchema)).toEqual({ gate: { passed: true } });
    expect(readOptional(file, fullSchema)).toEqual({ gate: { passed: true }, keys: ["k1"] });
  });

  it("uses sample data with the sample banner when there is no live index.json", () => {
    expect(dataSource()).toBe("sample");
    expect(siteBanner()).toBe("sample");
    expect(loadIndex()).toBeNull();
    expect(loadSchools()).toHaveLength(6);
    expect(loadSchool(liveSchool.cds)).toBeNull();
  });

  it("uses live data with the 'still being checked' banner while benchmarked is false", () => {
    writeIndex(index(false));
    expect(dataSource()).toBe("live");
    expect(siteBanner()).toBe("unchecked");
    expect(loadSchools().map((s) => s.cds)).toEqual([liveSchool.cds]);
    expect(loadSchool(liveSchool.cds)?.name).toBe(liveSchool.name);
  });

  it("uses live data with no banner once benchmarked is true", () => {
    writeIndex(index(true));
    expect(dataSource()).toBe("live");
    expect(siteBanner()).toBeNull();
    expect(loadIndex()?.aiSpendUsd).toBe(0.5);
  });

  it("treats a live index.json that breaks its contract as not checked yet", () => {
    writeIndex({ ...index(true), benchmarkd: true });
    expect(dataSource()).toBe("live");
    expect(loadIndex()).toBeNull();
    expect(siteBanner()).toBe("unchecked");
  });

  it("bannerFor covers every case", () => {
    expect(bannerFor("sample", null)).toBe("sample");
    expect(bannerFor("live", null)).toBe("unchecked");
    expect(bannerFor("live", index(false))).toBe("unchecked");
    expect(bannerFor("live", index(true))).toBeNull();
  });

  it("reads coverage.json only for live data", () => {
    const coverage = {
      generatedAt: "2026-12-01T10:00:00.000Z",
      counties: [
        { county: "Sample", tried: 2, withCandidate: 1, readableSchool: 1, readableDistrict: 0, scanned: 0, none: 1, blocked: 0 },
      ],
    };
    writeFileSync(path.join(root, "public-data", "live", "coverage.json"), JSON.stringify(coverage));
    expect(loadCoverage()).toBeNull();
    writeIndex(index(false));
    expect(loadCoverage()?.counties[0].tried).toBe(2);
  });
});

describe("rule cards and law text", () => {
  it("falls back to the sample card, then prefers engine/cards and its saved law text", () => {
    const sample = loadRule("recess-punishment");
    expect(sample).not.toBeNull();
    expect(loadLawText(sample!)).toBeNull();

    mkdirSync(path.join(root, "engine", "cards"), { recursive: true });
    mkdirSync(path.join(root, "engine", "laws"), { recursive: true });
    const card = {
      ...sample!,
      status: "on",
      law: { ...sample!.law, textFile: "engine/laws/edc-test.md", fetchedAt: "2026-11-26" },
    };
    writeFileSync(path.join(root, "engine", "cards", "recess-punishment.json"), JSON.stringify(card));
    writeFileSync(path.join(root, "engine", "laws", "edc-test.md"), "Made-up law text for a test.");

    const live = loadRule("recess-punishment");
    expect(live?.status).toBe("on");
    expect(loadLawText(live!)).toBe("Made-up law text for a test.");
  });

  it("never reads a law file outside engine/laws, or a card with an odd id", () => {
    const sample = loadRule("recess-punishment")!;
    const sneaky = { ...sample, law: { ...sample.law, textFile: "../../package.json" } };
    expect(loadLawText(sneaky)).toBeNull();
    expect(loadRule("../secrets")).toBeNull();
  });
});

describe("district codes (7 digits in sample data, 14 in the live school file)", () => {
  it("turns both forms into the one 7-digit code and URL", () => {
    expect(districtCode("0110017")).toBe("0110017");
    expect(districtCode("01100170000000")).toBe("0110017");
    expect(districtCode("01100170106906")).toBeNull(); // a school code, not a district
    expect(districtCode("external")).toBeNull();
    expect(districtCode("123")).toBeNull();
    expect(districtHref("01100170000000")).toBe("/district/0110017");
    expect(districtHref("0110017")).toBe("/district/0110017");
  });

  it("the school schema takes both forms and nothing else", () => {
    expect(() => SchoolSchema.parse({ ...liveSchool, districtCds: "99000020000000" })).not.toThrow();
    expect(() => SchoolSchema.parse({ ...liveSchool, districtCds: "9900002" })).not.toThrow();
    expect(() => SchoolSchema.parse({ ...liveSchool, districtCds: "99000020200001" })).toThrow();
  });

  it("finds a live district's schools by either form, and lists it once", () => {
    const second = { ...liveSchool, cds: "99000020200002", name: "Second Live (sample)" };
    const live = [liveSchool, second].map((s) => ({ ...s, districtCds: "99000020000000" }));
    writeFileSync(path.join(root, "public-data", "live", "schools.json"), JSON.stringify(live));
    writeIndex(index(false));
    expect(loadDistrictIds()).toEqual(["9900002"]);
    expect(loadDistrictSchools("9900002").map((s) => s.cds)).toEqual([liveSchool.cds, second.cds]);
    expect(loadDistrictSchools("99000020000000")).toHaveLength(2);
    expect(loadDistrictSchools("99000020200001")).toEqual([]);
  });
});
