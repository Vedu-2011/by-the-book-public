// Reads the saved handbook text that ships with the site: lib/ask/slim/<state>/<docId>.json.br (built by
// lib/ask/build-slim.ts from the full local text that lib/ask/build-corpus.ts makes). Only the on-topic parts of each
// page are saved, word for word; an empty line marks a part that was left out.
// No crawling: a handbook that is not in that folder simply has no text to ask about.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { brotliDecompressSync } from "node:zlib";
import type { AskPage } from "./retrieve";

export type AskState = "ca" | "il" | "mn" | "ok";
export const ASK_STATES: readonly AskState[] = ["ca", "il", "mn", "ok"];
const DOC_ID = /^[0-9a-f]{16}$/;

interface CorpusFile {
  docId: string;
  pages: { page: number; text: string }[];
}

/** The saved file for one handbook. Written as one path.join from process.cwd() so the build's file tracing ships
 * lib/ask/slim with /api/ask (next.config.ts is the lead's file, so this route can't add itself there). */
function corpusFile(state: AskState, docId: string, root?: string): string {
  return root ? path.join(root, state, `${docId}.json.br`) : path.join(process.cwd(), "lib/ask/slim", state, `${docId}.json.br`);
}

/** One handbook's pages, or null when its text was not saved. */
export function loadHandbookPages(state: AskState, docId: string, root?: string): AskPage[] | null {
  if (!DOC_ID.test(docId) || !ASK_STATES.includes(state)) return null;
  const file = corpusFile(state, docId, root);
  if (!existsSync(file)) return null;
  const parsed = JSON.parse(brotliDecompressSync(readFileSync(file)).toString("utf8")) as CorpusFile;
  if (parsed.docId !== docId || !Array.isArray(parsed.pages)) return null;
  return parsed.pages.map((p) => ({ docId, page: p.page, text: p.text }));
}
