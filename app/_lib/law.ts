// Server-side helpers for showing a rule's saved law text (engine/laws/*.md).
import "server-only";
import type { RuleCard } from "@/lib/schema";
import { loadLawText } from "@/lib/ui/data";
import { lawBlocks, type LawBlock } from "@/lib/ui/law-text";
import { isSourceNote, lawExcerpt, lawSubsectionExcerpt } from "@/app/_lib/proof";

/** The law text split into the law itself and our note about where it came from (shown separately). */
export function lawParts(rule: RuleCard): { law: LawBlock[]; sourceNote: string | null } | null {
  const text = loadLawText(rule);
  if (!text) return null;
  const blocks = lawBlocks(text);
  const note = blocks.find((b) => b.kind === "paragraph" && isSourceNote(b.text));
  return { law: blocks.filter((b) => b !== note), sourceNote: note?.text ?? null };
}

/** The one law paragraph that best matches the rule (see lawExcerpt), or null. */
export function lawExcerptFor(rule: RuleCard | null): string | null {
  if (!rule) return null;
  const parts = lawParts(rule);
  if (!parts) return null;
  const paragraphs = parts.law.filter((b) => b.kind === "paragraph").map((b) => b.text);
  // A cite that names a subsection (defiance: 48900(k)) quotes that subsection; otherwise the best match to the title.
  return lawSubsectionExcerpt(paragraphs, rule.law.cite) ?? lawExcerpt(paragraphs, rule.title);
}
