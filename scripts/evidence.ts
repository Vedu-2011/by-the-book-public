import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, stat, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { EvidenceSchema, type EvidenceRow } from "@/lib/schema";
import { currentPublishedFindings, type FindingForEvidence } from "@/pipeline/evidence/published";
import { checkEvidenceBoxes, makeEvidenceCrop, normalizeQuote, pdfPageLines, rawPdfPath, sha256, splitQuoteAtNormalizedIndex, textUnderBoxes } from "@/pipeline/evidence/render";

const DATA = process.env.DATA_DIR ?? "data";
const OUT = join(process.cwd(), "public/evidence");
const today = new Date().toISOString().slice(0, 10);
const extractedText = new Map<string, Promise<Awaited<ReturnType<typeof import("unpdf").extractTextItems>>>>();
type Doc = { id: string; cds: string | null; districtCds: string; url: string; kind: string; pages: number; fetchedAt: string; schoolYear: string | null };
type Candidate = { findingId: string; id: string; ruleId: string; handbookUrl: string; page: number; pageCount: number; dateRead: string; docId: string; quote: string };

async function jsonLines<T>(path: string, optional = false): Promise<T[]> {
  let content: string;
  try { content = await readFile(path, "utf8"); }
  catch (error) {
    if (optional && error && typeof error === "object" && "code" in error && error.code === "ENOENT") return [];
    throw error;
  }
  return content.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T);
}
const key = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 16);
const slug = (s: string) => key(s);

async function documents(): Promise<Doc[]> {
  const values = await jsonLines<Doc>(join(DATA, "documents.jsonl"));
  const last = new Map<string, Doc>();
  for (const doc of values) last.set(doc.id, doc);
  return [...last.values()];
}

async function sources(): Promise<{ candidates: Candidate[]; byId: Map<string, Doc>; docs: Doc[] }> {
  const docs = await documents();
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
  const cards = await readdir(join(process.cwd(), "engine/cards"));
  const onRuleIds = new Set<string>();
  for (const name of cards.filter((item) => item.endsWith(".json"))) {
    const card = JSON.parse(await readFile(join(process.cwd(), "engine/cards", name), "utf8")) as { id?: string; status?: string };
    if (card.id && card.status === "on") onRuleIds.add(card.id);
  }
  const results: { findings: FindingForEvidence[] }[] = [];
  const live = join(process.cwd(), "public-data/live");
  const stateFolders = await readdir(join(live, "states"), { withFileTypes: true }).catch((error) => {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return [];
    throw error;
  });
  const resultFolders = [join(live, "results"), ...stateFolders.filter((entry) => entry.isDirectory()).map((entry) => join(live, "states", entry.name, "results"))];
  for (const folder of resultFolders) {
    let names: string[];
    try { names = await readdir(folder); }
    catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") continue;
      throw error;
    }
    for (const name of names.filter((item) => item.endsWith(".json"))) {
      const result = JSON.parse(await readFile(join(folder, name), "utf8")) as { findings?: FindingForEvidence[] };
      results.push({ findings: result.findings ?? [] });
    }
  }
  const candidates: Candidate[] = currentPublishedFindings(results, onRuleIds).map((finding) => {
    const doc = byId.get(finding.docId);
    return { findingId: finding.id, id: finding.cds, ruleId: finding.ruleId, handbookUrl: doc?.url ?? finding.sourceUrl, page: finding.page, pageCount: doc?.pages ?? finding.page, dateRead: (doc?.fetchedAt ?? finding.lastSeen ?? today).slice(0, 10), docId: finding.docId, quote: finding.quote };
  });
  const deadPath = join(process.cwd(), "public-data/live/deadlaw.json");
  try {
    const dead = JSON.parse(await readFile(deadPath, "utf8")) as { rows: { state: string; kind: string; handbookId: string; page: number; quote: string; citationId: string; sourceUrl: string; dateRead: string }[] };
    for (const row of dead.rows.filter((r) => r.kind === "repealed")) {
      const doc = byId.get(row.handbookId);
      candidates.push({ findingId: `deadlaw:${row.handbookId}:p${row.page}`, id: doc?.cds ?? doc?.districtCds ?? row.state, ruleId: row.citationId, handbookUrl: doc?.url ?? row.sourceUrl, page: row.page, pageCount: doc?.pages ?? row.page, dateRead: row.dateRead, docId: row.handbookId, quote: row.quote });
    }
  } catch { throw new Error("public-data/live/deadlaw.json is missing; rebuild deadlaw before evidence"); }
  const unique = new Map(candidates.map((item) => [item.findingId, item]));
  return { candidates: [...unique.values()], byId, docs };
}

