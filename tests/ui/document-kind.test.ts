// The kind of each saved file, and the words each kind gets on the pages.
import { describe, expect, test, vi } from "vitest";
import { POST as check } from "@/app/api/check/route";
import type { Doc, SchoolResult } from "@/lib/schema";
import { getSchoolDetail } from "@/lib/api/data";
import { loadAskSchool } from "@/lib/ask/school";
import { pickExamples, shareText } from "@/lib/ui/check-view";
import { loadAllResults, loadSchool } from "@/lib/ui/data";
import kindsFile from "@/lib/ui/document-kinds.json";
import { DOCUMENT_KINDS, docsWithFindings, documentClaim, schoolClaim, type DocumentKind } from "@/lib/ui/document-kind";
import { districtDocumentLine, docsHeading, nothingFoundWords, onlyOtherDocuments, schoolDescription, whoseDocument } from "@/lib/ui/document-words";
import { handbookTitle, whoseHandbook } from "@/lib/ui/doc-title";
import { translator, type Lang } from "@/lib/ui/i18n";
import { schoolStatus } from "@/lib/ui/school-status";
import { loadStateResults } from "@/lib/ui/state-data";
import { OTHER_STATES } from "@/lib/ui/states";

const kinds: Record<string, string> = kindsFile.kinds;
const LANGS: Lang[] = ["en", "es"];
const allResults = [...loadAllResults(), ...OTHER_STATES.flatMap((s) => loadStateResults(s))];
const idOf = (kind: DocumentKind) => Object.keys(kinds).find((id) => kinds[id] === kind);

function doc(id: string, over: Partial<Doc> = {}): Doc {
  return {
    id, cds: "1", districtCds: "1", scope: "school", url: "https://example.org/a.pdf", title: "A guide", schoolYear: null,
    fetchedAt: "2026-12-01T00:00:00Z", kind: "pdf", pages: 2, textStatus: "ok", lang: "en", ...over,
  };
}
const result = (docs: Doc[], over: Partial<SchoolResult> = {}): SchoolResult => ({
  cds: "1", state: "none_found", findings: [], docs, checkedAt: "2026-12-01T00:00:00Z", ...over,
});
const HANDBOOK = doc("0000000000000000");
const names = { school: "Oak School", district: "Oak District" };

describe("the kinds file", () => {
  test("every listed document has a known kind, and nothing else is in the file", () => {
    const missing = kindsFile.listed.filter((id) => !(DOCUMENT_KINDS as readonly string[]).includes(kinds[id]));
    expect(missing).toEqual([]);
    expect(Object.keys(kinds).sort()).toEqual([...kindsFile.listed].sort());
    expect(new Set(kindsFile.listed).size).toBe(kindsFile.listed.length);
  });

  test("every listed document is still a file behind a published school page", () => {
    const live = new Set(allResults.flatMap((r) => r.docs.map((d) => d.id)));
    expect(kindsFile.listed.filter((id) => !live.has(id))).toEqual([]);
  });

  test("the file says the labels are an AI's, and holds only ids and kinds", () => {
    expect(Object.keys(kindsFile).sort()).toEqual(["kinds", "listed", "note"]);
    expect(kindsFile.note).toContain("not by a person");
    expect(kindsFile.listed.every((id) => /^[0-9a-f]{16}$/.test(id))).toBe(true);
  });
});

