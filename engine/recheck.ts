// Re-check: did a school change the handbook text we flagged? Pure rules only; scripts/recheck.ts does the downloads.
// The one promise: a finding becomes "fixed" only when we READ the new version and the quote and its rule section are
// gone. A failed download, a missing file (404) or a newer school year's handbook never counts as a fix.
import { createHash } from "node:crypto";
import type { Doc, Finding, Passage, RecheckDoc, RecheckFinding } from "@/lib/schema";

/** Letters and digits only, lowercased, single spaces: PDF line breaks, hyphens and quote marks don't matter. */
export function normalizeForMatch(text: string): string {
  return text.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Hash of the words of every page, in order. Two downloads with the same words have the same hash. */
export function textHash(pages: Pick<Passage, "text">[]): string {
  return createHash("sha256").update(pages.map((page) => normalizeForMatch(page.text)).join("\n")).digest("hex").slice(0, 16);
}

export function quoteStillThere(quote: string, newText: string): boolean {
  const needle = normalizeForMatch(quote);
  return needle.length > 0 && normalizeForMatch(newText).includes(needle);
}

/** "2026-27" > "2025-26". A year we could not read is never "newer". */
export function isNewerYear(next: string | null, previous: string | null): boolean {
  return next !== null && previous !== null && next > previous;
}

/** A new version we can trust enough to say a quote is gone: read fine, and not much shorter than before. */
export const MIN_PAGE_SHARE = 0.5;
export function readableReplacement(oldDoc: Pick<Doc, "pages">, newDoc: Pick<Doc, "pages" | "textStatus">, likelyHandbook: boolean): boolean {
  return newDoc.textStatus === "ok" && likelyHandbook && newDoc.pages >= Math.ceil(oldDoc.pages * MIN_PAGE_SHARE);
}

export type DownloadOutcome =
  | { kind: "ok"; doc: Doc; pages: Passage[]; likelyHandbook: boolean }
  | { kind: "missing"; status: number; detail: string } // the server says the file is gone (404 / 410)
  | { kind: "failed"; detail: string }; // anything else: robots, timeout, blocked, 5xx, not a document

/** HTTP statuses that mean "this file is gone", as opposed to "we could not get it right now". */
export function isGoneStatus(status: number | null): boolean {
  return status === 404 || status === 410;
}

/** What happened to one handbook. */
export function classifyDownload(oldDoc: Doc, oldPages: Passage[], outcome: DownloadOutcome): RecheckDoc["outcome"] {
  if (outcome.kind === "missing") return "missing";
  if (outcome.kind === "failed") return "failed";
  if (outcome.doc.id === oldDoc.id || textHash(outcome.pages) === textHash(oldPages)) return "unchanged";
  if (isNewerYear(outcome.doc.schoolYear, oldDoc.schoolYear)) return "newer-year";
  if (!readableReplacement(oldDoc, outcome.doc, outcome.likelyHandbook)) return "unreadable";
  return "changed";
}

/**
 * One old finding against a changed (same-year) version.
 * still there → open · quote gone and the rule section changed (no finding for this rule in the new version, and the
 * old page's words are not in the new text) → fixed · quote gone but the rule is still flagged → replaced (the new
 * version's own finding takes over; not a fix).
 */
export function decideFinding(
  finding: Pick<Finding, "quote" | "ruleId">,
  oldPageText: string | null,
  newText: string,
  newFindings: Pick<Finding, "ruleId">[],
): RecheckFinding["outcome"] {
  if (quoteStillThere(finding.quote, newText)) return "still-there";
  if (newFindings.some((other) => other.ruleId === finding.ruleId)) return "replaced";
  if (oldPageText && quoteStillThere(oldPageText, newText)) return "still-there"; // same page words: our quote match missed
  return "fixed";
}

type RecheckFieldSet = Partial<Pick<Finding, "status" | "lastChecked" | "fixedSeenOn" | "sourceMissing">>;

/** The fields the public build copies onto a finding from the re-check state. */
export function recheckFields(
  finding: Pick<Finding, "id" | "docId" | "formerIds">,
  docs: Record<string, RecheckDoc>,
  findings: Record<string, RecheckFinding>,
): RecheckFieldSet {
  const doc = docs[finding.docId];
  const own = [finding.id, ...(finding.formerIds ?? [])].map((id) => findings[id]).find(Boolean);
  const out: RecheckFieldSet = {};
  if (doc?.lastChecked) out.lastChecked = doc.lastChecked;
  if (doc?.outcome === "missing") out.sourceMissing = true;
  if (own?.outcome === "fixed" && own.fixedSeenOn) {
    out.status = "fixed";
    out.fixedSeenOn = own.fixedSeenOn;
  }
  return out;
}
