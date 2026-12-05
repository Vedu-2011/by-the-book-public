import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { extractImages, extractTextItems, getDocumentProxy, renderPageAsImage } from "unpdf";

export type TextLine = { text: string; y: number; x: number; width: number; height: number };
export type CropResult = { png: Buffer; width: number; height: number; boxes: { x: number; y: number; w: number; h: number }[]; crop: { x: number; y: number; width: number; height: number }; text: string };
const lineCache = new Map<string, ReturnType<typeof loadPageLines>>();

function lineHitsBox(line: TextLine, crop: CropResult["crop"], box: CropResult["boxes"][number]): boolean {
  const left = (line.x - crop.x) / crop.width;
  const right = (line.x + line.width - crop.x) / crop.width;
  const lineTop = 1 - (line.y + line.height - crop.y) / crop.height;
  const lineBottom = 1 - (line.y - crop.y) / crop.height;
  return left <= box.x + box.w && right >= box.x && lineTop <= box.y + box.h && lineBottom >= box.y;
}

export function horizontalLineBox(lineX: number, lineWidth: number, cropX: number, scale: number, cropLeft: number, cropWidth: number) {
  const left = Math.max(0, Math.min(cropWidth, (lineX - 2 - cropX) * scale - cropLeft));
  const right = Math.max(left, Math.min(cropWidth, (lineX + lineWidth + 2 - cropX) * scale - cropLeft));
  return { x: left / cropWidth, w: (right - left) / cropWidth };
}

export function quoteLineIndices(lines: readonly TextLine[], quote: string): number[] | null {
  const want = normalizeQuote(quote);
  if (!want) return null;
  let best: number[] | null = null;
  for (let start = 0; start < lines.length; start++) {
    let text = "";
    for (let end = start; end < Math.min(lines.length, start + 8); end++) {
      text += `${lines[end].text}\n`;
      if (normalizeQuote(text).includes(want)) {
        const candidate = Array.from({ length: end - start + 1 }, (_, i) => start + i);
        if (!best || candidate.length < best.length) best = candidate;
        break;
      }
    }
  }
  return best;
}

export function checkEvidenceBoxes(
  lines: readonly TextLine[],
  crop: CropResult["crop"],
  boxes: CropResult["boxes"],
  quote: string,
): { valid: boolean; expectedLines: number[]; outsideLines: number[]; missingLines: number[] } {
  const expectedLines = quoteLineIndices(lines, quote) ?? [];
  const expected = new Set(expectedLines);
  const covered = new Set<number>();
  const outsideLines = new Set<number>();
  let emptyBox = false;
  for (const box of boxes) {
    let hits = 0;
    lines.forEach((line, index) => {
      if (!lineHitsBox(line, crop, box)) return;
      hits++;
      covered.add(index);
      if (!expected.has(index)) outsideLines.add(index);
    });
    if (hits === 0) emptyBox = true;
  }
  const missingLines = expectedLines.filter((index) => !covered.has(index));
  return {
    valid: expectedLines.length > 0 && boxes.length > 0 && !emptyBox && outsideLines.size === 0 && missingLines.length === 0,
    expectedLines,
    outsideLines: [...outsideLines].sort((a, b) => a - b),
    missingLines,
  };
}

export function textUnderBoxes(lines: TextLine[], crop: CropResult["crop"], boxes: CropResult["boxes"]): string {
  return lines.filter((line) => boxes.some((box) => lineHitsBox(line, crop, box))).map((line) => line.text).join(" ");
}

export function normalizeQuote(text: string): string {
  return decodeEntities(text).normalize("NFKC").toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/-\s*\n\s*/g, "").replace(/[\s\u00ad]+/g, "");
}

export function splitQuoteAtNormalizedIndex(text: string, boundary: number): [string, string] {
  const tokens = text.match(/&(?:nbsp|amp|quot|#39|apos|mdash|ndash|rsquo|lsquo|ldquo|rdquo|#\d+|#x[\da-f]+);|[\s\S]/gi) ?? [];
  let offset = 0;
  let bestOffset = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const token of tokens) {
    offset += token.length;
    const distance = Math.abs(normalizeQuote(text.slice(0, offset)).length - boundary);
    if (distance < bestDistance) { bestDistance = distance; bestOffset = offset; }
    if (distance === 0) break;
  }
  return [text.slice(0, bestOffset), text.slice(bestOffset)];
}

function decodeEntities(text: string): string {
  return text.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&mdash;/g, "—").replace(/&ndash;/g, "–").replace(/&rsquo;/g, "’").replace(/&lsquo;/g, "‘").replace(/&ldquo;/g, "“").replace(/&rdquo;/g, "”").replace(/&#(\d+);/g, (_m, n: string) => String.fromCodePoint(Number(n))).replace(/&#x([\da-f]+);/gi, (_m, n: string) => String.fromCodePoint(parseInt(n, 16)));
}

async function loadPageLines(pdfPath: string, pageNumber: number): Promise<{ lines: TextLine[]; pageCount: number; pageSize: { width: number; height: number }; imageBounds: { x: number; y: number; width: number; height: number }[] }> {
  const data = new Uint8Array(await readFile(pdfPath));
  const result = await extractTextItems(new Uint8Array(data));
  if (pageNumber < 1 || pageNumber > result.totalPages) throw new Error(`Page ${pageNumber} outside PDF (${result.totalPages} pages)`);
  const items = result.items[pageNumber - 1];
  const lines: TextLine[] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const prior = lines.find((line) => Math.abs(line.y - item.y) <= Math.max(2, item.fontSize * 0.35));
    if (prior) {
      const right = Math.max(prior.x + prior.width, item.x + item.width);
      const gap = item.x - (prior.x + prior.width);
      if (gap > Math.max(1, item.fontSize * 0.12) && !/\s$/.test(prior.text) && !/^\s/.test(item.str)) prior.text += " ";
      prior.text += item.str;
      prior.x = Math.min(prior.x, item.x);
      prior.width = right - prior.x;
      prior.height = Math.max(prior.height, item.height || item.fontSize);
    } else lines.push({ text: item.str, x: item.x, y: item.y, width: item.width, height: item.height || item.fontSize });
  }
  lines.sort((a, b) => b.y - a.y || a.x - b.x);
  const page = await getDocumentProxy(new Uint8Array(data));
  const viewport = (await page.getPage(pageNumber)).getViewport({ scale: 1 });
  const imageBounds = (await extractImages(new Uint8Array(data), pageNumber)).map(({ bounds }) => bounds);
  return { lines, pageCount: result.totalPages, pageSize: { width: viewport.width, height: viewport.height }, imageBounds };
}

