// Multi-page web handbooks, picking by content, and append-only documents.jsonl. No network: a made-up
// district site is served by a fake fetcher. All names are made up.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Doc } from "@/lib/schema";
import { bookRootOf, fetchBook, isUnder, pathsBetween } from "@/pipeline/fetch/book";
import { contentScore } from "@/pipeline/fetch/pick";
import { chooseFetchList, fetchAll, nameFromPath, pickDocs, splitLongPages, writeOutputs, type FetchItem, type LedgerEntry } from "@/pipeline/fetch/run";
import type { CandidateLine } from "@/pipeline/find/run";
import { PoliteClient, type Fetcher } from "@/pipeline/lib/http";
import { extractHtml } from "@/pipeline/text/extract";

const S = "https://www.madeup-usd.example.org";
const B = `${S}/families/family-handbook`;
const filler = (topic: string) => `${topic}. ${"This section explains the rules families should know about this topic. ".repeat(4)}`;
const page = (title: string, body: string, links: [string, string][] = []) =>
  `<!doctype html><title>${title}</title><nav><a href="${B}/chapter-1-welcome">Chapter 1</a></nav>` +
  `<main><h1>${title}</h1><p>${body}</p><ul>${links.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join("")}</ul></main>`;

const SITE: Record<string, string> = {
  [`${S}/robots.txt`]: "User-agent: *\nAllow: /\n",
  // The root lists only chapters 1–2 (like the real site we saw); chapter 5 is found from a deep candidate link.
  [B]: page("Family Handbook", "Welcome to the Madeup family handbook.", [
    [`${B}/chapter-1-welcome`, "Chapter 1: Welcome"],
    [`${B}/chapter-2-attendance`, "Chapter 2: Attendance"],
    [`${B}/search-handbook`, "Search the handbook"],
    [`${S}/elsewhere`, "Not in the book"],
  ]),
  [`${B}/chapter-1-welcome`]: page("Chapter 1: Welcome", filler("Welcome letter")),
  [`${B}/chapter-2-attendance`]: page("Chapter 2: Attendance", "Short", [[`${B}/chapter-2-attendance/21-absences`, "2.1 Absences"]]),
  [`${B}/chapter-2-attendance/21-absences`]: page("2.1 Absences", filler("Absences")),
  [`${B}/chapter-5-student-behavior`]: page("Chapter 5: Student Behavior", "Contents", [
    [`${B}/chapter-5-student-behavior/51-expectations`, "5.1 Expectations of Behavior"],
    [`${B}/chapter-5-student-behavior/52-uniforms`, "5.2 School Uniforms"],
  ]),
  [`${B}/chapter-5-student-behavior/51-expectations`]: page("5.1 Expectations", filler("Students who break playground rules may sit out at recess")),
  [`${B}/chapter-5-student-behavior/52-uniforms`]: page("5.2 Uniforms", filler("Uniforms")),
};

function client(dir: string, calls: string[] = []): PoliteClient {
  const fetcher: Fetcher = async (url) => {
    calls.push(url);
    const body = SITE[url.replace(/\/$/, "")];
    if (body === undefined) return new Response("", { status: 404 });
    return new Response(body, { status: 200, headers: { "content-type": url.endsWith("robots.txt") ? "text/plain" : "text/html" } });
  };
  return new PoliteClient({ cacheDir: path.join(dir, "raw", "cache"), fetcher, minIntervalMs: 0 });
}

