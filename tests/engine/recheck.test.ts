// Re-check (scripts/recheck.ts + engine/recheck.ts): "fixed" only when a re-read shows the text gone, never from a
// failed download, a missing file, or a newer school year's handbook.
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RuleCardSchema, SchoolResultSchema, type Doc, type Finding, type Passage, type Reading, type School } from "@/lib/schema";
import { decide } from "@/engine/decide";
import { classifyDownload, decideFinding, normalizeForMatch, quoteStillThere, recheckFields, textHash } from "@/engine/recheck";
import { readCurrentDocIds } from "@/engine/current-picks";
import { recheck, readState, type Downloader } from "@/scripts/recheck";
import { buildPublicData } from "@/scripts/build-public-data";

const card = RuleCardSchema.parse(JSON.parse(readFileSync(join(__dirname, "../../engine/cards/recess-punishment.json"), "utf8")));
const school = { cds: "99000000000001", name: "Maple Sample School", district: "Maple Sample District", districtCds: "99000000000000", county: "Sample", city: "Sample", gradeLow: "K", gradeHigh: "5", charter: false, website: null, lat: null, lng: null } satisfies School;
const QUOTE = "Students who repeatedly disrupt class will sit out at recess.";
const doc: Doc = { id: "0123456789abcdef", cds: school.cds, districtCds: school.districtCds, scope: "school", url: "https://maple.example.org/handbook.pdf", title: "Maple Parent Student Handbook 2025-26", schoolYear: "2025-26", fetchedAt: "2026-11-25T00:00:00.000Z", kind: "pdf", pages: 3, textStatus: "ok", lang: "en" };
const oldPages: Passage[] = [
  { docId: doc.id, page: 1, text: "Student handbook\nWelcome to Maple." },
  { docId: doc.id, page: 2, text: `Behavior\n${QUOTE}` },
  { docId: doc.id, page: 3, text: "Contact the office." },
];
const conflict = (quote: string): Reading => ({ verdict: "conflict", quote, isPunishment: true, gradesNamed: null, safetyExceptionOnly: false, why: "test" });
const NOW = "2026-11-27T12:00:00.000Z";

const version = (id: string, page2: string, extra: Partial<Doc> = {}) => {
  const next: Doc = { ...doc, id, fetchedAt: NOW, ...extra };
  return { doc: next, pages: [{ docId: id, page: 1, text: oldPages[0].text }, { docId: id, page: 2, text: page2 }, { docId: id, page: 3, text: oldPages[2].text }] };
};

let dataDir: string;
beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "btb-recheck-"));
  await mkdir(join(dataDir, "text"), { recursive: true });
  await mkdir(join(dataDir, "raw"), { recursive: true });
  const finding = decide({ reading: conflict(QUOTE), passage: oldPages[1], doc, school, card, now: "2026-11-25T00:00:00.000Z" })!;
  await writeFile(join(dataDir, "schools.json"), JSON.stringify([school]));
  await writeFile(join(dataDir, "documents.jsonl"), `${JSON.stringify(doc)}\n`);
  await writeFile(join(dataDir, "text", `${doc.id}.jsonl`), oldPages.map(({ page, text }) => JSON.stringify({ page, text })).join("\n") + "\n");
  await writeFile(join(dataDir, "findings.jsonl"), `${JSON.stringify(finding)}\n`);
  await writeFile(join(dataDir, "raw/doc-links.jsonl"), `${JSON.stringify({ docId: doc.id, scope: "school", cds: [school.cds], districtCds: school.districtCds, site: "https://maple.example.org/", url: doc.url })}\n`);
});
afterEach(async () => { await rm(dataDir, { recursive: true, force: true }); });

/** A fake download that also writes the new version's text, as the pipeline does. */
const serve = (outcome: Awaited<ReturnType<Downloader>>): Downloader => async () => {
  if (outcome.kind === "ok") await writeFile(join(dataDir, "text", `${outcome.doc.id}.jsonl`), outcome.pages.map(({ page, text }) => JSON.stringify({ page, text })).join("\n") + "\n");
  return outcome;
};
/** A fake engine: the new version gets a finding only when `quote` is given. */
const engine = (quote: string | null) => async (ids: string[]) => {
  if (!quote) return;
  const lines = (await readFile(join(dataDir, "documents.jsonl"), "utf8")).split("\n").filter(Boolean).map((line) => JSON.parse(line) as Doc);
  for (const id of ids) {
    const next = lines.find((line) => line.id === id)!;
    const found = decide({ reading: conflict(quote), passage: { docId: id, page: 2, text: `Behavior\n${quote}` }, doc: next, school, card, now: NOW })!;
    await writeFile(join(dataDir, "findings.jsonl"), `${await readFile(join(dataDir, "findings.jsonl"), "utf8")}${JSON.stringify(found)}\n`);
  }
};
const build = async () => {
  const outputDir = join(dataDir, "out");
  const built = await buildPublicData({ dataDir, outputDir, now: NOW });
  const result = SchoolResultSchema.parse(JSON.parse(await readFile(join(outputDir, "results", `${school.cds}.json`), "utf8")));
  return { index: built.index, findings: result.findings as Finding[] };
};

