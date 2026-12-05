import { describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkEvidenceBoxes, horizontalLineBox, makeEvidenceCrop, normalizeQuote, pdfPageLines, splitQuoteAtNormalizedIndex, textUnderBoxes, type TextLine } from "@/pipeline/evidence/render";

function tinyPdf() {
  const stream = "BT /F1 12 Tf 20 160 Td (context before) Tj 0 -20 Td (A student may not lose recess) Tj 0 -20 Td (for unfinished work.) Tj 0 -20 Td (context after) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 220] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

describe("evidence text boxes", () => {
  it("preserves original wording when splitting a quote at a page boundary", () => {
    const quote = "A teacher&rsquo;s recess rule continues on the next page.";
    const [first, second] = splitQuoteAtNormalizedIndex(quote, normalizeQuote("A teacher").length);
    expect(first).toBe("A teacher");
    expect(second).toBe("&rsquo;s recess rule continues on the next page.");
    expect(first + second).toBe(quote);
  });

  it("includes text lines whose bounds overlap a highlight even when their baseline is outside", () => {
    const lines: TextLine[] = [{ text: "boundary word", x: 0, y: 90, width: 100, height: 10 }];
    const crop = { x: 0, y: 80, width: 100, height: 20 };
    const box = [{ x: 0, y: 0.4, w: 1, h: 0.05 }];
    expect(textUnderBoxes(lines, crop, box)).toContain("boundary word");
  });

  it("reads a made-up PDF and fails when the highlight box is one line off", async () => {
    const dir = await mkdtemp(join(tmpdir(), "evidence-fixture-"));
    const path = join(dir, "one-line-off.pdf");
    try {
      await writeFile(path, tinyPdf());
      const { lines } = await pdfPageLines(path, 1);
      const quote = "A student may not lose recess for unfinished work.";
      const generated = await makeEvidenceCrop(path, 1, quote);
      expect(generated.boxes).toHaveLength(2);
      expect(normalizeQuote(textUnderBoxes(lines, generated.crop, generated.boxes))).toContain(normalizeQuote(quote));
      expect(checkEvidenceBoxes(lines, generated.crop, generated.boxes, quote).valid).toBe(true);

      const oldWide = [{ x: 0, y: 0, w: 1, h: 1 }];
      expect(normalizeQuote(textUnderBoxes(lines, generated.crop, oldWide))).toContain(normalizeQuote(quote));
      expect(checkEvidenceBoxes(lines, generated.crop, oldWide, quote).valid).toBe(false);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });

  it("keeps quote boxes inside the crop when a text line reaches the page edge", async () => {
    const box = horizontalLineBox(620, 40, 0, 1400 / 600, 0, 1400);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.w).toBeGreaterThanOrEqual(0);
    expect(box.x + box.w).toBeLessThanOrEqual(1);
  });
});
