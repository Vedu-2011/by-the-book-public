// Many laws on one site (prompts/multilaw-ui-claude-b.md), tested with a TEST-ONLY fixture where the school-fees card
// is switched "on" (tests/ui/fixtures/multilaw.ts). Real results and cards otherwise.
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CheckNext, LawCountList, LawHeading, LawsWeCheck } from "@/components/laws";
import type { Finding, SchoolResult } from "@/lib/schema";
import enMessages from "@/messages/en.json";
import { loadAllResults, loadDraftCards, loadResult, loadRule, loadRules, loadSchool } from "@/lib/ui/data";
import {
  firstSentence,
  groupByLaw,
  lawCounts,
  LEAD_LAW,
  leadLawFirst,
  mergeRepeats,
  schoolLaws,
  shareFinding,
  upcomingLaws,
} from "@/lib/ui/laws";
import { storyLaws } from "@/lib/ui/story";
import { DRAFT_ID, FEES_ID, addFixtureFindings, feesCard, fixtureQuotes, writeEngine } from "./fixtures/multilaw";

const LIVE = path.resolve(__dirname, "../../public-data/live");

// A real school with a clear recess finding and a readable handbook: the fixture adds the fees + draft findings there.
// (Clear, since Nov 29 a recess finding may be a "possible" one the two census readers did not both confirm.)
function pickSchool(): string {
  for (const f of readdirSync(path.join(LIVE, "results")).sort()) {
    const r = JSON.parse(readFileSync(path.join(LIVE, "results", f), "utf8")) as SchoolResult;
    if (r.state === "findings" && r.docs.length > 0 && r.findings.some((x) => x.ruleId === LEAD_LAW && x.level === "clear")) return r.cds;
  }
  throw new Error("no school with a clear recess finding in public-data/live");
}

let root: string;
let cds: string;

beforeAll(() => {
  cds = pickSchool();
  root = mkdtempSync(path.join(tmpdir(), "btb-multilaw-"));
  const live = path.join(root, "public-data", "live");
  mkdirSync(path.join(live, "results"), { recursive: true });
  for (const f of ["index.json", "schools.json"]) cpSync(path.join(LIVE, f), path.join(live, f));
  cpSync(path.join(LIVE, "results", `${cds}.json`), path.join(live, "results", `${cds}.json`));
  addFixtureFindings(path.join(root, "public-data"), cds);
  writeEngine(root);
  process.env.BTB_PUBLIC_DATA = path.join(root, "public-data");
  process.env.BTB_ENGINE_DIR = path.join(root, "engine");
});

afterAll(() => {
  delete process.env.BTB_PUBLIC_DATA;
  delete process.env.BTB_ENGINE_DIR;
  rmSync(root, { recursive: true, force: true });
});

describe("drafts never show quotes", () => {
  it("live results keep findings for laws that are on and drop the draft's", () => {
    const result = loadResult(cds)!;
    const rules = new Set(result.findings.map((f) => f.ruleId));
    expect(rules.has(LEAD_LAW)).toBe(true);
    expect(rules.has(FEES_ID)).toBe(true);
    expect(rules.has(DRAFT_ID)).toBe(false);
    expect(JSON.stringify(loadAllResults())).not.toContain(fixtureQuotes().draft);
  });

  it("a card switched on in engine/cards/drafts loads; a draft one there stays private", () => {
    const drafts = path.join(root, "engine", "cards", "drafts");
    const moved = path.join(root, "engine", "cards", `${FEES_ID}.json`);
    rmSync(moved);
    writeFileSync(path.join(drafts, `${FEES_ID}.json`), JSON.stringify(feesCard()));
    expect(loadRule(FEES_ID)?.status).toBe("on");
    writeFileSync(path.join(drafts, `${FEES_ID}.json`), JSON.stringify({ ...feesCard(), status: "draft" }));
    expect(loadRule(FEES_ID)).toBeNull();
    expect(loadRules().map((r) => r.id)).not.toContain(FEES_ID);
    // put the fixture back for the other tests
    writeFileSync(moved, JSON.stringify(feesCard()));
    rmSync(path.join(drafts, `${FEES_ID}.json`));
    expect(loadRule(FEES_ID)?.status).toBe("on");
  });
});