describe("re-check rules", () => {
  it("matches quotes across line breaks, case and punctuation", () => {
    expect(normalizeForMatch("Sit-out at\nRECESS.")).toBe("sit out at recess");
    expect(quoteStillThere(QUOTE, `blah ${QUOTE.toUpperCase().replace(/ /g, "\n")} blah`)).toBe(true);
    expect(textHash(oldPages)).toBe(textHash(oldPages.map((page) => ({ text: page.text.replace(/\n/g, "  ") }))));
  });
  it("classifies downloads; a failure or a thin version is never a change", () => {
    expect(classifyDownload(doc, oldPages, { kind: "failed", detail: "network" })).toBe("failed");
    expect(classifyDownload(doc, oldPages, { kind: "missing", status: 404, detail: "HTTP 404" })).toBe("missing");
    const same = version("1111111111111111", oldPages[1].text);
    expect(classifyDownload(doc, oldPages, { kind: "ok", ...same, likelyHandbook: true })).toBe("unchanged"); // new bytes, same words
    const edited = version("2222222222222222", "Behavior\nStudents keep recess.");
    expect(classifyDownload(doc, oldPages, { kind: "ok", ...edited, likelyHandbook: true })).toBe("changed");
    expect(classifyDownload(doc, oldPages, { kind: "ok", ...edited, likelyHandbook: false })).toBe("unreadable");
    expect(classifyDownload(doc, oldPages, { kind: "ok", doc: { ...edited.doc, textStatus: "scanned" }, pages: edited.pages, likelyHandbook: true })).toBe("unreadable");
    expect(classifyDownload(doc, oldPages, { kind: "ok", ...version("3333333333333333", "x", { schoolYear: "2026-27" }), likelyHandbook: true })).toBe("newer-year");
  });
  it("decides one finding: still there, fixed, or replaced by a reworded conflict", () => {
    expect(decideFinding({ quote: QUOTE, ruleId: card.id }, oldPages[1].text, `x ${QUOTE} y`, [])).toBe("still-there");
    expect(decideFinding({ quote: QUOTE, ruleId: card.id }, oldPages[1].text, "Students keep recess.", [])).toBe("fixed");
    expect(decideFinding({ quote: QUOTE, ruleId: card.id }, oldPages[1].text, "Recess is taken away.", [{ ruleId: card.id }])).toBe("replaced");
  });
  it("recheckFields: a missing file only sets sourceMissing, never fixed", () => {
    const docs = { [doc.id]: { url: doc.url, outcome: "missing" as const, lastTried: NOW, lastChecked: NOW, newDocId: null, detail: "HTTP 404" } };
    expect(recheckFields({ id: "a", docId: doc.id }, docs, {})).toEqual({ lastChecked: NOW, sourceMissing: true });
  });
});

