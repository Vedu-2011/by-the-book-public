// Illinois read: run-engine on DATA_DIR/states/il with the il-recess draft. IL cards read only IL schools' files,
// CA cards never read them, a state folder never falls back to California's school list, and "PK" is a grade.
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DocSchema, type RuleCard } from "@/lib/schema";
import { loadCard } from "@/engine/card-files";
import { shortlist } from "@/engine/retrieve";
import { decide } from "@/engine/decide";
import { quoteGradeBand } from "@/engine/validate";
import { cardApplies, runEngine } from "@/scripts/run-engine";
import { parseSchool, readSchoolList, schoolJurisdiction } from "@/engine/schools";
import { buildPublicData } from "@/scripts/build-public-data";
import { setCardStatus } from "@/scripts/card-status";

const ilSchool = { cds: "990010010262002", name: "Maple Sample Elementary", district: "Maple Sample CUSD 1", districtCds: "99001001026", county: "Sample", city: "Sample", gradeLow: "PK", gradeHigh: "5", charter: false, website: null, lat: null, lng: null, ncesId: null, state: "IL" };
const ilMiddle = { ...ilSchool, cds: "990010010262003", name: "Maple Sample Middle", gradeLow: "6", gradeHigh: "8" };
const caSchool = { cds: "99000000000001", name: "Oak Sample Elementary", district: "Oak Sample District", districtCds: "9900000", county: "Sample", city: "Sample", gradeLow: "K", gradeHigh: "5", charter: false, website: null, lat: null, lng: null };
const ilDoc = { id: "0123456789abcdef", cds: ilSchool.cds, districtCds: ilSchool.districtCds, scope: "school", url: "https://maple.example.org/handbook.pdf", title: "Maple Sample Elementary Parent Student Handbook 2026-27", schoolYear: "2026-27", fetchedAt: "2026-11-26", kind: "pdf", pages: 3, textStatus: "ok", lang: "en" };
const pages = [
  { page: 1, text: "Maple Sample Elementary\nParent Student Handbook 2026-27\nWelcome families to our school year." },
  { page: 2, text: "Student Behavior and Discipline\nStudents who repeatedly disrupt class will lose recess as a consequence.\nParents will be called." },
  { page: 3, text: "Attendance\nThe school day starts at 8:00.\nCall the office if your child is absent." },
];

let ilRecess: RuleCard;
let caRecess: RuleCard;
beforeEach(async () => {
  ilRecess = await loadCard("il-recess");
  caRecess = await loadCard("recess-punishment");
});

describe("schools and jurisdiction", () => {
  it("parses Illinois rows with the ISBE schema and keeps their state; California rows stay CA", () => {
    expect(schoolJurisdiction(parseSchool(ilSchool))).toBe("IL");
    expect(schoolJurisdiction(parseSchool(caSchool))).toBe("CA");
    expect(() => parseSchool({ ...ilSchool, cds: "123" })).toThrow();
  });
  it("runs a card only for its own state's schools, and counts PK as a grade", () => {
    const il = parseSchool(ilSchool);
    const ca = parseSchool(caSchool);
    expect(cardApplies(il, ilRecess)).toBe(true); // PK–5 overlaps K–5
    expect(cardApplies(ca, ilRecess)).toBe(false);
    expect(cardApplies(il, caRecess)).toBe(false);
    expect(cardApplies(ca, caRecess)).toBe(true);
    expect(cardApplies(parseSchool(ilMiddle), ilRecess)).toBe(false); // 6–8 is outside K–5
  });
});

describe("il-recess prefilter (find.mustAny)", () => {
  it("needs a play word on the line: discipline words alone do not open a window", () => {
    const hit = shortlist({ docId: ilDoc.id, page: 2, text: pages[1].text }, ilRecess);
    expect(hit.some((passage) => passage.text.includes("lose recess"))).toBe(true);
    const noPlay = shortlist({ docId: ilDoc.id, page: 1, text: "Loss of privileges is a consequence of discipline.\nStudents may lose bus riding." }, ilRecess);
    expect(noPlay).toHaveLength(0);
    expect(shortlist({ docId: ilDoc.id, page: 1, text: "Students will miss free time after a referral." }, ilRecess)).toHaveLength(1);
  });
});