describe("what each kind lets a page say", () => {
  test.each([
    ["handbook", "handbook"],
    ["policy", "other_document"],
    ["not_handbook", "other_document"],
    ["other_school", "unconfirmed"],
    ["spam", "unconfirmed"],
    ["unclear", "unconfirmed"],
    ["a new word", "unconfirmed"],
  ])("%s -> %s", (kind, claim) => {
    expect(documentClaim("x", { x: kind })).toBe(claim);
    expect(schoolClaim(result([doc("x")]), { x: kind })).toBe(claim);
  });

  test("a file that is not listed is a handbook", () => expect(documentClaim("x", {})).toBe("handbook"));

  test("the best document that was read decides; a scan that was never read does not count", () => {
    const k = { a: "not_handbook", b: "unclear", h: "handbook" };
    expect(schoolClaim(result([doc("a"), doc("h")]), k)).toBe("handbook");
    expect(schoolClaim(result([doc("a"), doc("h", { textStatus: "scanned" })]), k)).toBe("other_document");
    expect(schoolClaim(result([doc("a"), doc("b")]), k)).toBe("other_document");
    expect(schoolClaim(result([doc("b"), doc("h", { textStatus: "failed" })]), k)).toBe("unconfirmed");
  });

  test("a file with a published finding keeps its name and its line, whatever its kind", () => {
    for (const r of allResults) {
      const withFinding = docsWithFindings(r.findings);
      for (const d of r.docs.filter((x) => withFinding.has(x.id))) {
        expect(handbookTitle(d, "en")).toEqual(handbookTitle({ ...d, id: undefined }, "en"));
        expect(whoseDocument(d, r, "Oak District", "we", "en")).toBe(whoseHandbook(d, "Oak District", "en"));
      }
    }
  });

  test("a school with a finding on a file that is not a handbook keeps its whole list as it was", () => {
    const held = allResults.filter((r) => [...docsWithFindings(r.findings)].some((id) => documentClaim(id) !== "handbook"));
    for (const r of held) {
      expect(docsHeading(r, "en")).toBe(translator("en").t("school.docsLabel"));
      for (const d of r.docs) expect(whoseDocument(d, r, "Oak District", "we", "en")).toBe(whoseHandbook(d, "Oak District", "en"));
    }
  });

  test("a school with a published finding keeps its wording", () => {
    const withFinding = allResults.filter((r) => r.findings.some((f) => f.status !== "hidden"));
    expect(withFinding.length).toBeGreaterThan(0);
    for (const r of withFinding) {
      expect(schoolClaim(r)).toBe("handbook");
      expect(["clear", "possible", "fixed"]).toContain(schoolStatus(r));
    }
  });
});

describe.each(LANGS)("the words (%s)", (lang) => {
  const { t } = translator(lang);
  const usual = t("school.noneBody");
  const other = idOf("not_handbook") as string;
  const policy = idOf("policy") as string;
  const unclear = idOf("unclear") as string;

  test("handbook: the wording stays", () => {
    const r = result([HANDBOOK]);
    expect(nothingFoundWords(r, usual, "we", lang)).toEqual({ title: t("school.noneTitle"), body: usual });
    expect(schoolDescription(r, names, "usual", lang)).toBe("usual");
    expect(docsHeading(r, lang)).toBe(t("school.docsLabel"));
    expect(whoseDocument(HANDBOOK, r, "Oak District", "we", lang)).toBe(t("school.ownHandbook"));
    expect(districtDocumentLine(HANDBOOK, [r], lang)).toBe(t("district.scopeSchool"));
    expect(schoolStatus(r)).toBe("none_found");
  });

  test.each([other, policy])("another document (%s): it says so, on every line", (id) => {
    const d = doc(id);
    const r = result([d]);
    const start = lang === "en" ? "We read a document from this school's website, not its handbook." : "Leímos un documento del sitio web de esta escuela, no su manual.";
    expect(nothingFoundWords(r, usual, "we", lang).body.startsWith(start)).toBe(true);
    expect(nothingFoundWords(r, usual, "i", lang).body).toBe(t("docKind.otherBody.i.school"));
    expect(schoolDescription(r, names, "usual", lang)).toBe(t("docKind.metaOther.school", names));
    expect(docsHeading(r, lang)).toBe(t("docKind.docsLabel"));
    expect(whoseDocument(d, r, "Oak District", "we", lang)).toBe(t("docKind.line.school"));
    expect(districtDocumentLine(d, [r], lang)).toBe(t("docKind.districtLine.school"));
    expect(schoolStatus(r)).toBe("other_document");
  });

  test("a district's document is not said to be from the school's website", () => {
    const r = result([doc(other, { scope: "district" })]);
    expect(nothingFoundWords(r, usual, "we", lang).body).toBe(t("docKind.otherBody.we.district"));
    expect(schoolDescription(r, names, "usual", lang)).toBe(t("docKind.metaOther.district", names));
  });

  test("can't tell: nothing is claimed", () => {
    const d = doc(unclear);
    const r = result([d]);
    expect(nothingFoundWords(r, usual, "we", lang)).toEqual({ title: t("docKind.unconfirmedTitle.we"), body: t("docKind.unconfirmedBody.we") });
    expect(schoolDescription(r, names, "usual", lang)).toBe(t("docKind.metaUnconfirmed", names));
    expect(whoseDocument(d, r, "Oak District", "we", lang)).toBe(t("docKind.lineUnconfirmed.we"));
    expect(schoolStatus(r)).toBe("unconfirmed");
  });

  test("a file that isn't a handbook never gets a handbook's name", () => {
    const file = { title: "parent-handbook_2023-24.pdf", url: "https://example.org/parent-handbook_2023-24.pdf" };
    expect(handbookTitle({ ...file, id: HANDBOOK.id }, lang).title).toContain(t("docTitle.kind.parent"));
    expect(handbookTitle({ ...file, id: other }, lang).title).toContain(t("docTitle.kind.document"));
  });
});