async function resolvePdf(candidate: Candidate, docs: Doc[]): Promise<{ docId: string; doc: Doc; pages: number[]; quoteParts: string[]; reason?: string } | null> {
  const primary = docs.find((doc) => doc.id === candidate.docId);
  const schoolDistrict = candidate.id.length >= 7 ? candidate.id.slice(0, 7) : candidate.id;
  const alternatives = [primary, ...docs.filter((doc) => doc.cds === candidate.id || doc.districtCds.replace(/0+$/, "") === schoolDistrict)].filter((doc): doc is Doc => !!doc && doc.kind === "pdf");
  let hadText = false;
  for (const doc of alternatives) {
    const path = rawPdfPath(DATA, doc.id);
    try {
      await stat(path);
      const quote = normalizeQuote(candidate.quote);
      let extraction = extractedText.get(doc.id);
      if (!extraction) { extraction = (await import("unpdf")).extractTextItems(new Uint8Array(await readFile(path))); extractedText.set(doc.id, extraction); }
      const items = await extraction;
      if (items.items.some((lines) => lines.some((line) => line.str.trim()))) hadText = true;
      const pages = items.items.map((lines) => normalizeQuote(lines.map((line) => `${line.str}${line.hasEOL ? "\n" : ""}`).join("")));
      const pageIndex = pages.findIndex((text) => text.includes(quote));
      if (pageIndex >= 0) return { docId: doc.id, doc, pages: [pageIndex + 1], quoteParts: [candidate.quote] };
      if (candidate.page > 0 && candidate.page <= pages.length && pages[candidate.page - 1].includes(quote)) {
        return { docId: doc.id, doc, pages: [candidate.page], quoteParts: [candidate.quote] };
      }
      for (let page = 0; page < pages.length - 1; page++) {
        const combined = pages[page] + pages[page + 1];
        const start = combined.indexOf(quote);
        const splitAt = pages[page].length - start;
        if (start >= 0 && splitAt > 0 && splitAt < quote.length) {
          return { docId: doc.id, doc, pages: [page + 1, page + 2], quoteParts: splitQuoteAtNormalizedIndex(candidate.quote, splitAt) };
        }
      }
    } catch { /* try another saved PDF */ }
  }
  return { docId: candidate.docId, doc: primary ?? { id: candidate.docId, cds: null, districtCds: candidate.id, url: candidate.handbookUrl, kind: "unknown", pages: candidate.pageCount, fetchedAt: candidate.dateRead, schoolYear: null }, pages: [], quoteParts: [], reason: !alternatives.length ? (primary?.kind === "html" ? "saved copy is HTML, so it has no handbook PDF page positions" : "no saved PDF copy was found") : hadText ? "quote was not found word-for-word in any saved PDF" : "saved PDF is a scan with no readable text layer" };
}