export function pdfPageLines(pdfPath: string, pageNumber: number) {
  const cacheKey = `${pdfPath}:${pageNumber}`;
  let cached = lineCache.get(cacheKey);
  if (!cached) { cached = loadPageLines(pdfPath, pageNumber); lineCache.set(cacheKey, cached); }
  return cached;
}

export async function makeEvidenceCrop(pdfPath: string, pageNumber: number, quote: string): Promise<CropResult> {
  const { lines, pageSize, imageBounds } = await pdfPageLines(pdfPath, pageNumber);
  const quoteLines = quoteLineIndices(lines, quote);
  if (!quoteLines) throw new Error("quote-not-found-word-for-word");
  const matchedStart = quoteLines[0];
  const matchedEnd = quoteLines.at(-1)!;
  const first = Math.max(0, matchedStart - 3);
  const last = Math.min(lines.length - 1, matchedEnd + 3);
  const pageWidth = pageSize.width;
  const top = lines[first].y + lines[first].height + 8;
  const bottom = lines[last].y - 8;
  const scale = 1400 / pageWidth;
  const cropBottom = Math.max(0, bottom);
  const cropTop = Math.min(pageSize.height, Math.max(cropBottom + 1, top));
  const crop = { x: 0, y: cropBottom, width: pageWidth, height: Math.max(1, cropTop - cropBottom) };
  const cropPixels = {
    x: 0,
    y: Math.max(0, (pageSize.height - cropTop) * scale),
    width: 1400,
    height: Math.max(80, Math.min(Math.round(crop.height * scale), Math.round(pageSize.height * scale))),
  };
  const pdfTop = pageSize.height - cropTop;
  const pdfBottom = pageSize.height - cropBottom;
  const intersectsImage = imageBounds.some((image) => image.x < pageWidth && image.x + image.width > 0 && image.y < pdfBottom && image.y + image.height > pdfTop);
  if (intersectsImage) throw new Error("crop-overlaps-photo-or-image");

  const rendered = Buffer.from(await renderPageAsImage(new Uint8Array(await readFile(pdfPath)), pageNumber, { width: 1400, format: "png", canvasImport: () => import("@napi-rs/canvas") }));
  const metadata = await sharp(rendered).metadata();
  const left = Math.max(0, Math.round(cropPixels.x));
  const topPx = Math.max(0, Math.min((metadata.height ?? 1) - 1, Math.round(cropPixels.y)));
  const cropWidth = Math.min(1400, (metadata.width ?? 1400) - left);
  const height = Math.max(1, Math.min(Math.round(cropPixels.height), (metadata.height ?? 1) - topPx));
  const boxes = quoteLines.map((index) => {
    const line = lines[index];
    const horizontal = horizontalLineBox(line.x, line.width, crop.x, scale, left, cropWidth);
    const y = Math.max(0, (pageSize.height - (line.y + line.height + 0.15)) * scale - topPx);
    const bottomPx = Math.min(height, (pageSize.height - (line.y - 0.15)) * scale - topPx);
    return {
      x: horizontal.x,
      y: Math.max(0, Math.min(1, y / height)),
      w: horizontal.w,
      h: Math.max(0, Math.min(1, (bottomPx - y) / height)),
    };
  });
  const rects = boxes.map((box) => `<rect x="${Math.round(box.x * cropWidth)}" y="${Math.round(box.y * height)}" width="${Math.max(1, Math.round(box.w * cropWidth))}" height="${Math.max(1, Math.round(box.h * height))}" fill="#f3df83" fill-opacity="0.42"/>`).join("");
  const highlight = Buffer.from(`<svg width="${cropWidth}" height="${height}">${rects}</svg>`);
  const image = await sharp(rendered).extract({ left, top: topPx, width: cropWidth, height }).composite([{ input: highlight }]).webp({ quality: 74, effort: 5 }).toBuffer();
  return { png: image, width: cropWidth, height, boxes, crop, text: lines.slice(matchedStart, matchedEnd + 1).map((line) => line.text).join(" ") };
}

export function sha256(buffer: Buffer): string { return createHash("sha256").update(buffer).digest("hex"); }
export function rawPdfPath(dataDir: string, docId: string): string { return join(dataDir, "raw", `${docId}.pdf`); }