test("the API and Ask follow the same kinds", () => {
  const others = loadAllResults().filter((x) => schoolStatus(x) === "other_document").slice(0, 5);
  expect(others.length).toBeGreaterThan(0);
  for (const r of others) {
    expect(getSchoolDetail(r.cds, "CA").handbookStatus).toBe("other_document");
    expect(loadAskSchool("ca", r.cds)?.ctx.docs).toEqual([]);
  }
  const read = loadAllResults().find((r) => schoolStatus(r) === "none_found") as SchoolResult;
  expect(getSchoolDetail(read.cds, "CA").handbookStatus).toBe("none_found");
});

/** What /check answers for a saved link, without any AI. */
async function savedAnswer(url: string): Promise<{ notHandbook?: boolean; findings: unknown[] }> {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  const res = await check(new Request("https://example.test/api/check", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }),
  }));
  const events = (await res.text()).trim().split("\n").map((line) => JSON.parse(line));
  return events.find((e) => e.type === "result");
}

test("/check says a saved file isn't a handbook, and only then", async () => {
  const live = loadAllResults();
  const other = live.find((r) => schoolStatus(r) === "other_document") as SchoolResult;
  const usual = live.find((r) => schoolStatus(r) === "none_found" && r.docs[0].textStatus === "ok") as SchoolResult;
  const file = other.docs.find((d) => documentClaim(d.id) === "other_document") as Doc;
  expect(await savedAnswer(file.url)).toMatchObject({ notHandbook: true, findings: [] });
  expect(await savedAnswer(usual.docs[0].url)).toMatchObject({ notHandbook: false });
});

test.each(LANGS)("the copied result calls a file that isn't a handbook a file (%s)", (lang) => {
  const tr = translator(lang);
  const input = { link: "https://example.org/a.pdf", findings: [], rules: {}, laws: [], pagesRead: 2, checkedOn: "Dec 25", siteUrl: "https://example.org" };
  const file = shareText({ ...input, notHandbook: true }, tr);
  expect(file).toContain(tr.t("check.share.linkFile", { url: input.link }));
  expect(file).toContain(tr.t("check.share.noneFile", { laws: "" }));
  expect(file).not.toContain(tr.t("check.share.link", { url: input.link }));
  expect(shareText(input, tr)).toContain(tr.t("check.share.link", { url: input.link }));
});

test("the example of a clean handbook on /check is a handbook", () => {
  const clean = pickExamples(loadAllResults(), loadSchool).find((e) => e.kind === "clean");
  expect(clean).toBeDefined();
  expect(documentClaim(clean?.doc?.id ?? "")).toBe("handbook");
});

test("a district is described as having no handbook only when every read school there has none", () => {
  const other = idOf("not_handbook") as string;
  expect(onlyOtherDocuments([result([doc(other)]), null])).toBe(true);
  expect(onlyOtherDocuments([result([doc(other)]), result([HANDBOOK])])).toBe(false);
  expect(onlyOtherDocuments([null])).toBe(false);
});

test("no published page says a handbook was read when every read file is something else", () => {
  const wrong = allResults.filter((r) => {
    const read = r.docs.filter((d) => d.textStatus === "ok");
    return r.state === "none_found" && read.every((d) => documentClaim(d.id) !== "handbook") && schoolStatus(r) === "none_found";
  });
  expect(wrong.map((r) => r.cds)).toEqual([]);
});