async function build() {
  await mkdir(OUT, { recursive: true });
  const { candidates, docs } = await sources();
  const rows: EvidenceRow[] = [];
  const skipped: { findingId: string; reason: string }[] = [];
  const rendered = new Map<string, Awaited<ReturnType<typeof makeEvidenceCrop>>>();
  for (const candidate of candidates) {
    const resolved = await resolvePdf(candidate, docs);
    if (!resolved || resolved.reason) { skipped.push({ findingId: candidate.findingId, reason: resolved?.reason ?? "no saved source PDF is available" }); continue; }
    const docId = resolved.docId;
    const path = rawPdfPath(DATA, docId);
    const pictures: { page: number; quotePart: string; crop: Awaited<ReturnType<typeof makeEvidenceCrop>>; name: string }[] = [];
    try {
      for (let i = 0; i < resolved.pages.length; i++) {
        const page = resolved.pages[i];
        const quotePart = resolved.quoteParts[i];
        const cropKey = `${docId}:${page}:${normalizeQuote(quotePart)}`;
        let crop = rendered.get(cropKey);
        if (!crop) { crop = await makeEvidenceCrop(path, page, quotePart); rendered.set(cropKey, crop); }
        if (crop.png.byteLength > 150_000) throw new Error("cut-out exceeds 150 KB at readable width");
        pictures.push({ page, quotePart, crop, name: `${slug(cropKey)}.webp` });
      }
    } catch (error) { skipped.push({ findingId: candidate.findingId, reason: error instanceof Error ? error.message : "PDF page could not be cropped" }); continue; }
    for (const picture of pictures) {
      await writeFile(join(OUT, picture.name), picture.crop.png);
      rows.push({ findingId: candidate.findingId, id: candidate.id, ruleId: candidate.ruleId, handbookUrl: resolved.doc.url, page: picture.page, pageCount: resolved.doc.pages, image: `/evidence/${picture.name}`, width: picture.crop.width, height: picture.crop.height, boxes: picture.crop.boxes, fileHash: sha256(picture.crop.png), dateRead: candidate.dateRead, quote: candidate.quote, quotePart: picture.quotePart, docId, crop: picture.crop.crop });
    }
  }
  const images = [...new Set(rows.map((row) => row.image))];
  const size = (await Promise.all(images.map((image) => stat(join(process.cwd(), "public", image.slice(1)))))).reduce((sum, file) => sum + file.size, 0);
  if (size > 40_000_000) throw new Error(`Evidence images exceed the 40 MB limit (${size} bytes)`);
  const parsed = EvidenceSchema.parse({ generatedAt: new Date().toISOString(), rows });
  await writeFile(join(OUT, "index.json"), `${JSON.stringify(parsed, null, 2)}\n`);
  await writeFile(join(OUT, "skipped.json"), `${JSON.stringify(skipped, null, 2)}\n`);
  const indexed = new Set(rows.map((row) => row.image.slice("/evidence/".length)));
  for (const name of await readdir(OUT)) if (name.endsWith(".webp") && !indexed.has(name)) await rm(join(OUT, name));
  console.log(JSON.stringify({ total: candidates.length, withPicture: rows.length, uniquePictures: images.length, skipped: skipped.length, bytes: size, topFive: rows.slice(0, 5).map((row) => row.image) }, null, 2));
}

async function verify() {
  const parsed = EvidenceSchema.parse(JSON.parse(await readFile(join(OUT, "index.json"), "utf8")));
  const failures: string[] = [];
  const quotedByFinding = new Map<string, { quote: string; text: string }>();
  for (const row of parsed.rows) {
    const imagePath = join(process.cwd(), "public", row.image.slice(1));
    const image = await readFile(imagePath);
    if (sha256(image) !== row.fileHash) failures.push(`${row.findingId}: image hash mismatch`);
    const source = await pdfPageLines(rawPdfPath(DATA, row.docId), row.page).catch((error) => { failures.push(`${row.findingId}: ${String(error)}`); return null; });
    if (!source) continue;
    const pageQuote = row.quotePart ?? row.quote;
    const tight = checkEvidenceBoxes(source.lines, row.crop, row.boxes, pageQuote);
    if (!tight.valid) failures.push(`${row.findingId}: highlight boxes cover non-quote lines or miss quote lines (outside: ${tight.outsideLines.join(",")}; missing: ${tight.missingLines.join(",")})`);
    const matched = textUnderBoxes(source.lines, row.crop, row.boxes);
    if (!normalizeQuote(matched).includes(normalizeQuote(pageQuote))) failures.push(`${row.findingId}: this page's highlight box(es) do not contain its quote part`);
    const group = quotedByFinding.get(row.findingId) ?? { quote: row.quote, text: "" };
    group.text += `\n${matched}`;
    quotedByFinding.set(row.findingId, group);
  }
  for (const [findingId, group] of quotedByFinding) if (!normalizeQuote(group.text).includes(normalizeQuote(group.quote))) failures.push(`${findingId}: text under highlight box(es) does not contain quote`);
  if (failures.length) throw new Error(`Evidence verification failed (${failures.length}):\n${failures.slice(0, 30).join("\n")}`);
  console.log(`Verified ${parsed.rows.length} evidence cut-outs.`);
}

async function main() {
  if (process.argv[2] === "verify") await verify();
  else await build();
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