describe("scripts/recheck end to end (fake downloads)", () => {
  it("unchanged → only lastChecked; nothing is fixed", async () => {
    const summary = await recheck({ dataDir, now: NOW, download: serve({ kind: "ok", ...version(doc.id, oldPages[1].text), likelyHandbook: true }), runEngine: engine(null) });
    expect(summary.counts.unchanged).toBe(1);
    const { index, findings } = await build();
    expect(findings[0]).toMatchObject({ status: "open", lastChecked: NOW });
    expect(findings[0].fixedSeenOn).toBeUndefined();
    expect(index.counts.handbooksFixed).toBe(0);
  });

  it("quote gone and the rule no longer flagged → fixed, shown on the school with the date, counted once", async () => {
    const fixed = version("4444444444444444", "Behavior\nStudents always keep their recess time.");
    const summary = await recheck({ dataDir, now: NOW, download: serve({ kind: "ok", ...fixed, likelyHandbook: true }), runEngine: engine(null) });
    expect(summary).toMatchObject({ counts: { changed: 1 }, findings: { fixed: 1 } });
    expect(await readCurrentDocIds(dataDir)).toEqual(new Set([fixed.doc.id])); // the new version replaced the old file
    const { index, findings } = await build();
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ status: "fixed", fixedSeenOn: "2026-11-27", quote: QUOTE });
    expect(index.counts).toMatchObject({ handbooksFixed: 1, handbooksWithConflict: 0 });
    expect(Object.values((await readState(dataDir)).findings)[0]).toMatchObject({ outcome: "fixed", fixedSeenOn: "2026-11-27" });
  });

  it("quote still in the new version → open", async () => {
    const edited = version("5555555555555555", `Behavior\nNew intro sentence.\n${QUOTE}`);
    const summary = await recheck({ dataDir, now: NOW, download: serve({ kind: "ok", ...edited, likelyHandbook: true }), runEngine: engine(QUOTE) });
    expect(summary.findings).toEqual({ "still-there": 1, fixed: 0, replaced: 0 });
    const { index, findings } = await build();
    expect(findings.map((finding) => finding.status)).toEqual(["open"]);
    expect(findings[0].docId).toBe(edited.doc.id);
    expect(index.counts.handbooksFixed).toBe(0);
  });

  it("reworded but still a conflict → replaced, not fixed", async () => {
    const reworded = "Students who disrupt class lose recess for a week.";
    const summary = await recheck({ dataDir, now: NOW, download: serve({ kind: "ok", ...version("6666666666666666", `Behavior\n${reworded}`), likelyHandbook: true }), runEngine: engine(reworded) });
    expect(summary.findings).toEqual({ "still-there": 0, fixed: 0, replaced: 1 });
    const { index, findings } = await build();
    expect(findings.map((finding) => [finding.quote, finding.status])).toEqual([[reworded, "open"]]);
    expect(index.counts.handbooksFixed).toBe(0);
  });

  it("index counts use published cards only (a draft card's clear finding is not a conflict)", async () => {
    const draft = { ...JSON.parse((await readFile(join(dataDir, "findings.jsonl"), "utf8")).trim()), id: "x:draft", ruleId: "immigration-questions", docId: doc.id }; // a card that is still a draft
    const { index: before } = await build();
    await writeFile(join(dataDir, "findings.jsonl"), `${await readFile(join(dataDir, "findings.jsonl"), "utf8")}${JSON.stringify(draft)}\n`);
    const { index: after, findings } = await build();
    expect(after.counts.handbooksWithConflict).toBe(before.counts.handbooksWithConflict);
    expect(findings.map((finding) => finding.ruleId)).toEqual(["recess-punishment"]);
  });

  it("404 → sourceMissing, still open, not fixed", async () => {
    const summary = await recheck({ dataDir, now: NOW, download: serve({ kind: "missing", status: 404, detail: "HTTP 404" }), runEngine: engine(null) });
    expect(summary.counts.missing).toBe(1);
    const { index, findings } = await build();
    expect(findings[0]).toMatchObject({ status: "open", sourceMissing: true, lastChecked: NOW });
    expect(index.counts.handbooksFixed).toBe(0);
  });

  it("a failed download changes nothing (no lastChecked, not fixed)", async () => {
    const summary = await recheck({ dataDir, now: NOW, download: serve({ kind: "failed", detail: "network: timeout" }), runEngine: engine(null) });
    expect(summary.counts.failed).toBe(1);
    expect((await readState(dataDir)).docs[doc.id]).toMatchObject({ outcome: "failed", lastChecked: null });
    const { findings } = await build();
    expect(findings[0].status).toBe("open");
    expect(findings[0].lastChecked).toBeUndefined();
  });

  it("a newer school year's handbook is a new document beside the old one, not a fix", async () => {
    const newer = version("7777777777777777", "Behavior\nStudents always keep their recess time.", { schoolYear: "2026-27", title: "Maple Parent Student Handbook 2026-27" });
    const summary = await recheck({ dataDir, now: NOW, download: serve({ kind: "ok", ...newer, likelyHandbook: true }), runEngine: engine(null) });
    expect(summary.counts["newer-year"]).toBe(1);
    expect(summary.findings.fixed).toBe(0);
    expect(await readCurrentDocIds(dataDir)).toEqual(new Set([doc.id, newer.doc.id]));
    const { index, findings } = await build();
    expect(findings.map((finding) => finding.status)).toEqual(["open"]);
    expect(index.counts.handbooksFixed).toBe(0);
  });
});
