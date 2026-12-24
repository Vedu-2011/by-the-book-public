// Picks the one real finding the home page shows as proof, and the law sentence it sits next to.
// Pure functions (no file reads) so they can be unit-tested; app/page.tsx passes the loaded data in.
import type { Doc, Finding, SchoolResult } from "@/lib/schema";

/**
 * The finding the planner (an AI) opened in the school’s live file (docs/BIG-PLAN.md, "time machine":
 * the same sentence is in every saved copy of that district's handbook since 2021). Chosen by school code, never by
 * name. If it isn't in the data (e.g. sample data), the first clear, open finding with a web link is used instead.
 */
export const FEATURED_PROOF_CDS = "43693936046536";

/**
 * The second California law's example on /story: a sentence Claude Code, an AI assistant, marked "real" (docs/HANDCHECK-defiance.md,
 * #2 and #15: Dixon Montessori Charter, K–8, a phone rule). Chosen by school code; any other clear one if it's gone.
 */
export const FEATURED_DEFIANCE_CDS = "48705320122267";
export const DEFIANCE_LAW = "defiance-suspension";

/** The law the featured proof is about. A school with findings under several laws shows this one first. */
export const PROOF_LAW = "recess-punishment";

export interface Proof {
  finding: Finding;
  doc: Doc | undefined;
}

function usable(f: Finding): boolean {
  return f.level === "clear" && f.status === "open" && /^https?:\/\//.test(f.sourceUrl);
}

export function pickProof(results: readonly SchoolResult[], featuredCds: string = FEATURED_PROOF_CDS): Proof | null {
  const ordered = [
    ...results.filter((r) => r.cds === featuredCds),
    ...[...results].filter((r) => r.cds !== featuredCds).sort((a, b) => a.cds.localeCompare(b.cds)),
  ];
  for (const result of ordered) {
    const finding = result.findings.find((f) => usable(f) && f.ruleId === PROOF_LAW) ?? result.findings.find(usable);
    if (finding) return { finding, doc: result.docs.find((d) => d.id === finding.docId) };
  }
  return null;
}

/** Law-file blocks that are our own notes about where the text came from, not the law itself. */
export function isSourceNote(text: string): boolean {
  return /Official source URL:|Date fetched:|Source note:/i.test(text);
}

const STOP = new Set(["the", "a", "an", "of", "for", "to", "and", "or", "be", "can", "cannot", "except", "not", "may"]);

function stems(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map((w) => w.slice(0, 5)),
  );
}

/**
 * The law paragraph that best matches the rule's title (most shared word stems), e.g. for "Recess cannot be denied
 * except for immediate safety threats" → "(4) (A) A pupil shall not be denied recess … immediate threat …".
 * Returns null when nothing shares at least two stems, so we never show an unrelated paragraph.
 */
/**
 * When the card's cite names one subsection ("§§ 48900(k) and 48901.1" → "(k)"), the law sentences that matter are in
 * that subsection: its first paragraph plus the paragraphs inside it that say who "shall not be" punished. The
 * subsection runs until the next lettered one ("(l)"). Null when the cite names no subsection or it isn't in the text.
 */
export function lawSubsectionExcerpt(paragraphs: readonly string[], cite: string): string | null {
  const letter = /\d(?:\.\d+)?\(([a-z])\)/.exec(cite)?.[1];
  if (!letter) return null;
  const start = paragraphs.findIndex((p) => p.trimStart().startsWith(`(${letter})`));
  if (start < 0) return null;
  const end = paragraphs.findIndex((p, i) => i > start && /^\([a-z]\)\s/.test(p.trimStart()));
  const block = paragraphs.slice(start, end < 0 ? undefined : end);
  // One line per numbered part; the slip and the rule page show them as separate lines (whitespace-pre-line).
  return [block[0], ...block.slice(1).filter((p) => /shall not be/i.test(p))].join("\n");
}

export function lawExcerpt(paragraphs: readonly string[], ruleTitle: string): string | null {
  const wanted = stems(ruleTitle);
  let best: { text: string; score: number } | null = null;
  for (const text of paragraphs) {
    if (isSourceNote(text)) continue;
    let score = 0;
    for (const s of stems(text)) if (wanted.has(s)) score++;
    if (!best || score > best.score) best = { text, score };
  }
  return best && best.score >= 2 ? best.text : null;
}

/** Like pickProof, but only findings under one law (featured school first, then by school code). */
export function pickLawProof(results: readonly SchoolResult[], ruleId: string, featuredCds: string): Proof | null {
  const ordered = [
    ...results.filter((r) => r.cds === featuredCds),
    ...[...results].filter((r) => r.cds !== featuredCds).sort((a, b) => a.cds.localeCompare(b.cds)),
  ];
  for (const result of ordered) {
    const finding = result.findings.find((f) => usable(f) && f.ruleId === ruleId);
    if (finding) return { finding, doc: result.docs.find((d) => d.id === finding.docId) };
  }
  return null;
}