describe("a school's results grouped by law", () => {
  it("recess first, then fees, each with only its own findings", () => {
    const groups = groupByLaw(loadResult(cds)!.findings, loadRules());
    expect(groups.map((g) => g.rule.id)).toEqual([LEAD_LAW, FEES_ID]);
    expect(groups[1].findings.map((f) => f.quote)).toEqual([fixtureQuotes().fees]);
  });

  it("the Laws we check list: found for both laws that are on, coming soon for California drafts only", () => {
    const school = loadSchool(cds)!;
    const open = loadResult(cds)!.findings.filter((f) => f.status === "open");
    const rows = schoolLaws(school, open, loadRules(), loadDraftCards());
    expect(rows.slice(0, 2).map((r) => [r.id, r.state])).toEqual([
      [LEAD_LAW, "found"],
      [FEES_ID, "found"],
    ]);
    expect(rows.find((r) => r.id === FEES_ID)?.count).toBe(1);
    const soon = rows.filter((r) => r.state === "soon").map((r) => r.id);
    expect(soon).toContain(DRAFT_ID);
    expect(soon).not.toContain(FEES_ID);
    expect(soon).not.toContain("il-recess"); // an Illinois card never shows on a California school
    expect(rows.every((r) => r.state !== "soon" || r.cite === null)).toBe(true);
  });

  it("says nothing found, or doesn't cover this school (recess is TK to 6), when there's no finding", () => {
    const rules = loadRules();
    const elementary = { gradeLow: "K", gradeHigh: "5", charter: false };
    const high = { gradeLow: "9", gradeHigh: "12", charter: false };
    const state = (school: typeof high, id: string) =>
      schoolLaws(school, [], rules, []).find((r) => r.id === id)?.state;
    expect(state(elementary, LEAD_LAW)).toBe("nothing");
    expect(state(high, LEAD_LAW)).toBe("notForSchool");
    expect(state(high, FEES_ID)).toBe("nothing"); // fees covers K to 12
  });
});

describe("counts per law", () => {
  it("counts handbooks with a clear match per law, lead law first", () => {
    const counts = lawCounts(loadAllResults(), loadRules());
    expect(counts.map((c) => c.rule.id)).toEqual([LEAD_LAW, FEES_ID]);
    expect(counts[1].handbooks).toBe(1);
    expect(counts[0].handbooks).toBeGreaterThan(0);
  });
});

describe("/story laws step reads card statuses", () => {
  it("fees switched on is checked now; the draft is being tested", () => {
    const laws = storyLaws(loadRules(), loadDraftCards());
    expect(laws.find((l) => l.id === FEES_ID)?.stage).toBe("now");
    expect(laws.find((l) => l.id === DRAFT_ID)?.stage).toBe("testing");
    expect(laws.filter((l) => l.id === FEES_ID)).toHaveLength(1);
  });
});

