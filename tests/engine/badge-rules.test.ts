// The four planner rules from Nov 26: lunch-only → possible, ids carry the school, one finding per page, handbook year.
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RuleCardSchema, SchoolResultSchema, type Doc, type Finding, type Reading, type School } from "@/lib/schema";
import { decide, dedupeFindings, findingId, legacyFindingId, maybeNote, onePerPage } from "@/engine/decide";
import { hasNewerUnreadHandbook } from "@/engine/handbook";
import { buildPublicData } from "@/scripts/build-public-data";

const card = RuleCardSchema.parse(JSON.parse(readFileSync(join(__dirname, "../../engine/cards/recess-punishment.json"), "utf8")));
const school = { cds: "99000000000001", name: "Maple Sample School", district: "Maple Sample District", districtCds: "99000000000000", county: "Sample", city: "Sample", gradeLow: "K", gradeHigh: "5", charter: false, website: null, lat: null, lng: null } satisfies School;
const doc: Doc = { id: "0123456789abcdef", cds: school.cds, districtCds: school.districtCds, scope: "school", url: "https://maple.example.org/handbook-2025-26.pdf", title: "Maple Parent Student Handbook 2025-26", schoolYear: "2025-26", fetchedAt: "2026-11-25", kind: "pdf", pages: 40, textStatus: "ok", lang: "en" };
const conflict = (quote: string): Reading => ({ verdict: "conflict", quote, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "test" });
const find = (quote: string, page = 3, text = quote) => decide({ reading: conflict(quote), passage: { docId: doc.id, page, text }, doc, school, card });
const MEAL_NOTE = "The law treats meal time separately from recess; this one is a maybe.";

describe("lunch-only recess loss is a maybe (EC 49056(c): recess is separate from meal times)", () => {
  it("only lunch recess → possible, with the planner's note", () => {
    const finding = find("Students who break the rules will lose their lunch recess for one day.");
    expect(finding).toMatchObject({ level: "possible", note: MEAL_NOTE });
    expect(find("Repeated tardies result in loss of noon recess and a call home.")).toMatchObject({ level: "possible", note: MEAL_NOTE });
    expect(find("Detention is served during recess at lunch in the office.")).toMatchObject({ level: "possible" });
    expect(find("Students will spend their lunch time and lunch recess in the Reflection Room the following day.")).toMatchObject({ level: "possible", note: MEAL_NOTE });
  });
  it("a recess loss that is not only at lunch stays clear", () => {
    expect(find("Students may lose morning recess or lunch recess for repeated misbehavior.")).toMatchObject({ level: "clear" });
    expect(find("Your child is responsible for all consequences such as loss of morning and lunch recess and campus beautification.")).toMatchObject({ level: "clear" });
    expect(find("Loss of snack recess or lunch recess as a consequence.")).toMatchObject({ level: "clear" });
    expect(find("Consequences: loss of recess, lunch recess, or free time for repeated misbehavior.")).toMatchObject({ level: "clear" });
    expect(find("Lunch Detention ● Usually served during the next lunch and recess period.")).toMatchObject({ level: "clear" });
    expect(find("Students who repeatedly disrupt class will sit out at recess.")?.note).toBeUndefined();
  });
  it("maybeNote works on plurals and hyphens", () => {
    expect(maybeNote("Loss of lunch-recesses for a week as a consequence.", card)).toBe(MEAL_NOTE);
    expect(maybeNote("Loss of recess for a week as a consequence.", card)).toBeNull();
  });
});

