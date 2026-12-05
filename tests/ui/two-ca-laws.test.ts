// Two California laws on one site (prompts/defiance-ui-claude-b.md): the "two-ca" fixture switches the defiance card
// on and puts one defiance finding (the card's own test sentence) on a real school that already has a recess finding.
// Every check reads card status from the data, so these pass whether the real defiance card is on or still a draft.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LawsWeCheck } from "@/components/laws";
import type { SchoolResult } from "@/lib/schema";
import { lawSubsectionExcerpt } from "@/app/_lib/proof";
import { CHECK_RUNS, checkedLaws } from "@/lib/ui/check-view";
import { lawBlocks } from "@/lib/ui/law-text";
import { loadAllResults, loadDraftCards, loadResult, loadRules, loadSchool } from "@/lib/ui/data";
import { groupByLaw, lawCounts, LEAD_LAW, onLaws, schoolLaws } from "@/lib/ui/laws";
import { storyLaws } from "@/lib/ui/story";
import { DRAFT_ID, draftCard, writeTwoCaFixture } from "./fixtures/multilaw";

const REPO = path.resolve(__dirname, "../..");
const LIVE = path.join(REPO, "public-data/live");

function schoolWithRecess(): string {
  for (const f of readdirSync(path.join(LIVE, "results")).sort()) {
    const r = JSON.parse(readFileSync(path.join(LIVE, "results", f), "utf8")) as SchoolResult;
    // A recess school with no real defiance finding, so the fixture's one defiance quote is the only one (defiance on or draft).
    if (r.state === "findings" && r.docs.length > 0 && r.findings.some((x) => x.ruleId === LEAD_LAW) && !r.findings.some((x) => x.ruleId === DRAFT_ID)) return r.cds;
  }
  throw new Error("no school with a recess finding in public-data/live");
}

describe("/check names only the laws its engine runs", () => {
  it("CHECK_RUNS matches the cards engine/check/index.ts reads", () => {
    const source = readFileSync(path.join(REPO, "engine/check/index.ts"), "utf8");
    const read = [...source.matchAll(/join\(CARDS_DIR,\s*"([a-z0-9-]+)\.json"\)/g)].map((m) => m[1]);
    expect(read.length).toBeGreaterThan(0);
    expect([...new Set(read)].sort()).toEqual([...CHECK_RUNS].sort());
  });
});

describe("the law sentence next to a defiance quote is subsection (k), not the start of § 48900", () => {
  it("quotes (k)(1) and the grade-by-grade bans, with their dates; recess keeps its own sentence", () => {
    const paragraphs = (file: string) =>
      lawBlocks(readFileSync(path.join(REPO, "engine/laws", file), "utf8"))
        .filter((b) => b.kind === "paragraph")
        .map((b) => b.text);
    const k = lawSubsectionExcerpt(paragraphs("edc-48900.md"), draftCard().law.cite) ?? "";
    expect(k.startsWith("(k) (1) Disrupted school activities or otherwise willfully defied")).toBe(true);
    expect(k).toContain("grades 9 to 12");
    expect(k).toContain("commencing July 1, 2024");
    expect(k).toContain("inoperative on July 1, 2029");
    expect(k).not.toContain("(l) Knowingly received stolen");
    expect(k).not.toContain("subdivisions (a) to (r)");
    expect(lawSubsectionExcerpt(paragraphs("edc-49056.md"), "California Education Code § 49056")).toBeNull();
  });
});

describe("every card that is on has real wording (no draft placeholder on the site)", () => {
  it("plain and whatToDo say something about the law, not 'draft card'", () => {
    for (const card of loadRules().filter((r) => r.status === "on")) {
      const raw = JSON.parse(readFileSync(path.join(REPO, "engine/cards", `${card.id}.json`), "utf8")) as {
        plain: { en: string };
        whatToDo: { en: string };
      };
      expect(raw.plain.en, card.id).not.toMatch(/draft card|not published/i);
      expect(raw.whatToDo.en, card.id).not.toMatch(/draft card|not published/i);
    }
  });
});

describe("defiance switched on next to recess (fixture)", () => {
  let root: string;
  let cds: string;

  beforeAll(() => {
    cds = schoolWithRecess();
    root = mkdtempSync(path.join(tmpdir(), "btb-two-ca-"));
    const { publicData, engine } = writeTwoCaFixture(root, cds);
    process.env.BTB_PUBLIC_DATA = publicData;
    process.env.BTB_ENGINE_DIR = engine;
  });

  afterAll(() => {
    delete process.env.BTB_PUBLIC_DATA;
    delete process.env.BTB_ENGINE_DIR;
    rmSync(root, { recursive: true, force: true });
  });

  it("both California laws are on; Illinois never counts as California", () => {
    const ids = onLaws(loadRules(), "CA").map((r) => r.id);
    expect(ids).toContain(LEAD_LAW);
    expect(ids).toContain(DRAFT_ID);
    expect(ids).not.toContain("il-recess");
  });

  it("/check still lists only recess: it doesn't run defiance on pasted handbooks", () => {
    expect(checkedLaws(loadRules()).map((l) => l.id)).toEqual(["recess-punishment"]);
  });

  it("the school shows both laws, recess first, each with its own finding", () => {
    const result = loadResult(cds);
    const open = (result?.findings ?? []).filter((f) => f.status === "open");
    const groups = groupByLaw(open, loadRules());
    expect(groups.map((g) => g.rule.id)).toEqual([LEAD_LAW, DRAFT_ID]);
    expect(groups[1].findings.map((f) => f.quote)).toEqual([draftCard().tests.positive[0].text]);
    const school = loadSchool(cds);
    if (!school) throw new Error("fixture school missing");
    const laws = schoolLaws(school, open, loadRules(), loadDraftCards(), "CA");
    const found = laws.filter((l) => l.state === "found").map((l) => l.id);
    expect(found).toEqual([LEAD_LAW, DRAFT_ID]);
    const html = renderToStaticMarkup(createElement(LawsWeCheck, { laws }));
    expect(html).toContain("48900(k)");
    expect(html).not.toMatch(/illegal|violat|broke the law/i);
  });

  it("home By law and /story count defiance from the data", () => {
    const counts = lawCounts(loadAllResults(), loadRules(), "CA");
    expect(counts.map((c) => c.rule.id)).toEqual([LEAD_LAW, DRAFT_ID]);
    expect(counts.find((c) => c.rule.id === DRAFT_ID)?.handbooks).toBeGreaterThanOrEqual(1);
    const story = storyLaws(loadRules(), loadDraftCards());
    expect(story.filter((l) => l.stage === "now").map((l) => l.id)).toEqual([LEAD_LAW, DRAFT_ID]);
  });

  it("/story lists each state's laws on their own: no Illinois card under California, no California card under Illinois", () => {
    const ca = storyLaws(loadRules(), loadDraftCards(), "CA").map((l) => l.id);
    const il = storyLaws(loadRules(), loadDraftCards(), "IL").map((l) => l.id);
    expect(ca).not.toContain("il-recess");
    expect(il.every((id) => id.startsWith("il-"))).toBe(true);
    expect(il.filter((id) => ca.includes(id))).toEqual([]);
  });
});