describe("law wording comes from the card", () => {
  it("the one-line summary is the card's first plain sentence", () => {
    const plain = loadRule(FEES_ID)!.plain.en;
    const line = firstSentence(plain);
    expect(plain.startsWith(line)).toBe(true);
    expect(line).toMatch(/\.$/);
    expect(firstSentence("One. Two.")).toBe("One.");
    expect(firstSentence("No stop at the end")).toBe("No stop at the end");
  });

  it("renders the heading, the list and the counts without draft quotes or banned words", () => {
    const rules = loadRules();
    const fees = loadRule(FEES_ID)!;
    const school = loadSchool(cds)!;
    const open = loadResult(cds)!.findings.filter((f) => f.status === "open");
    const html = [
      renderToStaticMarkup(createElement(LawHeading, { rule: fees, count: 1, id: "law-fees" })),
      renderToStaticMarkup(createElement(LawsWeCheck, { laws: schoolLaws(school, open, rules, loadDraftCards()) })),
      renderToStaticMarkup(createElement(LawCountList, { counts: lawCounts(loadAllResults(), rules) })),
    ].join("\n");
    // Headings and lists use the plain short name from messages (laws.short), the same as home's "By law".
    const en = JSON.parse(readFileSync(path.resolve(__dirname, "../../messages/en.json"), "utf8")) as {
      laws: { short: Record<string, string> };
    };
    const shortName = (en.laws.short[fees.id] ?? fees.title).replace(/'/g, "&#x27;");
    expect(html).toContain(`>${shortName}</h2>`);
    expect(html).toContain(firstSentence(fees.plain.en));
    expect(html).toContain("1 sentence to look at");
    expect(html).toContain("Coming soon");
    expect(html).toContain('href="/rule/pupil-fees"');
    expect(html).not.toContain(fixtureQuotes().draft);
    expect(html).not.toMatch(/illegal|violat|broke the law/i);
  });
});

describe("mergeRepeats: one card per sentence", () => {
  const base = (id: string, over: Partial<Finding>): Finding =>
    ({
      id,
      cds: "01100170000000",
      docId: "a",
      ruleId: "recess-punishment",
      level: "clear",
      quote: "No recess for late homework.",
      page: 3,
      status: "open",
      ...over,
    }) as Finding;

  it("merges the same sentence for the same law across handbooks, keeping the clear one and listing the other", () => {
    const { findings, repeats } = mergeRepeats([
      base("1", { level: "possible", docId: "a", page: 3 }),
      base("2", { docId: "b", page: 11, quote: "No  recess for LATE homework. " }),
      base("3", { quote: "Something else." }),
    ]);
    expect(findings.map((f) => f.id)).toEqual(["2", "3"]);
    expect(repeats.get("2")).toEqual([{ docId: "a", page: 3 }]);
    expect(repeats.has("3")).toBe(false);
  });

  it("leadLawFirst: /check lists recess first, then other laws, each keeping its page order", () => {
    const out = leadLawFirst([
      base("d22", { ruleId: "defiance-suspension", page: 22 }),
      base("r31", { page: 31 }),
      base("d40", { ruleId: "defiance-suspension", page: 40 }),
      base("r50", { page: 50 }),
    ]);
    expect(out.map((f) => f.id)).toEqual(["r31", "r50", "d22", "d40"]);
  });

  it("shareFinding: the share image shows a clear recess sentence before a defiance one, and skips fixed ones", () => {
    const pick = shareFinding([
      base("d", { ruleId: "defiance-suspension", quote: "B= Defiance of authority" }),
      base("p", { level: "possible" }),
      base("r", {}),
    ]);
    expect(pick?.id).toBe("r");
    expect(shareFinding([base("d", { ruleId: "defiance-suspension" }), base("p", { level: "possible" })])?.id).toBe(
      "d",
    );
    expect(shareFinding([base("x", { status: "fixed" })])).toBeUndefined();
  });

  it("keeps the same words apart when the law or status differs", () => {
    const { findings } = mergeRepeats([
      base("1", {}),
      base("2", { ruleId: "pupil-fees" }),
      base("3", { status: "fixed" }),
    ]);
    expect(findings.map((f) => f.id)).toEqual(["1", "2", "3"]);
  });

  it("real data: every kept sentence is unique per school, and nothing is lost", () => {
    for (const r of loadAllResults()) {
      const { findings, repeats } = mergeRepeats(r.findings);
      const extra = [...repeats.values()].reduce((n, list) => n + list.length, 0);
      expect(findings.length + extra, r.cds).toBe(r.findings.length);
    }
  });
});

describe("By law list: plain names with the state", () => {
  it("names each law plainly and says which state, from the card; an unknown card keeps its title", () => {
    const rules = loadRules();
    const recessCard = rules.find((r) => r.id === LEAD_LAW);
    if (!recessCard) throw new Error("recess card missing");
    const made = {
      ...recessCard,
      id: "made-up-law",
      title: "A made-up law title",
      jurisdiction: "IL",
    } as typeof recessCard;
    const html = renderToStaticMarkup(
      createElement(LawCountList, {
        counts: [
          { rule: recessCard, handbooks: 2 },
          { rule: made, handbooks: 1 },
        ],
      }),
    );
    expect(html).toContain(enMessages.laws.short["recess-punishment"].replace(/'/g, "&#x27;"));
    expect(html).toContain("— California");
    expect(html).toContain("A made-up law title");
    expect(html).toContain("— Illinois");
    expect(html).not.toContain(recessCard.title);
    const oneState = renderToStaticMarkup(
      createElement(LawCountList, { counts: [{ rule: recessCard, handbooks: 2 }], showState: false }),
    );
    expect(oneState).not.toContain("— California");
  });
});

describe("What I check next (upcomingLaws + CheckNext)", () => {
  it("lists every card that isn't on, from the card statuses, California first, never a law that is on", () => {
    const rules = loadRules();
    const drafts = loadDraftCards();
    const next = upcomingLaws(rules, drafts);
    const onIds = rules.filter((r) => r.status === "on").map((r) => r.id);
    expect(next.map((l) => l.id).filter((id) => onIds.includes(id))).toEqual([]);
    const expected = new Set([...rules.filter((r) => r.status !== "on").map((r) => r.id), ...drafts.map((d) => d.id)]);
    for (const id of onIds) expected.delete(id);
    expect(new Set(next.map((l) => l.id))).toEqual(expected);
    const states = next.map((l) => l.jurisdiction ?? "CA");
    expect(states.indexOf("CA") === 0 || !states.includes("CA")).toBe(true);
    expect(states.slice(states.lastIndexOf("CA") + 1)).not.toContain("CA");
  });

  it("shows plain names and states only: no quote, no count", () => {
    const next = upcomingLaws(loadRules(), loadDraftCards());
    const html = renderToStaticMarkup(createElement(CheckNext, { laws: next, headingId: "next" }));
    expect(html).toContain("What I check next");
    for (const d of loadDraftCards())
      for (const law of next.filter((l) => l.id === d.id)) expect(law.title).toBe(d.title);
    expect(html).not.toMatch(/\d+ handbooks?|sentences? to look at|&quot;/);
    expect(renderToStaticMarkup(createElement(CheckNext, { laws: [], headingId: "x" }))).toBe("");
  });
});