describe("finding ids include the school code", () => {
  it("new id = school + file + rule + page, the old id stays in formerIds", () => {
    const quote = "Students who repeatedly disrupt class will sit out at recess.";
    const finding = find(quote, 7)!;
    expect(finding.id).toBe(`${school.cds}:${doc.id}:recess-punishment:p7`);
    expect(finding.id).toBe(findingId(school.cds, doc.id, card.id, 7));
    expect(finding.id).toMatch(/^[\w:.-]+$/); // safe for the report form and URLs
    expect(finding.formerIds).toEqual([legacyFindingId(doc.id, card.id, 7, quote)]);
    expect(finding.handbookYear).toBe("2025-26");
  });
  it("old findings without the new fields get the new id when deduped, and keep their old id", () => {
    const old = { ...find("Students who repeatedly disrupt class will sit out at recess.", 2)!, id: "0123456789abcdef:recess-punishment:2:Students who repeatedly disrupt", formerIds: undefined } as Finding;
    const [out] = dedupeFindings([old]);
    expect(out.id).toBe(findingId(school.cds, doc.id, card.id, 2));
    expect(out.formerIds).toEqual(["0123456789abcdef:recess-punishment:2:Students who repeatedly disrupt"]);
  });
});

describe("one finding per school + file + page (Berkeley p.67)", () => {
  const page = [
    "Recess Restriction Policy. A teacher may restrict recess for students who repeatedly break class rules.",
    "Students on recess restriction will sit out at recess on the bench for up to three days.",
    "Recess restriction is recorded and parents are told when recess is taken away.",
  ];
  const text = page.join(" ");
  it("keeps the strongest quote and lists the others as alsoOnPage", () => {
    const findings = page.map((quote) => find(quote, 67, text)!);
    const lunch = find("Students who break the lunch rules lose lunch recess.", 67, `${text} Students who break the lunch rules lose lunch recess.`)!;
    const out = dedupeFindings([lunch, ...findings]);
    expect(out).toHaveLength(1);
    expect(out[0].level).toBe("clear");
    expect(out[0].quote).toBe(page[1]); // clear and longest
    expect(out[0].alsoOnPage?.map((other) => other.quote)).toEqual([page[0], page[2], "Students who break the lunch rules lose lunch recess."]);
    expect(out[0].alsoOnPage?.at(-1)).toMatchObject({ level: "possible", note: MEAL_NOTE });
    expect(out[0].formerIds).toHaveLength(4);
    // Running it again changes nothing (the build dedupes twice).
    expect(dedupeFindings(out)).toEqual(out);
  });
  it("overlapping quotes are the same words, not an extra quote", () => {
    const long = "Students on recess restriction will sit out at recess on the bench for up to three days.";
    const out = onePerPage([find(long, 67, text)!, find("will sit out at recess on the bench for up to three days.", 67, text)!]);
    expect(out).toHaveLength(1);
    expect(out[0].alsoOnPage).toBeUndefined();
  });
  it("different pages stay separate findings", () => {
    const quote = "Students who repeatedly disrupt class will sit out at recess.";
    expect(dedupeFindings([find(quote, 1)!, find(quote, 2)!])).toHaveLength(2);
  });
});