let dir: string;
const prev = process.env.DATA_DIR;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "btb-book-"));
  process.env.DATA_DIR = dir;
});
afterEach(() => {
  process.env.DATA_DIR = prev;
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("book paths", () => {
  it("finds the handbook root of a chapter page, and nothing for normal pages or files", () => {
    expect(bookRootOf(`${B}/chapter-5-student-behavior/52-uniforms`)).toBe(B);
    expect(bookRootOf(`${S}/families/news`)).toBeNull();
    expect(bookRootOf(`${S}/files/family-handbook.pdf`)).toBeNull();
    expect(isUnder(B, `${B}/chapter-1-welcome`)).toBe(true);
    expect(isUnder(B, `${S}/families/family-handbook-old`)).toBe(false);
    expect(isUnder(B, `${B}/search-handbook`)).toBe(false);
    expect(isUnder(B, `${S}:8443/families/family-handbook/chapter-1-welcome`)).toBe(false);
    expect(isUnder(B, `${B.replace("https:", "http:")}/chapter-1-welcome`)).toBe(true);
    expect(pathsBetween(B, `${B}/a/b`)).toEqual([B, `${B}/a`, `${B}/a/b`]);
  });
});

describe("fetchBook", () => {
  it("joins the chapter pages into one document in reading order and finds the behavior chapter", async () => {
    const { pages } = await fetchBook(client(dir), B, [`${B}/chapter-5-student-behavior/52-uniforms`]);
    const titles = pages.map((p) => p.title);
    // Root first, then chapters in order; table-of-contents pages with almost no text are not kept.
    expect(titles).toEqual(["Family Handbook", "Chapter 1: Welcome", "2.1 Absences", "5.1 Expectations", "5.2 Uniforms"]);
    expect(pages.find((p) => p.title === "5.1 Expectations")!.text).toContain("sit out at recess");
    expect(pages.some((p) => /elsewhere|search/.test(p.url))).toBe(false);
  });

  it("stops at the page cap, behavior pages first", async () => {
    const calls: string[] = [];
    const { pages, fetched } = await fetchBook(client(dir, calls), B, [`${B}/chapter-5-student-behavior/52-uniforms`], 4);
    expect(fetched).toBe(4);
    // seeds and their table-of-contents pages come first, then the behavior link, before attendance chapters
    expect(pages.map((p) => p.title)).toContain("5.1 Expectations");
    expect(calls.some((u) => u.includes("21-absences"))).toBe(false);
  });
});

const cand = (rank: number, url: string, kind: CandidateLine["kind"], score = 7): CandidateLine => ({
  scope: "district", cds: [], districtCds: "99000010000000", site: `${S}/`, rank, url, text: "", kind, score, reasons: [], foundOn: S,
});

describe("chooseFetchList with books", () => {
  it("puts every candidate page under one handbook path into one item", () => {
    const items = chooseFetchList([
      cand(1, `${B}/chapter-5-student-behavior/52-uniforms`, "html"),
      cand(2, `${B}/chapter-2-attendance/21-absences`, "html", 9),
      cand(3, `${S}/files/rules.pdf`, "pdf"),
    ]);
    expect(items).toHaveLength(2);
    const book = items.find((i) => i.book)!;
    expect(book.url).toBe(B);
    expect(book.book!.seeds).toHaveLength(2);
    expect(book.targets[0].score).toBe(9);
  });

  it("fetches a book once, writes one Doc with one page per web page, and a rerun downloads nothing", async () => {
    const items = chooseFetchList([cand(1, `${B}/chapter-5-student-behavior/52-uniforms`, "html")]);
    const calls: string[] = [];
    await fetchAll(items, 1, client(dir, calls));
    const { docs, links } = writeOutputs(items);
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatchObject({ kind: "html", pages: 5, textStatus: "ok", url: B, title: "Family Handbook", scope: "district" });
    expect(links).toEqual([expect.objectContaining({ docId: docs[0].id, url: B })]);
    const map = JSON.parse(fs.readFileSync(path.join(dir, "raw", `${docs[0].id}.pages.json`), "utf8"));
    expect(map[3]).toMatchObject({ page: 4, url: `${B}/chapter-5-student-behavior/51-expectations` });
    const n = calls.length;
    await fetchAll(items, 1, client(dir, calls));
    expect(calls.length).toBe(n);
  });
});

describe("book pages", () => {
  it("splits a very long web page into parts and keeps short ones whole", () => {
    const long = Array.from({ length: 12 }, (_, i) => `Paragraph ${i}. ${"word ".repeat(150)}`).join("\n\n");
    const out = splitLongPages([{ url: `${B}/a`, title: "A", text: "short" }, { url: `${B}/b`, title: "B", text: long }]);
    expect(out[0]).toEqual({ url: `${B}/a`, title: "A", text: "short" });
    expect(out.length).toBeGreaterThan(2);
    expect(out.slice(1).every((p) => p.url === `${B}/b` && p.text.length <= 3000)).toBe(true);
    expect(out[1].title).toMatch(/^B \(part 1 of \d+\)$/);
  });
  it("names a book from its path when the root page is gone", () => {
    expect(nameFromPath(`${S}/services/student-family-handbook`)).toBe("Student Family Handbook");
  });
});

describe("picking by content", () => {
  it("moves handbooks up and forms, logs, minutes and complaint registers down, with reasons", () => {
    expect(contentScore("2026-27 Parent-Student Handbook", "").score).toBeGreaterThanOrEqual(4);
    expect(contentScore("Untitled", "Code of Student Conduct and discipline policy").reasons).toEqual([
      "first page says code of conduct", "talks about discipline",
    ]);
    for (const t of ["Visitor Sign-in Log", "Field Trip Permission Slip Form", "Board Minutes March", "Williams Quarterly Complaint Report", "Board Governance Handbook"]) {
      expect(contentScore(t, "").score).toBeLessThan(0);
    }
    // a handbook that mentions forms is still a handbook
    expect(contentScore("Family Handbook", "Forms you will need are listed in the back.").score).toBeGreaterThan(0);
  });

  it("keeps the best 3 per site and drops files that turn out to be forms", () => {
    const t = { scope: "school" as const, cds: ["99000010000001"], districtCds: "99000010000000", site: `${S}/` };
    const doc = (id: string, title: string): Doc => ({
      id, cds: "99000010000001", districtCds: "99000010000000", scope: "school", url: `${S}/${id}.pdf`, title,
      schoolYear: null, fetchedAt: "2026-11-25T00:00:00Z", kind: "pdf", pages: 3, textStatus: "ok", lang: "en",
    });
    const titles = ["Volunteer Request Form", "Family Handbook 2026-27", "Discipline Matrix", "Code of Conduct", "Lunch Menu"];
    const items: FetchItem[] = titles.map((_, i) => ({ url: `${S}/${i}.pdf`, kind: "pdf", text: "", targets: [{ ...t, score: 7 }] }));
    const ledger: LedgerEntry[] = titles.map((title, i) => ({
      url: `${S}/${i}.pdf`, downloadUrl: `${S}/${i}.pdf`, at: "x", ok: true, reason: null, detail: null, doc: doc(`d${i}`, title), targets: [t],
    }));
    const picked = pickDocs(items, ledger, () => ({ firstPages: "", chars: 5000 }));
    expect(picked.map((p) => p.doc.title)).toEqual(["Family Handbook 2026-27", "Code of Conduct", "Discipline Matrix"]);
  });
});

describe("thin web pages", () => {
  it("a web page with almost no text is not readable and is never picked", () => {
    const t = { scope: "school" as const, cds: ["99000010000001"], districtCds: "99000010000000", site: `${S}/` };
    const doc: Doc = { id: "e0", cds: "99000010000001", districtCds: "99000010000000", scope: "school", url: `${S}/h`, title: "Student Handbook",
      schoolYear: null, fetchedAt: "x", kind: "html", pages: 1, textStatus: "ok", lang: "en" };
    const ledger: LedgerEntry[] = [{ url: `${S}/h`, downloadUrl: `${S}/h`, at: "x", ok: true, reason: null, detail: null, doc, targets: [t] }];
    const items: FetchItem[] = [{ url: `${S}/h`, kind: "html", text: "", targets: [{ ...t, score: 9 }] }];
    expect(pickDocs(items, ledger, () => ({ firstPages: "Handbook", chars: 16 }))).toEqual([]);
    expect(pickDocs(items, ledger, () => ({ firstPages: "Handbook", chars: 4000 }))).toHaveLength(1);
    expect(extractHtml(Buffer.from("<main><h1>Student Handbook</h1><p>See below.</p></main>"))).toMatchObject({ textStatus: "failed" });
  });
});

describe("documents.jsonl is append-only", () => {
  it("never rewrites or reorders lines that are already there", async () => {
    const old = '{"id":"0000000000000000","note":"written earlier, maybe being read by the engine"}\n';
    fs.writeFileSync(path.join(dir, "documents.jsonl"), old);
    const items = chooseFetchList([cand(1, `${B}/chapter-1-welcome`, "html")]);
    await fetchAll(items, 1, client(dir));
    writeOutputs(items);
    writeOutputs(items); // twice: nothing is added the second time
    const lines = fs.readFileSync(path.join(dir, "documents.jsonl"), "utf8").split("\n").filter(Boolean);
    expect(`${lines[0]}\n`).toBe(old);
    expect(lines).toHaveLength(2);
    // A record whose details changed is appended again, not rewritten; the last line per id is the current one.
    const doc = JSON.parse(lines[1]);
    fs.writeFileSync(path.join(dir, "documents.jsonl"), `${old}${JSON.stringify({ ...doc, title: "Older title" })}\n`);
    const before = fs.readFileSync(path.join(dir, "documents.jsonl"), "utf8");
    writeOutputs(items);
    const after = fs.readFileSync(path.join(dir, "documents.jsonl"), "utf8");
    expect(after.startsWith(before)).toBe(true);
    expect(JSON.parse(after.trim().split("\n").pop()!)).toMatchObject({ id: doc.id, title: doc.title });
  });
});
