// More than one state (prompts/states-ui-claude-b.md), with the TEST-ONLY Illinois fixture (tests/ui/fixtures/illinois.ts):
// made-up Illinois schools, first with the Illinois card still a draft, then with it switched "on".
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { StateCounts } from "@/components/state-counts";
import { isRuleOn, loadDraftCards, loadHeadline, loadRules } from "@/lib/ui/data";
import { checkedLaws } from "@/lib/ui/check-view";
import { storyLaws } from "@/lib/ui/story";
import { lawCounts, onLaws, schoolLaws } from "@/lib/ui/laws";
import { buildSearchIndex, searchSchools } from "@/lib/ui/search";
import {
  isIlLive,
  loadIlDistrictSchools,
  loadIlResult,
  loadIlResults,
  loadIlSchool,
  loadIlSchools,
  loadStateLawText,
  stateSummaries,
  totalHeadline,
} from "@/lib/ui/state-data";
import { cardState, districtPath, schoolPath, stateOfSchoolId } from "@/lib/ui/states";
import {
  IL_CARD_ID,
  IL_DISTRICT_A,
  IL_INDEX,
  SCHOOL_FOUND,
  SCHOOL_NO_HANDBOOK,
  SCHOOL_NONE,
  ilFixtureQuote,
  writeIllinoisData,
  writeIllinoisEngine,
} from "./fixtures/illinois";

const LIVE = path.resolve(__dirname, "../../public-data/live");
const roots: string[] = [];

/** A slim copy of California's live index + schools (no results needed) plus the Illinois fixture. */
function useFixture(on: boolean): void {
  const root = mkdtempSync(path.join(tmpdir(), `btb-states-${on ? "on" : "draft"}-`));
  roots.push(root);
  const live = path.join(root, "public-data", "live");
  mkdirSync(path.join(live, "results"), { recursive: true });
  for (const f of ["index.json", "schools.json"]) cpSync(path.join(LIVE, f), path.join(live, f));
  writeIllinoisData(path.join(root, "public-data"));
  process.env.BTB_PUBLIC_DATA = path.join(root, "public-data");
  process.env.BTB_ENGINE_DIR = writeIllinoisEngine(root, on);
}

