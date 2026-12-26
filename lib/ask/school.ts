// Server-only: the school, its saved handbooks, its published findings and the laws that cover it, from the same
// loaders the school pages use (read-only).
import "server-only";
import type { RuleCard } from "@/lib/schema";
import { lawExcerptFor } from "@/app/_lib/law";
import { loadResult, loadRule, loadRules, loadSchool } from "@/lib/ui/data";
import { docsWithFindings, documentClaim } from "@/lib/ui/document-kind";
import { lawCoversSchool, onLaws } from "@/lib/ui/laws";
import { loadStateResult, loadStateSchool } from "@/lib/ui/state-data";
import { schoolPath, type StateCode } from "@/lib/ui/states";
import type { AskState } from "./corpus";
import type { SchoolContext } from "./ask";
import type { AskLawView } from "./response";

export interface AskSchool {
  ctx: SchoolContext;
  name: string;
  district: string;
  /** Path of the school's own page (not yet in a language). */
  path: string;
}

const CODE: Record<AskState, StateCode> = { ca: "CA", il: "IL", mn: "MN", ok: "OK" };

export function isAskState(value: string): value is AskState {
  return value === "ca" || value === "il" || value === "mn" || value === "ok";
}

export function loadAskSchool(state: AskState, id: string): AskSchool | null {
  const code = CODE[state];
  const school = code === "CA" ? loadSchool(id) : loadStateSchool(code, id);
  const result = code === "CA" ? loadResult(id) : loadStateResult(code, id);
  if (!school || !result) return null;
  const withFinding = docsWithFindings(result.findings);
  const docs = result.docs
    // Ask says "the handbook": a file that isn't one is left out, unless a published finding points at it.
    .filter((d) => d.textStatus === "ok" && (documentClaim(d.id) === "handbook" || withFinding.has(d.id)))
    .map((d) => ({ id: d.id, title: d.title, url: d.url, schoolYear: d.schoolYear ?? null }));
  const cards = onLaws(loadRules(), code).filter((r) => lawCoversSchool(r, school));
  return {
    // Only open findings count: a hidden one was pulled from the site on purpose, a fixed one is no longer in the file.
    ctx: { state, schoolId: id, docs, findings: result.findings.filter((f) => f.status === "open"), cards },
    name: school.name,
    district: school.district,
    path: schoolPath(code, id),
  };
}

export type AskLaw = AskLawView;

/** What the page shows about a law next to a quote (its saved text and link; never AI words). */
export function askLaw(ruleId: string, lang: "en" | "es"): AskLaw | null {
  const rule: RuleCard | null = loadRule(ruleId);
  if (!rule) return null;
  return {
    id: rule.id,
    cite: rule.law.cite,
    url: rule.law.url,
    plain: rule.plain[lang],
    excerpt: lawExcerptFor(rule),
    fetchedAt: rule.law.fetchedAt,
  };
}