describe("handbook year: a newer handbook on the same site that we could not read", () => {
  const district: Doc = { ...doc, id: "8c69e02bafec65d5", cds: null, scope: "district", url: "http://www.berkeley.example.net/wp-content/uploads/2025/08/2025-2026-Parent-Student-Handbook.pdf", title: "2025-2026 Parent–Student Handbook" };
  const flipBook: Doc = { ...district, id: "375e5f98122c30d1", url: "https://www.berkeley.example.net/3d-flip-book/2026-27-parent-student-handbook/", title: "2026-27 Parent–Student Handbook", schoolYear: "2026-27", kind: "html", pages: 2 };
  it("Berkeley shape: the 2026-27 flip-book was not read → newerVersionUnread", () => {
    expect(hasNewerUnreadHandbook(district, [district, flipBook], new Set([district.id]))).toBe(true);
  });
  it("not when the newer one was read, is older, is another district's, or is not a handbook", () => {
    expect(hasNewerUnreadHandbook(district, [district, flipBook], new Set([district.id, flipBook.id]))).toBe(false);
    expect(hasNewerUnreadHandbook(flipBook, [district, flipBook], new Set())).toBe(false);
    expect(hasNewerUnreadHandbook(district, [{ ...flipBook, districtCds: "11111111111111" }], new Set())).toBe(false);
    expect(hasNewerUnreadHandbook(district, [{ ...flipBook, title: "Annual Notice to Parents 2026", url: "https://www.berkeley.example.net/notice-2026.pdf" }], new Set())).toBe(false);
    // Chula Vista shape: another school's newer handbook on the shared district file host does not count.
    const own: Doc = { ...doc, url: "https://files.example.net/cv/casillas-2025-26.pdf" };
    expect(hasNewerUnreadHandbook(own, [{ ...own, id: "1111111111111111", cds: "99000000000009", schoolYear: "2026-27", pages: 1, title: "Rice Parent Handbook 2026-27", url: "https://files.example.net/cv/rice-2026-27.pdf" }], new Set())).toBe(false);
    // A newer handbook whose text we could read (25 pages) is not "unread", even if it was not picked.
    expect(hasNewerUnreadHandbook(district, [{ ...flipBook, pages: 25 }], new Set())).toBe(false);
    // Text that failed counts as unread.
    expect(hasNewerUnreadHandbook(district, [{ ...flipBook, pages: 0, textStatus: "failed" }], new Set())).toBe(true);
  });

  it("the build stores handbookYear + newerVersionUnread, maps old ids, and reads the badge from bench.json", async () => {
    const dataDir = await mkdtemp(join(tmpdir(), "btb-badge-rules-"));
    const outputDir = join(dataDir, "out");
    const dependent: School = { ...school, cds: "99000000000002", name: "Dependent Sample Charter", charter: true };
    const quote = "Students who repeatedly disrupt class will sit out at recess.";
    const passage = { docId: district.id, page: 67, text: `Student handbook\n${quote}` };
    const source = decide({ reading: conflict(quote), passage, doc: district, school, card })!;
    try {
      await mkdir(join(dataDir, "text"), { recursive: true });
      await mkdir(join(dataDir, "raw/directory"), { recursive: true });
      await writeFile(join(dataDir, "schools.json"), JSON.stringify([school, dependent]));
      await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(district)}\n${JSON.stringify(flipBook)}\n`);
      await writeFile(join(dataDir, "text", `${district.id}.jsonl`), `${JSON.stringify(passage)}\n`);
      await writeFile(join(dataDir, "findings.jsonl"), `${JSON.stringify(source)}\n`);
      await writeFile(join(dataDir, "raw/doc-links.jsonl"), `${JSON.stringify({ docId: district.id, scope: "district", cds: [], districtCds: school.districtCds })}\n`);
      await writeFile(join(dataDir, "raw/directory/pubschls-2026-11-25.txt"), `CDSCode\tFundingType\n${dependent.cds}\tLocally funded\n`);

      const built = await buildPublicData({ dataDir, outputDir, now: "2026-11-26T12:00:00.000Z" });
      expect(built.index.benchmarked).toBe(false);
      const own = SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${school.cds}.json`), "utf8")));
      const charter = SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${dependent.cds}.json`), "utf8")));
      expect(own.findings[0]).toMatchObject({ id: findingId(school.cds, district.id, card.id, 67), handbookYear: "2025-26", newerVersionUnread: true });
      const legacy = legacyFindingId(district.id, card.id, 67, quote);
      expect(charter.findings[0]).toMatchObject({ id: findingId(dependent.cds, district.id, card.id, 67), formerIds: [`${legacy}:school:${dependent.cds}`], newerVersionUnread: true });
      const ids = JSON.parse(await readFile(join(outputDir, "finding-ids.json"), "utf8"));
      expect(ids[legacy]).toBe(own.findings[0].id);
      expect(ids[`${legacy}:school:${dependent.cds}`]).toBe(charter.findings[0].id);

      await writeFile(join(outputDir, "bench.json"), JSON.stringify({ gate: { passed: true } }));
      expect((await buildPublicData({ dataDir, outputDir, now: "2026-11-26T12:00:00.000Z" })).index.benchmarked).toBe(true);
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  });
});
