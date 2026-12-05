// Pictures of the school's own page with the sentence marked (public/evidence/index.json, written by Codex's
// pipeline/evidence; contract posted on the BOARD Nov 28). Pure functions; the file read is loadEvidence in data.ts.
// A finding with no picture keeps its text quote: nothing here is required for a page to render.
import { z } from "zod";

const fraction = z.number().min(0).max(1);

export const EvidenceBoxSchema = z.object({ x: fraction, y: fraction, w: fraction, h: fraction });

export const EvidenceRowSchema = z.object({
  /** Finding.id, or "deadlaw:<handbookId>:p<page>" for a repealed-rule handbook. */
  findingId: z.string().min(1),
  /** The school or district code the finding belongs to. */
  id: z.string().min(1),
  ruleId: z.string().min(1),
  handbookUrl: z.string().min(1),
  page: z.number().int().positive(),
  pageCount: z.number().int().nonnegative().nullable().optional(),
  /** Site path of the picture, under /evidence/. */
  image: z.string().regex(/^\/evidence\/[A-Za-z0-9._/-]+\.(webp|png|jpe?g)$/),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  boxes: z.array(EvidenceBoxSchema).min(1),
  fileHash: z.string().min(1),
  dateRead: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
});

export const EvidenceIndexSchema = z.object({
  generatedAt: z.string(),
  rows: z.array(EvidenceRowSchema),
});

export type EvidenceRow = z.infer<typeof EvidenceRowSchema>;
export type EvidenceIndex = z.infer<typeof EvidenceIndexSchema>;

/** The key a repealed-rule handbook's picture is filed under. */
export function deadlawEvidenceId(handbookId: string, page: number): string {
  return `deadlaw:${handbookId}:p${page}`;
}

/** Every picture for one finding (a sentence over two pages has two), page order. */
export function evidenceFor(index: EvidenceIndex | null, findingId: string): EvidenceRow[] {
  if (!index) return [];
  return index.rows.filter((r) => r.findingId === findingId).sort((a, b) => a.page - b.page);
}

/** "…/handbook.pdf#page=31": opens the school's own PDF at the page (browsers that support it). */
export function pdfAtPage(url: string, page: number): string {
  return `${url.split("#")[0]}#page=${page}`;
}
