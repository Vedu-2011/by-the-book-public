// Optional local fallback using PyMuPDF when the primary unpdf/pdf.js extractor fails.
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { textStatusOf, type Extracted, type PageText } from "../text/extract";

const run = promisify(execFile);
const SCRIPT = path.join(import.meta.dirname, "pymupdf-extract.py");

/** Uses an independent, optional parser without sending handbook text to a service. */
export async function extractPdfFallback(data: Buffer): Promise<Extracted> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "national-pdf-fallback-"));
  const input = path.join(dir, "handbook.pdf");
  try {
    await writeFile(input, data);
    const python = process.env.NATIONAL_PYTHON ?? "python3";
    const { stdout } = await run(python, [SCRIPT, input], { encoding: "utf8", timeout: 30_000, maxBuffer: 20 * 1024 * 1024 });
    const output = JSON.parse(stdout) as { pages?: unknown; title?: unknown };
    if (!Array.isArray(output.pages) || !output.pages.every((page): page is PageText =>
      typeof page === "object" && page !== null && Number.isInteger((page as PageText).page) && typeof (page as PageText).text === "string")) {
      throw new Error("PyMuPDF returned an invalid page list");
    }
    return {
      pages: output.pages,
      title: typeof output.title === "string" ? output.title.trim() : "",
      textStatus: textStatusOf(output.pages),
      detail: null,
    };
  } catch (error) {
    return {
      pages: [], title: "", textStatus: "failed",
      detail: error instanceof Error ? error.message : String(error),
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