afterAll(() => {
  delete process.env.BTB_PUBLIC_DATA;
  delete process.env.BTB_ENGINE_DIR;
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

describe("state ids", () => {
  it("tells a California CDS code from an Illinois RCDTS code", () => {
    expect(stateOfSchoolId("01100170112607")).toBe("CA");
    expect(stateOfSchoolId(SCHOOL_FOUND)).toBe("IL");
    expect(stateOfSchoolId("15016299025113A".slice(0, 14) + "C")).toBe("IL"); // charters end in a letter
    expect(stateOfSchoolId("not-a-school")).toBeNull();
  });

  it("puts each state's pages in its own part of the site", () => {
    expect(schoolPath("CA", "01100170112607")).toBe("/school/01100170112607");
    expect(schoolPath("IL", SCHOOL_FOUND)).toBe(`/il/school/${SCHOOL_FOUND}`);
    expect(districtPath("IL", IL_DISTRICT_A)).toBe(`/il/district/${IL_DISTRICT_A}`);
  });

  it("reads a card's state, California when it names none", () => {
    expect(cardState({})).toBe("CA");
    expect(cardState({ jurisdiction: "IL" })).toBe("IL");
    expect(cardState({ jurisdiction: "TX" })).toBeNull();
  });
});

describe("Illinois while its card is a draft", () => {
  beforeAll(() => useFixture(false));

  it("is not live, and no Illinois school shows a finding", () => {
    expect(isIlLive()).toBe(false);
    expect(loadIlSchools()).toHaveLength(3);
    expect(loadIlResult(SCHOOL_FOUND)?.findings).toEqual([]);
    expect(loadIlResults().flatMap((r) => r.findings)).toEqual([]);
  });

  it("says Coming soon on the home page list, and the total is California's own count", () => {
    const states = stateSummaries();
    expect(states.find((s) => s.code === "IL")).toMatchObject({ live: false, counts: null });
    const ca = loadHeadline();
    expect(totalHeadline(states)).toEqual({ ...ca, handbooksFixed: ca.handbooksFixed });
    const html = renderToStaticMarkup(createElement(StateCounts, { states }));
    expect(html).toContain("Illinois");
    expect(html).toContain("Coming soon");
    expect(html).not.toContain(ilFixtureQuote());
  });

  it("never puts the Illinois card on a California school, or a California card on an Illinois school", () => {
    expect(onLaws(loadRules(), "CA").map((r) => r.id)).not.toContain(IL_CARD_ID);
    expect(onLaws(loadRules(), "IL")).toEqual([]);
  });
});

describe("Illinois with its card switched on (fixture)", () => {
  beforeAll(() => useFixture(true));

  it("is live and shows the clear finding with its quote", () => {
    expect(isIlLive()).toBe(true);
    const findings = loadIlResult(SCHOOL_FOUND)?.findings ?? [];
    expect(findings.map((f) => [f.ruleId, f.quote])).toEqual([[IL_CARD_ID, ilFixtureQuote()]]);
  });

  it("adds Illinois's counts to the total, each from its own index", () => {
    const states = stateSummaries();
    const ca = loadHeadline();
    const il = states.find((s) => s.code === "IL");
    expect(il).toMatchObject({ live: true, counts: { handbooksRead: 2, handbooksWithConflict: 1 } });
    const total = totalHeadline(states);
    expect(total.handbooksRead).toBe(ca.handbooksRead + IL_INDEX.counts.handbooksRead);
    expect(total.handbooksWithConflict).toBe(ca.handbooksWithConflict + IL_INDEX.counts.handbooksWithConflict);
    const html = renderToStaticMarkup(createElement(StateCounts, { states }));
    expect(html).toContain("Text pulled from 2 documents");
    expect(html).toContain("1 appears to conflict");
  });

  it("counts Illinois handbooks per Illinois law only", () => {
    const counts = lawCounts(loadIlResults(), loadRules(), "IL");
    expect(counts.map((c) => [c.rule.id, c.handbooks])).toEqual([[IL_CARD_ID, 1]]);
    expect(onLaws(loadRules(), "CA").map((r) => r.id)).not.toContain(IL_CARD_ID);
  });

  it("lists only Illinois laws under Laws we check for an Illinois school", () => {
    const school = loadIlSchool(SCHOOL_FOUND);
    if (!school) throw new Error("fixture school missing");
    const open = (loadIlResult(SCHOOL_FOUND)?.findings ?? []).filter((f) => f.status === "open");
    const laws = schoolLaws(school, open, loadRules(), loadDraftCards(), "IL");
    expect(laws.map((l) => [l.id, l.state, l.count])).toEqual([[IL_CARD_ID, "found", 1]]);
  });

  it("California lists never name the Illinois law once it is on: /check, /story, California results", () => {
    const check = checkedLaws(loadRules());
    expect(check.map((l) => l.id)).not.toContain(IL_CARD_ID);
    expect(check.map((l) => l.cite).join(" ")).not.toContain("ILCS");
    const story = storyLaws(loadRules(), loadDraftCards());
    expect(story.map((l) => l.id)).not.toContain(IL_CARD_ID);
    expect(isRuleOn(IL_CARD_ID)).toBe(false); // a California result never keeps an Illinois finding
    expect(onLaws(loadRules(), "IL").map((r) => r.id)).toEqual([IL_CARD_ID]);
  });

  it("reads the Illinois law slip text from the card's file: subsection (e)", () => {
    const card = onLaws(loadRules(), "IL")[0];
    const text = loadStateLawText(card) ?? "";
    expect(text.startsWith("(e) All public schools shall prohibit the withholding of play time")).toBe(true);
    expect(text).not.toContain("Sec. 27-715");
  });

  it("finds an Illinois district's schools, and nothing for a bad id", () => {
    expect(loadIlDistrictSchools(IL_DISTRICT_A).map((s) => s.cds)).toEqual([SCHOOL_NONE, SCHOOL_FOUND]);
    expect(loadIlDistrictSchools("../etc")).toEqual([]);
    expect(loadIlSchool("../../x")).toBeNull();
    expect(loadIlResult(SCHOOL_NO_HANDBOOK)?.state).toBe("no_handbook");
  });
});

describe("search across states", () => {
  it("finds schools in both states and says which state each is in", () => {
    const index = buildSearchIndex([
      { cds: "01100170112607", name: "Lark Meadow Elementary (sample)", district: "Fernvale USD", city: "Fernvale" },
      {
        cds: SCHOOL_FOUND,
        name: "Lark Prairie Elementary (sample)",
        district: "Riverbend SD 1",
        city: "Riverbend",
        state: "IL",
      },
    ]);
    const found = searchSchools(index, "lark", 10);
    expect(found.map((s) => s.state).sort()).toEqual(["CA", "IL"]);
    const round = buildSearchIndex(found);
    expect(searchSchools(round, "prairie", 10)[0]).toMatchObject({ cds: SCHOOL_FOUND, state: "IL" });
  });
});

describe("Illinois wording", () => {
  it("never says a school broke the law", () => {
    const en = JSON.parse(readFileSync(path.resolve(__dirname, "../../messages/en.json"), "utf8")) as Record<
      string,
      unknown
    >;
    const text = JSON.stringify({ il: en.il, states: en.states });
    expect(text).not.toMatch(/illegal|violat|broke the law|breaks the law/i);
    expect(text).toContain("appears to conflict with Illinois law");
  });
});
