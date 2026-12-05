// Fetch + read, with no network: files are built in the test (a tiny hand-made PDF) or come from
// mammoth's own test data (a one-paragraph .docx). All names are made up.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DocSchema } from "@/lib/schema";
import type { CandidateLine } from "@/pipeline/find/run";
import {
  chooseFetchList,
  downloadUrlOf,
  fetchAll,
  sniffKind,
  writeOutputs,
  type FetchItem,
} from "@/pipeline/fetch/run";
import { detectSchoolYear, fileNameOf, recheckSchoolYear } from "@/pipeline/fetch/year";
import { PoliteClient, type Fetcher } from "@/pipeline/lib/http";
import { extractDocx, extractHtml, extractPdf, splitParts, textStatusOf } from "@/pipeline/text/extract";

/** A minimal valid PDF with one text line per page. Offsets in the xref table are computed exactly. */
function makePdf(pageTexts: string[]): Buffer {
  const objs: string[] = [];
  const n = pageTexts.length;
  const pageIds = pageTexts.map((_, i) => 4 + i * 2);
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${n} >>`;
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  pageTexts.forEach((t, i) => {
    const lines = t.match(/.{1,70}(\s|$)/g) ?? [];
    const esc = (x: string) => x.replace(/[()\\]/g, "\\$&");
    const content = t ? `BT /F1 12 Tf 40 740 Td 14 TL ${lines.map((l) => `(${esc(l.trim())}) Tj T*`).join(" ")} ET` : "";
    objs[pageIds[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageIds[i] + 1} 0 R >>`;
    objs[pageIds[i] + 1] = `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`;
  });
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let id = 1; id < objs.length; id++) {
    offsets[id] = Buffer.byteLength(out);
    out += `${id} 0 obj\n${objs[id]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objs.length; id++) out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

const LONG_LINE = "Students who break playground rules may be asked to sit out at recess for the rest of the day, and parents will be told. ";

describe("school year", () => {
  it("file name first, then title, then the first pages", () => {
    expect(detectSchoolYear("2025-26-Family-Handbook.pdf", "", "")).toBe("2025-26");
    expect(detectSchoolYear("handbook.pdf", "Family Handbook 2026–2027", "")).toBe("2026-27");
    expect(detectSchoolYear("handbook.pdf", "", "Welcome to the 2024-25 school year. 2024-25 dates…")).toBe("2024-25");
    expect(detectSchoolYear("26.27 Handbook ENG.pdf", "", "")).toBe("2026-27");
  });
  it("unsure → null", () => {
    expect(detectSchoolYear("handbook.pdf", "Family Handbook", "No years here.")).toBeNull();
    expect(detectSchoolYear("handbook-2024-25-and-2025-26.pdf", "", "")).toBeNull();
    expect(detectSchoolYear("handbook.pdf", "", "Changes from 2023-24 to 2024-25.")).toBeNull();
  });
  it("the cover's one school year beats an old file name (Big Valley, Los Alisos)", () => {
    expect(detectSchoolYear("2023-2024_Middle-High_Shcool_Student_Handbook.pdf", "", "Maple Sample Joint Unified School District\n2024/2025\nStudent Handbook\nSuperintendent")).toBe("2024-25");
    expect(detectSchoolYear("parentstudenthandbookEnglishrevised2019-20201Sample.pdf", "", "Maple Sample Middle School\nParent/Student Handbook\n2020/2021\nNorwalk, CA")).toBe("2020-21");
  });
  it("no year on the cover → the file name still wins (Yosemite: a stale year deeper in the text)", () => {
    const text = "\n2\nTable of Contents\nIntroductory Items 5\nSchool Mission Statement 5\nA\nB\nC\nD\nThis handbook covers the 2025-2026 school year.";
    expect(detectSchoolYear("Parent_Student_Handbook_2026-2027-_YV_.pdf", "", text)).toBe("2026-27");
    expect(detectSchoolYear("2025-26-Family-Handbook.pdf", "", "Maple Sample School\n2025-26 and 2026-27 calendars")).toBe("2025-26");
  });
  it("an OLDER cover never beats a newer file name (a cover nobody updated)", () => {
    expect(detectSchoolYear("BCS26-27SiteHandbook.pdf", "", "STUDENT/FAMILY HANDBOOK\n2025-26\nMaple Sample Drive")).toBe("2026-27");
    expect(detectSchoolYear("Parent-Handbook-2025-26.pdf", "", "Maple Sample Charter School\n2024/2025\nParent Handbook")).toBe("2025-26");
  });
  it("re-checks a saved year: only a newer cover changes it", () => {
    expect(recheckSchoolYear("2023-24", "Maple Sample District\n2024/2025\nStudent Handbook")).toBe("2024-25");
    expect(recheckSchoolYear(null, "Maple Sample School\nParent Handbook\n2026-2027 School Year")).toBe("2026-27");
    expect(recheckSchoolYear("2026-27", "STUDENT/FAMILY HANDBOOK\n2025-26")).toBe("2026-27");
    expect(recheckSchoolYear("2025-26", "Table of Contents\nNo year here")).toBe("2025-26");
    expect(recheckSchoolYear("2026-27", "FOR NEXT YEAR: 2027-28\nAdd: Search and Seizure Policy\nMaple Sample Middle")).toBe("2026-27");
  });
  it("reads file names from URLs", () => {
    expect(fileNameOf("https://s.example.org/files/26.27%20Handbook.pdf")).toBe("26.27 Handbook.pdf");
  });
});

describe("text extraction", () => {
  it("reads a PDF page by page", async () => {
    const r = await extractPdf(makePdf([LONG_LINE, `Page two. ${LONG_LINE}`]));
    expect(r.textStatus).toBe("ok");
    expect(r.pages.map((p) => p.page)).toEqual([1, 2]);
    expect(r.pages[0].text).toContain("sit out at recess");
  });
  it("a PDF with no text layer is 'scanned'", async () => {
    const r = await extractPdf(makePdf(["", "", ""]));
    expect(r.pages).toHaveLength(3);
    expect(r.textStatus).toBe("scanned");
  });
  it("broken bytes are 'failed', not a crash", async () => {
    const r = await extractPdf(Buffer.from("%PDF-1.4 garbage"));
    expect(r.textStatus).toBe("failed");
  });
  it("reads a .docx", async () => {
    const buf = fs.readFileSync(path.join(process.cwd(), "node_modules/mammoth/test/test-data/single-paragraph.docx"));
    const r = await extractDocx(buf);
    expect(r.pages).toEqual([{ page: 1, text: "Walking on imported air" }]);
  });
  it("HTML: keeps the main text, drops menus and scripts", () => {
    const html = `<html><head><title>Family Handbook</title></head><body><nav>Home Menu</nav>
      <main><h1>Rules</h1><p>Be kind.</p><script>x()</script><p>Be safe &amp; ready.</p></main><footer>Footer</footer></body></html>`;
    const r = extractHtml(Buffer.from(html));
    expect(r.title).toBe("Family Handbook");
    expect(r.pages).toEqual([{ page: 1, text: "Rules\n\nBe kind.\n\nBe safe & ready." }]);
  });
  it("splits long text into parts at paragraph breaks", () => {
    const parts = splitParts(Array.from({ length: 10 }, (_, i) => `Para ${i} ${"x".repeat(900)}`).join("\n\n"));
    expect(parts.length).toBeGreaterThan(2);
    for (const p of parts) expect(p.text.length).toBeLessThanOrEqual(3000);
    expect(parts[0].text.startsWith("Para 0")).toBe(true);
  });
  it("scanned threshold", () => {
    expect(textStatusOf([{ page: 1, text: "a" }, { page: 2, text: LONG_LINE }])).toBe("ok");
    expect(textStatusOf([])).toBe("scanned");
  });
});

describe("fetch helpers", () => {
  it("download links: Google Docs export as PDF; Drive uses /uc (which robots.txt forbids)", () => {
    expect(downloadUrlOf("https://docs.google.com/document/d/FAKEID123/edit", "gdoc")).toBe(
      "https://docs.google.com/document/d/FAKEID123/export?format=pdf",
    );
    expect(downloadUrlOf("https://drive.google.com/file/d/FAKEID123/view", "gdrive")).toContain("/uc?");
    expect(downloadUrlOf("https://s.example.org/a.pdf", "pdf")).toBe("https://s.example.org/a.pdf");
  });
  it("sniffs what the bytes really are", () => {
    expect(sniffKind(Buffer.from("%PDF-1.7"), "application/octet-stream")).toBe("pdf");
    expect(sniffKind(Buffer.from("<!DOCTYPE html><p>login</p>"), "text/html")).toBe("html");
    expect(sniffKind(Buffer.from("GIF89a"), "image/gif")).toBeNull();
  });
  it("takes the top FETCH_POOL (6) per site and merges a URL shared by two sites", () => {
    const line = (site: string, rank: number, url: string): CandidateLine => ({
      scope: "school", cds: [site === "a" ? "99000010000001" : "99000010000002"], districtCds: "99000010000000",
      site, rank, url, text: "", kind: "pdf", score: 9 - rank, reasons: ["r"], foundOn: site,
    });
    const items = chooseFetchList([
      ...[1, 2, 3, 4, 5, 6, 7].map((n) => line("a", n, `u${n}`)), line("b", 1, "u1"),
    ]);
    expect(items.map((i) => i.url).sort()).toEqual(["u1", "u2", "u3", "u4", "u5", "u6"]);
    expect(items.find((i) => i.url === "u1")!.targets).toHaveLength(2);
  });
});

describe("fetchAll", () => {
  let dir: string;
  const prev = process.env.DATA_DIR;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "btb-fetch-"));
    process.env.DATA_DIR = dir;
  });
  afterEach(() => {
    process.env.DATA_DIR = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const S = "https://maple.example.org";
  const pdf = makePdf([`Maple Test Elementary 2026-27 Family Handbook. ${LONG_LINE}`, LONG_LINE]);
  const pages: Record<string, { type: string; body: Buffer | string; status?: number }> = {
    [`${S}/robots.txt`]: { type: "text/plain", body: "User-agent: *\nAllow: /\n" },
    [`${S}/files/family-handbook.pdf`]: { type: "application/pdf", body: pdf },
    [`${S}/files/login.pdf`]: { type: "text/html", body: "<!DOCTYPE html><p>Please sign in</p>" },
  };
  const calls: string[] = [];
  const fetcher: Fetcher = async (url) => {
    calls.push(url);
    const p = pages[url];
    return p
      ? new Response(new Uint8Array(Buffer.from(p.body)), { status: p.status ?? 200, headers: { "content-type": p.type } })
      : new Response("", { status: 404 });
  };
  const items: FetchItem[] = [
    { url: `${S}/files/family-handbook.pdf`, kind: "pdf", text: "Family Handbook",
      targets: [{ scope: "school", cds: ["99000010000001"], districtCds: "99000010000000", site: `${S}/` }] },
    { url: `${S}/files/login.pdf`, kind: "pdf", text: "Handbook",
      targets: [{ scope: "school", cds: ["99000010000001"], districtCds: "99000010000000", site: `${S}/` }] },
  ];

  it("downloads, fingerprints, reads, writes the Doc; a second run downloads nothing new", async () => {
    calls.length = 0;
    const client = () => new PoliteClient({ cacheDir: path.join(dir, "raw", "cache"), fetcher, minIntervalMs: 0 });
    await fetchAll(items, 1, client());
    const { docs, links } = writeOutputs(items);
    expect(docs).toHaveLength(1);
    const d = DocSchema.parse(docs[0]);
    expect(d).toMatchObject({ kind: "pdf", pages: 2, textStatus: "ok", schoolYear: "2026-27", cds: "99000010000001", scope: "school" });
    expect(fs.existsSync(path.join(dir, "raw", `${d.id}.pdf`))).toBe(true);
    const text = fs.readFileSync(path.join(dir, "text", `${d.id}.jsonl`), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(text[0]).toMatchObject({ page: 1 });
    expect(text[0].text).toContain("sit out at recess");
    expect(links).toEqual([expect.objectContaining({ docId: d.id, cds: ["99000010000001"] })]);
    const ledger = fs.readFileSync(path.join(dir, "raw", "fetch-ledger.jsonl"), "utf8");
    expect(ledger).toContain("not_a_document"); // the HTML login page behind a .pdf link

    const firstRunCalls = calls.length;
    await fetchAll(items, 1, client());
    expect(calls.length).toBe(firstRunCalls); // ledger says both are done

    fs.rmSync(path.join(dir, "raw", "fetch-ledger.jsonl"));
    await fetchAll(items, 1, client());
    expect(calls.length).toBe(firstRunCalls); // even without the ledger, the cache answers
    expect(writeOutputs(items).docs.map((x) => x.id)).toEqual([d.id]);
    // The ledger remembers every target, so links survive a run whose list doesn't include this file.
    expect(writeOutputs([]).links).toEqual([expect.objectContaining({ docId: d.id, cds: ["99000010000001"] })]);
  });
});
