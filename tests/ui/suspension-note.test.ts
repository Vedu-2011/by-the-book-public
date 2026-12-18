// "Written vs. real" note under a school's clear defiance finding: the state's own 2025–26 count, raw only.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { translator } from "@/lib/ui/i18n";
import enMessages from "@/messages/en.json";
import esMessages from "@/messages/es.json";

vi.mock("server-only", () => ({}));

const FIXTURE = path.join(process.cwd(), "tests/ui/fixtures/suspension");
// No "bad school" labels and no causal claims, in either language.
const BANNED = /illegal|violat|broke the law|bad school|worst|too many|because of (the|this) handbook|ilegal|viola|peor/i;

async function load(root = FIXTURE) {
  vi.stubEnv("BTB_PUBLIC_DATA", root);
  const lib = await import("@/lib/ui/suspension");
  const { SuspensionNote } = await import("@/components/suspension-note");
  const file = lib.loadSuspension();
  const render = (cds: string) =>
    renderToStaticMarkup(createElement(SuspensionNote, { data: lib.suspensionForSchool(file, cds)! }));
  return { lib, file, render };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("suspensionForSchool", () => {
  it("returns the raw count and rate, and 'none' for a hidden count, a missing school or no file", async () => {
    const { lib, file } = await load();
    expect(lib.suspensionForSchool(file, "11111111111111")).toMatchObject({ kind: "count", count: 3, per100: 1.5 });
    expect(lib.suspensionForSchool(file, "22222222222222")).toMatchObject({ kind: "count", count: 0, per100: 0 });
    expect(lib.suspensionForSchool(file, "33333333333333")).toMatchObject({ kind: "none", year: "2025-26" });
    expect(lib.suspensionForSchool(file, "99999999999999")).toMatchObject({ kind: "none", year: "2025-26" });
    // Our own file missing → no note at all, not "no state number" (that would blame the state).
    expect(lib.suspensionForSchool(null, "11111111111111")).toBeNull();
  });

  it("is null (no file, no /method line) when the data files are missing", async () => {
    const { file, lib } = await load(mkdtempSync(path.join(tmpdir(), "btb-empty-")));
    expect(file).toBeNull();
    expect(lib.loadSuspensionSummary()).toBeNull();
  });

  it("reads the /method summary file", async () => {
    const { lib } = await load();
    expect(lib.loadSuspensionSummary()).toMatchObject({ flaggedSchools: 3, reportedAny: 1, reportedNone: 1, noStateNumber: 1 });
  });

  it("rounds the rate to one decimal and never rounds a real suspension down to 0", async () => {
    const { lib } = await load();
    expect(lib.per100Rounded(1.5)).toBe(1.5);
    expect(lib.per100Rounded(0.3741)).toBe(0.4);
    expect(lib.per100Rounded(0)).toBe(0);
    expect(lib.per100Rounded(0.02)).toBeNull();
    expect(lib.schoolYearLabel("2025-26")).toBe("2025–26");
  });
});

describe("SuspensionNote", () => {
  it("says the handbook line, the count, the rate, the source link and the download date (English)", async () => {
    const { render } = await load();
    const html = render("11111111111111");
    expect(html).toContain("This handbook lists suspension for willful defiance.");
    expect(html).toContain("In 2025–26 this school reported 3 defiance-only suspensions (1.5 per 100 students).");
    expect(html).toContain('href="https://example.org/suspension26.txt"');
    expect(html).toContain("downloaded Dec 5, 2026");
    expect(html).toContain("doesn&#x27;t show that the handbook caused any suspension");
    expect(html).not.toMatch(BANNED);
  });

  it("shows a zero as zero, a tiny rate as 'under 0.1', and a missing number as 'no state number found'", async () => {
    const { render } = await load();
    const zero = render("22222222222222");
    expect(zero).toContain("In 2025–26 this school reported 0 defiance-only suspensions.");
    expect(zero).not.toContain("per 100");
    expect(render("44444444444444")).toContain("reported 1 defiance-only suspension (under 0.1 per 100 students)");
    const none = render("33333333333333");
    expect(none).toContain("For 2025–26, no state number found for this school.");
    expect(none).not.toMatch(/\d+ defiance-only/);
    expect(none).not.toContain("state&#x27;s own count"); // no caveat about a count that isn't there
    expect(render("99999999999999")).toContain("no state number found");
  });

  // React's per-request cache (which carries setLang) is not active outside a server render, so the Spanish wording is
  // checked through the Spanish translator here and on /es/school in the browser.
  it("has Spanish wording with the site's es-US number format and no banned words", () => {
    const es = translator("es");
    expect(es.t("suspensionNote.lead")).toBe("Este manual incluye la suspensión por desafío intencional.");
    expect(es.tCount("suspensionNote.reportedRate", 3, { year: "2025–26", rate: es.formatNumber(1.5) })).toBe(
      "En 2025–26, esta escuela reportó 3 suspensiones solo por desafío intencional (1.5 por cada 100 estudiantes).",
    );
    expect(es.t("suspensionNote.noneYear", { year: "2025–26" })).toContain("no encontramos un dato del estado");
    expect(JSON.stringify(esMessages.suspensionNote)).not.toMatch(BANNED);
    expect(Object.keys(esMessages.suspensionNote).sort()).toEqual(Object.keys(enMessages.suspensionNote).sort());
  });
});
