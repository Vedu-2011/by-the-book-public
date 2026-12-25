// Reads the text of one PDF, page by page, in its own thread. The PDF comes from a stranger, and a tiny file can ask a
// reader for hours of work, so engine/check/pdf.ts gives this thread a time and memory limit and stops it from outside.
// Plain JavaScript on purpose: it is started from its file by Node, not bundled (next.config.ts ships it and unpdf).
import { parentPort, workerData } from "node:worker_threads";
import { getResolvedPDFJS } from "unpdf";

const pdfjs = await getResolvedPDFJS();
const task = pdfjs.getDocument({
  data: workerData.bytes,
  maxImageSize: 16_777_216,
  useSystemFonts: true,
  useWasm: true,
  isEvalSupported: false,
  verbosity: 0,
});
const pdf = await task.promise;
const readCount = Math.min(pdf.numPages, workerData.maxPages);
parentPort.postMessage({ type: "open", totalPages: pdf.numPages, readCount });
for (let number = 1; number <= readCount; number += 1) {
  const page = await pdf.getPage(number);
  const content = await page.getTextContent();
  const parts = [];
  let length = 0;
  for (const item of content.items) {
    if (!("str" in item) || typeof item.str !== "string") continue;
    const part = `${item.str}${item.hasEOL ? "\n" : " "}`;
    parts.push(part);
    length += part.length;
    if (length > workerData.maxPageChars) break;
  }
  parentPort.postMessage({ type: "page", page: number, text: parts.join("") });
  page.cleanup();
}
parentPort.postMessage({ type: "done" });