describe("runEngine on a state folder", () => {
  let dataDir: string;
  let questions: string[];
  const client = { messages: {
    countTokens: async () => ({ input_tokens: 500 }),
    create: async (request: { messages: { content: string }[] }) => {
      questions.push(JSON.stringify(request.messages));
      const reading = { verdict: "conflict", quote: "Students who repeatedly disrupt class will lose recess as a consequence.", isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "test" };
      return { content: [{ type: "text", text: JSON.stringify(reading) }], usage: { input_tokens: 500, output_tokens: 40 }, stop_reason: "end_turn" };
    },
  } };

  const budgetBefore = process.env.AI_BUDGET_USD;
  beforeEach(async () => {
    process.env.AI_BUDGET_USD = "1";
    questions = [];
    dataDir = await mkdtemp(join(tmpdir(), "btb-il-"));
    await mkdir(join(dataDir, "text"), { recursive: true });
    await mkdir(join(dataDir, "raw"), { recursive: true });
    await writeFile(join(dataDir, "schools.jsonl"), [ilSchool, ilMiddle].map((s) => JSON.stringify(s)).join("\n") + "\n");
    await writeFile(join(dataDir, "documents.jsonl"), JSON.stringify(ilDoc) + "\n");
    await writeFile(join(dataDir, "text", `${ilDoc.id}.jsonl`), pages.map((p) => JSON.stringify(p)).join("\n") + "\n");
    await writeFile(join(dataDir, "raw", "doc-links.jsonl"), JSON.stringify({ docId: ilDoc.id, scope: "school", cds: [ilSchool.cds], districtCds: ilSchool.districtCds, site: "https://maple.example.org/", url: ilDoc.url }) + "\n");
  });
  afterEach(async () => {
    if (budgetBefore === undefined) delete process.env.AI_BUDGET_USD; else process.env.AI_BUDGET_USD = budgetBefore;
    await rm(dataDir, { recursive: true, force: true });
  });

  it("reads the IL file with il-recess only, even when the CA recess card is asked for too", async () => {
    const findings = await runEngine({ dataDir, mode: "live", client: client as never, cardIds: ["recess-punishment", "il-recess"] });
    expect(questions).toHaveLength(1);
    expect(questions[0]).toContain("play time");
    expect(questions[0]).not.toContain("49056");
    expect(findings.map((f) => [f.ruleId, f.cds])).toEqual([["il-recess", ilSchool.cds]]);
    const saved = (await readFile(join(dataDir, "findings.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
    expect(saved.every((f: { ruleId: string }) => f.ruleId === "il-recess")).toBe(true);
  });

  it("the shared school list reads the state folder's schools.jsonl, not California's", async () => {
    const schools = await readSchoolList(dataDir);
    expect(schools?.map((school) => school.cds)).toEqual([ilSchool.cds, ilMiddle.cds]);
  });

  it("never falls back to California's school list for a state folder", async () => {
    const findings = await runEngine({ dataDir, mode: "live", client: client as never, cardIds: ["recess-punishment"] });
    expect(questions).toHaveLength(0);
    expect(findings).toHaveLength(0);
  });
});

describe("public build of a state folder", () => {
  let dataDir: string;
  let outputDir: string;
  const ilCharter = { ...ilSchool, cds: "990010010262004", name: "Maple Sample Charter", charter: true };
  // A county name California also has: California's coverage list must not filter Illinois schools.
  const lakeSchool = { ...ilSchool, cds: "990010010262005", name: "Maple Sample Lake Elementary", county: "Lake" };
  const districtDoc = { ...ilDoc, id: "fedcba9876543210", cds: null, scope: "district", url: "https://maple.example.org/district.pdf" };
  beforeEach(async () => {
    dataDir = await mkdtemp(join(tmpdir(), "btb-il-pub-"));
    outputDir = join(dataDir, "out");
    await mkdir(join(dataDir, "text"), { recursive: true });
    await mkdir(join(dataDir, "raw"), { recursive: true });
    await writeFile(join(dataDir, "schools.jsonl"), [ilSchool, ilMiddle, ilCharter, lakeSchool].map((s) => JSON.stringify(s)).join("\n") + "\n");
    await writeFile(join(dataDir, "documents.jsonl"), JSON.stringify(districtDoc) + "\n");
    await writeFile(join(dataDir, "text", `${districtDoc.id}.jsonl`), pages.map((p) => JSON.stringify({ ...p, docId: districtDoc.id })).join("\n") + "\n");
    await writeFile(join(dataDir, "raw", "doc-links.jsonl"), JSON.stringify({ docId: districtDoc.id, scope: "district", cds: [], districtCds: ilSchool.districtCds, site: "https://maple.example.org/", url: districtDoc.url }) + "\n");
    const finding = { id: `${ilSchool.cds}:${districtDoc.id}:il-recess:p2`, cds: ilSchool.cds, docId: districtDoc.id, ruleId: "il-recess", level: "clear", quote: "Students who repeatedly disrupt class will lose recess as a consequence.", page: 2, sourceUrl: districtDoc.url, schoolYear: "2026-27", checks: { quoteInText: true, scopeOk: true, yearOk: true, noOverride: true, noPersonalData: true }, humanChecked: false, firstSeen: "2026-11-27T00:00:00.000Z", lastSeen: "2026-11-27T00:00:00.000Z", status: "open" };
    await writeFile(join(dataDir, "findings.jsonl"), JSON.stringify(finding) + "\n");
  });
  afterEach(async () => { await rm(dataDir, { recursive: true, force: true }); });

  it("publishes every state school (no California list, no California coverage filter) and their school list", async () => {
    const { resultsWritten } = await buildPublicData({ dataDir, outputDir, now: "2026-11-27T00:00:00.000Z" });
    expect(resultsWritten).toBe(4);
    const schools = JSON.parse(await readFile(join(outputDir, "schools.json"), "utf8"));
    expect(schools.map((school: { cds: string }) => school.cds).sort()).toEqual([ilSchool.cds, ilMiddle.cds, ilCharter.cds, lakeSchool.cds].sort());
    expect((await readdir(join(outputDir, "results"))).sort()).toEqual(schools.map((school: { cds: string }) => `${school.cds}.json`).sort());
  });

  it("a PK school gets its district file; a charter outside California never does; only a switched-on card's finding is shown", async () => {
    await buildPublicData({ dataDir, outputDir, now: "2026-11-27T00:00:00.000Z" });
    const result = async (cds: string) => JSON.parse(await readFile(join(outputDir, "results", `${cds}.json`), "utf8"));
    const elementary = await result(ilSchool.cds);
    expect(elementary.docs.map((doc: { id: string }) => doc.id)).toEqual([districtDoc.id]);
    // A finding is published only while its card is on: none while il-recess is a draft, this one once it is on.
    expect(elementary.findings.map((f: { ruleId: string }) => f.ruleId)).toEqual(ilRecess.status === "on" ? ["il-recess"] : []);
    expect((await result(ilCharter.cds)).docs).toEqual([]);
  });

  it("a district-site file named for one school is published as that school's own handbook; the other district file stays 'district'", async () => {
    const lakeDoc = { ...districtDoc, id: "1a2b3c4d5e6f7081", title: "Parent Student Handbook", url: "https://maple.example.org/files/Maple_Sample_Lake_Handbook.pdf" };
    await writeFile(join(dataDir, "documents.jsonl"), [districtDoc, lakeDoc].map((x) => JSON.stringify(x)).join("\n") + "\n");
    await writeFile(join(dataDir, "text", `${lakeDoc.id}.jsonl`), pages.map((p) => JSON.stringify({ ...p, docId: lakeDoc.id })).join("\n") + "\n");
    await writeFile(join(dataDir, "raw", "doc-links.jsonl"), [
      { docId: districtDoc.id, scope: "district", cds: [], districtCds: ilSchool.districtCds, site: "https://maple.example.org/", url: districtDoc.url },
      { docId: lakeDoc.id, scope: "district", cds: [], districtCds: ilSchool.districtCds, site: "https://maple.example.org/", url: lakeDoc.url },
    ].map((x) => JSON.stringify(x)).join("\n") + "\n");
    // A finding on the named file that was saved under another school of the district: the label change must not
    // stop it from showing at the named school (it is still copied there as a district file's finding).
    const saved = JSON.parse((await readFile(join(dataDir, "findings.jsonl"), "utf8")).trim());
    const lakeFinding = { ...saved, id: `${ilSchool.cds}:${lakeDoc.id}:il-recess:p2`, docId: lakeDoc.id, sourceUrl: lakeDoc.url };
    await writeFile(join(dataDir, "findings.jsonl"), [saved, lakeFinding].map((x) => JSON.stringify(x)).join("\n") + "\n");
    await buildPublicData({ dataDir, outputDir, now: "2026-11-27T00:00:00.000Z" });
    const lakeResult = JSON.parse(await readFile(join(outputDir, "results", `${lakeSchool.cds}.json`), "utf8"));
    expect(lakeResult.findings.some((f: { docId: string }) => f.docId === lakeDoc.id)).toBe(ilRecess.status === "on");
    const docsOf = async (cds: string) => (JSON.parse(await readFile(join(outputDir, "results", `${cds}.json`), "utf8")).docs as Array<{ id: string; scope: string; cds: string | null }>)
      .map((doc) => `${doc.id}:${doc.scope}:${doc.cds}`).sort();
    expect(await docsOf(lakeSchool.cds)).toEqual([`${districtDoc.id}:district:null`, `${lakeDoc.id}:school:${lakeSchool.cds}`].sort());
    expect(await docsOf(ilSchool.cds)).toEqual([`${districtDoc.id}:district:null`]); // not named → not its book
  });

  it("a charter that is its own district (the only school in it) gets that district's file: it is its own handbook (Prairie Crossing)", async () => {
    const own = { ...ilSchool, cds: "990020020252001", name: "Maple Sample Own Charter", district: "Maple Sample Own Charter", districtCds: "99002002025", gradeLow: "K", gradeHigh: "8", charter: true };
    const ownDoc = { ...districtDoc, id: "0a0b0c0d0e0f1011", districtCds: own.districtCds, url: "https://own.example.org/handbook.pdf" };
    const ownFinding = { ...JSON.parse((await readFile(join(dataDir, "findings.jsonl"), "utf8")).trim()), id: `${own.cds}:${ownDoc.id}:il-recess:p2`, cds: own.cds, docId: ownDoc.id, sourceUrl: ownDoc.url };
    await writeFile(join(dataDir, "schools.jsonl"), [ilSchool, ilMiddle, ilCharter, lakeSchool, own].map((x) => JSON.stringify(x)).join("\n") + "\n");
    await writeFile(join(dataDir, "documents.jsonl"), [districtDoc, ownDoc].map((x) => JSON.stringify(x)).join("\n") + "\n");
    await writeFile(join(dataDir, "text", `${ownDoc.id}.jsonl`), pages.map((p) => JSON.stringify({ ...p, docId: ownDoc.id })).join("\n") + "\n");
    await writeFile(join(dataDir, "raw", "doc-links.jsonl"), [
      { docId: districtDoc.id, scope: "district", cds: [], districtCds: ilSchool.districtCds, site: "https://maple.example.org/", url: districtDoc.url },
      { docId: ownDoc.id, scope: "district", cds: [], districtCds: own.districtCds, site: "https://own.example.org/", url: ownDoc.url },
    ].map((x) => JSON.stringify(x)).join("\n") + "\n");
    await writeFile(join(dataDir, "findings.jsonl"), [(await readFile(join(dataDir, "findings.jsonl"), "utf8")).trim(), JSON.stringify(ownFinding)].join("\n") + "\n");
    await buildPublicData({ dataDir, outputDir, now: "2026-11-27T00:00:00.000Z" });
    const result = async (cds: string) => JSON.parse(await readFile(join(outputDir, "results", `${cds}.json`), "utf8"));
    expect((await result(own.cds)).docs.map((doc: { id: string }) => doc.id)).toEqual([ownDoc.id]);
    expect((await result(ilCharter.cds)).docs).toEqual([]); // a charter inside a bigger district still never does
    const index = JSON.parse(await readFile(join(outputDir, "index.json"), "utf8"));
    expect(index.counts.handbooksWithConflict).toBe(ilRecess.status === "on" ? 2 : 0);
  });
});

describe("card switch (scripts/card-status)", () => {
  it("switches a draft that already sits in engine/cards (defiance-suspension) in place, and back", async () => {
    const cardsDir = await mkdtemp(join(tmpdir(), "btb-cards-"));
    await mkdir(join(cardsDir, "drafts"));
    const real = JSON.parse(await readFile(join(process.cwd(), "engine/cards/defiance-suspension.json"), "utf8"));
    await writeFile(join(cardsDir, "defiance-suspension.json"), JSON.stringify({ ...real, status: "draft" }, null, 2));
    expect(await setCardStatus("defiance-suspension", "on", cardsDir)).toBe(join(cardsDir, "defiance-suspension.json"));
    expect(JSON.parse(await readFile(join(cardsDir, "defiance-suspension.json"), "utf8")).status).toBe("on");
    await expect(setCardStatus("defiance-suspension", "on", cardsDir)).rejects.toThrow(/already on/);
    await setCardStatus("defiance-suspension", "draft", cardsDir); // back to a draft: it moves to drafts/
    expect(JSON.parse(await readFile(join(cardsDir, "drafts", "defiance-suspension.json"), "utf8")).status).toBe("draft");
    await rm(cardsDir, { recursive: true, force: true });
  });

  it("moves a draft to engine/cards with status on, and back", async () => {
    const cardsDir = await mkdtemp(join(tmpdir(), "btb-cards-"));
    await mkdir(join(cardsDir, "drafts"));
    // Start from a draft copy, wherever the real card lives now (it was switched on Nov 27).
    const real = ["engine/cards/il-recess.json", "engine/cards/drafts/il-recess.json"].map((p) => join(process.cwd(), p)).find((p) => existsSync(p))!;
    await writeFile(join(cardsDir, "drafts", "il-recess.json"), JSON.stringify({ ...JSON.parse(await readFile(real, "utf8")), status: "draft" }, null, 2));
    const onPath = await setCardStatus("il-recess", "on", cardsDir);
    expect(onPath).toBe(join(cardsDir, "il-recess.json"));
    expect(existsSync(join(cardsDir, "drafts", "il-recess.json"))).toBe(false);
    expect(JSON.parse(await readFile(onPath, "utf8")).status).toBe("on");
    await expect(setCardStatus("il-recess", "on", cardsDir)).rejects.toThrow(/already on/);
    await setCardStatus("il-recess", "draft", cardsDir);
    expect(JSON.parse(await readFile(join(cardsDir, "drafts", "il-recess.json"), "utf8")).status).toBe("draft");
    await rm(cardsDir, { recursive: true, force: true });
  });
});

// Planner decisions on docs/HANDCHECK-il.md (Nov 27): grade headings limit a quote; "unsafe behavior" is a maybe.
describe("grade headings and grade-limited quotes", () => {
  const quote = "Students who are unable to meet these expectations may temporarily lose the privilege of outdoor recess until they follow guidelines.";
  const reading = (q: string) => ({ verdict: "conflict" as const, quote: q, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "test" });
  const ilDocFor = DocSchema.parse(ilDoc);
  const at = (card: RuleCard, school: ReturnType<typeof parseSchool>, q: string, page: string) =>
    decide({ reading: reading(q), passage: { docId: ilDoc.id, page: 29, text: q }, doc: ilDocFor, school, card, documentText: page });
  const k8 = { ...ilSchool, cds: "990010010262006", name: "Maple Sample K-8", gradeLow: "K", gradeHigh: "8" };
  const k4 = { ...ilSchool, cds: "990010010262007", name: "Maple Sample Primary", gradeLow: "K", gradeHigh: "4" };

  it("Hinsdale: a quote under a '(Middle School)' heading is dropped for a K-5 card", () => {
    const page = `● Wait at your seat until dismissed by an adult\nLunch Recess (Middle School)\nWhen weather conditions allow, students may participate in outdoor recess.\n${quote}`;
    expect(quoteGradeBand(quote, quote, page)).toEqual([6, 8]);
    expect(at(ilRecess, parseSchool(ilSchool), quote, page)).toBeNull();
    // The real shape: the passage joins the page's lines with spaces, the file keeps its line breaks.
    const passage = `When weather conditions allow, students may participate in outdoor recess. ${quote}`;
    expect(quoteGradeBand(quote, passage, page)).toEqual([6, 8]);
  });

  it("the nearest heading wins: an Elementary heading after a Middle School one keeps the quote", () => {
    const page = `Junior High Lunch\nStudents sit by grade.\nElementary Recess\nRecess happens daily.\n${quote}`;
    expect(at(ilRecess, parseSchool(ilSchool), quote, page)?.level).toBe("clear");
  });

  it("a heading more than 600 characters above no longer limits the quote", () => {
    const page = `Lunch Recess (Middle School)\n${"Recess rules are posted in every classroom and reviewed often.\n".repeat(12)}${quote}`;
    expect(at(ilRecess, parseSchool(ilSchool), quote, page)?.level).toBe("clear");
  });

  it("California's recess card uses the same check (a High School heading)", () => {
    const caQuote = "Students who repeatedly disrupt class will lose recess for the rest of the week as a consequence.";
    const page = `High School Discipline\n${caQuote}`;
    const ca = parseSchool(caSchool);
    expect(decide({ reading: reading(caQuote), passage: { docId: ilDoc.id, page: 4, text: caQuote }, doc: { ...ilDocFor, schoolYear: "2025-26" }, school: ca, card: caRecess, documentText: page })).toBeNull();
  });

  it("Prairie Crossing: 'grades 5-8' above the quote → a K-8 school gets it, a K-4 school does not", () => {
    const q = "Students on academic warning will stay in for academic recess during the trimester.";
    const page = `Academic Warning Status\nAcademic Warning Status applies to students in grades 5-8. For grades K-4, teachers meet with parents.\nA 5-8 student is placed on warning when they fail 2 subjects.\n${q}`;
    expect(quoteGradeBand(q, q, page)).toEqual([5, 8]);
    expect(at(ilRecess, parseSchool(k8), q, page)?.level).toBe("clear");
    expect(at(ilRecess, parseSchool(k4), q, page)).toBeNull();
  });

  it("grades named in the quote itself limit it the same way", () => {
    const q = "Students in grades 6-8 who are tardy will lose recess for that day.";
    expect(at(ilRecess, parseSchool(k8), q, q)).toBeNull(); // 6-8 is outside the K-5 law
  });

  it("Dunlap: recess taken away 'for unsafe behavior' is only a maybe, with the note", () => {
    const q = "Recess detentions are given by the teacher or the Administration for unsafe behavior and are served during recess.";
    const finding = at(ilRecess, parseSchool(ilSchool), q, q);
    expect(finding?.level).toBe("possible");
    expect(finding?.note).toContain("broader than the law's exception");
    const threat = "Recess detentions are given for unsafe behavior that is an immediate threat to the safety of others, during recess.";
    expect(at(ilRecess, parseSchool(ilSchool), threat, threat)?.note).toBeUndefined();
  });
});
