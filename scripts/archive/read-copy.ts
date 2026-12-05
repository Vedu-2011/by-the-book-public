// A saved copy's bytes → page text, using the pipeline's own text code (pipeline/text/extract.ts).
import { extractDocx, extractHtml, extractPdf, type Extracted, type PageText } from "@/pipeline/text/extract";

export type CopyText = { pages: PageText[]; readable: boolean; detail: string | null };

/** Where "%PDF" starts. PDF readers allow junk (often a few spaces) before it in the first 1 KB; some saved copies have it. */
export function pdfStart(body: Buffer): number {
  return body.subarray(0, 1024).indexOf("%PDF");
}

/** What kind of file it really is, from its first bytes first and the content type second. */
export function kindOf(body: Buffer, contentType: string): "pdf" | "docx" | "html" | "other" {
  const head = body.subarray(0, 8).toString("latin1");
  if (pdfStart(body) >= 0) return "pdf";
  if (head.startsWith("PK") && (contentType.includes("word") || contentType.includes("officedocument") || contentType.includes("zip"))) return "docx";
  const start = body.subarray(0, 2048).toString("utf8").toLowerCase();
  if (contentType.includes("html") || start.includes("<html") || start.includes("<!doctype html")) return "html";
  return "other";
}

export async function readCopy(body: Buffer, contentType: string): Promise<CopyText> {
  const kind = kindOf(body, contentType);
  let x: Extracted;
  if (kind === "pdf") x = await extractPdf(body.subarray(pdfStart(body)));
  else if (kind === "docx") x = await extractDocx(body);
  else if (kind === "html") x = extractHtml(body);
  else return { pages: [], readable: false, detail: `not a PDF, Word or web page (${contentType || "no type"})` };
  if (x.textStatus !== "ok") return { pages: x.pages, readable: false, detail: x.textStatus === "scanned" ? "scanned (no text layer)" : `${x.detail ?? "failed"} (${body.length} bytes saved; the Archive's copy may be cut off)` };
  return { pages: x.pages, readable: true, detail: null };
}
