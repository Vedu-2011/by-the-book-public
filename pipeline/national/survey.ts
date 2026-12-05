// Deterministic manual-audit sample for the national crawl's two main failure statuses.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { dataDir } from "../lib/paths";
import { extractLinks, extractTitle, visibleTextLength } from "../find/html";
import { scoreLink } from "../find/score";
import { extractPdf, extractDocx, extractHtml } from "../text/extract";
import { kindOf } from "../find/score";
import { downloadUrlOf } from "../fetch/run";
import { extractPdfFallback } from "./pdf-fallback";
import { NationalClient } from "./crawl";
import { discoverFallbackCandidates } from "./discover";
import { mapConcurrent } from "./workers";

type DistrictRow = { leaid: string; name: string; state: string; website: string | null };
type Saved = { leaid: string; status: "read" | "no handbook found" | "blocked" | "couldn't read"; detail: string | null };
type AuditRow = DistrictRow & {
  status: Saved["status"];
  originalDetail: string | null;
  inspection: Record<string, unknown>;
};

function readJsonl<T>(file: string): T[] {
  return fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T);
}

function seededSample<T>(rows: T[], status: string, count: number, idOf: (row: T) => string): T[] {
  return [...rows].sort((a, b) => {
    const left = createHash("sha256").update(`national-failure-audit-v1:${status}:${idOf(a)}`).digest("hex");
    const right = createHash("sha256").update(`national-failure-audit-v1:${status}:${idOf(b)}`).digest("hex");
    return left.localeCompare(right);
  }).slice(0, count);
}

async function inspect(row: DistrictRow, saved: Saved, client: NationalClient): Promise<AuditRow> {
  if (!row.website) return { ...row, status: saved.status, originalDetail: saved.detail, inspection: { reason: "NCES lists no district website." } };
  if (saved.status === "no handbook found") {
    const home = await client.get(row.website);
    if (!home.ok) return { ...row, status: saved.status, originalDetail: saved.detail, inspection: { reason: `${home.reason}: ${home.detail}` } };
    const html = home.body.toString("utf8");
    const links = extractLinks(html, home.url).map((link) => ({
      text: link.text, url: link.url, score: scoreLink(link.url, link.text, 2026).score,
    })).filter((link) => link.score > 0 || /elementary|student|family|parent|school/i.test(`${link.text} ${link.url}`)).slice(0, 20);
    const fallback = await discoverFallbackCandidates(client, row.website, 2026);
    return {
      ...row, status: saved.status, originalDetail: saved.detail,
      inspection: {
        reason: "Fetched the homepage, common routes, site-search pages, and up to three elementary pages. Review the visible title and likely handbook links below.",
        homeTitle: extractTitle(html), homeVisibleCharacters: visibleTextLength(html), likelyLinks: links,
        fallbackCandidateCount: fallback.length,
        fallbackCandidates: fallback.slice(0, 5).map(({ url, text, score, reasons, foundOn }) => ({ url, text, score, reasons, foundOn })),
      },
    };
  }

  const finder = await discoverFallbackCandidates(client, row.website, 2026);
  const candidates = [];
  for (const candidate of finder.slice(0, 3)) {
    const response = await client.get(downloadUrlOf(candidate.url, kindOf(candidate.url) ?? ""));
    if (!response.ok) { candidates.push({ url: candidate.url, issue: `${response.reason}: ${response.detail}` }); continue; }
    const kind = response.contentType.includes("pdf") || new URL(response.url).pathname.endsWith(".pdf") ? "pdf"
      : response.contentType.includes("wordprocessingml") || response.url.endsWith(".docx") ? "docx" : "html";
    let parsed = kind === "pdf" ? await extractPdf(response.body) : kind === "docx" ? await extractDocx(response.body) : extractHtml(response.body);
    let fallbackStatus: string | null = null;
    if (kind === "pdf" && parsed.textStatus !== "ok") {
      const fallback = await extractPdfFallback(response.body);
      fallbackStatus = fallback.textStatus;
      if (fallback.textStatus === "ok" || (parsed.textStatus === "scanned" && fallback.textStatus === "scanned")) parsed = fallback;
    }
    candidates.push({
      url: candidate.url, title: parsed.title, kind, primaryStatus: parsed.textStatus,
      fallbackStatus, pageCount: parsed.pages.length, characters: parsed.pages.reduce((sum, page) => sum + page.text.length, 0),
      issue: parsed.detail,
    });
  }
  return {
    ...row, status: saved.status, originalDetail: saved.detail,
    inspection: { reason: "Checked homepage links, common routes, built-in site search and elementary pages; opened up to three resulting candidate documents.", fallbackCandidateCount: finder.length, candidates },
  };
}

async function main(): Promise<void> {
  const root = path.join(dataDir(), "national");
  const sample = readJsonl<DistrictRow>(path.join(root, "sample.jsonl")).filter((row) => !("reserve" in row) || !(row as DistrictRow & { reserve?: boolean }).reserve);
  const resultFiles = fs.readdirSync(path.join(root, "results")).filter((file) => file.endsWith(".json"));
  const savedRows = resultFiles.map((file) => JSON.parse(fs.readFileSync(path.join(root, "results", file), "utf8")) as Saved);
  const byId = new Map(savedRows.map((row) => [row.leaid, row]));
  const sampleRows = sample.filter((row) => byId.has(row.leaid)).map((row) => ({ row, saved: byId.get(row.leaid)! }));
  const picked = [
    ...seededSample(sampleRows.filter(({ saved }) => saved.status === "no handbook found"), "no-handbook", 30, ({ row }) => row.leaid),
    ...seededSample(sampleRows.filter(({ saved }) => saved.status === "couldn't read"), "couldnt-read", 15, ({ row }) => row.leaid),
  ];
  const client = new NationalClient();
  const output = new Array<AuditRow>(picked.length);
  await mapConcurrent(picked, 12, async ({ row, saved }, index) => { output[index] = await inspect(row, saved, client); });
  process.stdout.write(`${JSON.stringify({ seed: "national-failure-audit-v1", noHandbook: 30, couldntRead: 15, rows: output }, null, 2)}\n`);
}

if (process.argv[1]?.endsWith("survey.ts")) {
  main().catch((error: unknown) => { process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`); process.exitCode = 1; });
}
