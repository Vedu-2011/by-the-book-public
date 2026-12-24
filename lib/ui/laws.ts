// Many laws on one site: which laws are switched on, in what order, what each one says in one line, how a school's
// results split by law, and how many handbooks each law flags. Pure functions; pages pass in the cards and results.
// A law is "on" when its rule card's status is "on". Draft cards are only ever named as "coming soon": their
// findings never reach a page (lib/ui/data.ts drops them from live results).
import { gradesFit } from "@/engine/doc-schools";
import type { Finding, RuleCard, School, SchoolResult } from "@/lib/schema";
import { currentFamilyByDocId } from "@/lib/ui/families";
import { cardState, type StateCode } from "@/lib/ui/states";

/** The site's first law leads every list; the rest follow by title. */
export const LEAD_LAW = "recess-punishment";

/** What /story and the "coming soon" rows need from a card that isn't on (read loosely from engine/cards/drafts). */
export interface UpcomingCard {
  id: string;
  title: string;
  jurisdiction?: string;
}

export function compareLaws(a: { id: string; title: string }, b: { id: string; title: string }): number {
  if (a.id === LEAD_LAW || b.id === LEAD_LAW) return a.id === LEAD_LAW ? (b.id === LEAD_LAW ? 0 : -1) : 1;
  return a.title.localeCompare(b.title);
}

/** The cards switched on for one state (California by default), lead law first. */
export function onLaws(rules: readonly RuleCard[], state: StateCode = "CA"): RuleCard[] {
  return rules.filter((r) => r.status === "on" && cardState(r) === state).sort(compareLaws);
}

/** The first sentence of a card's plain text, for a one-line summary under the law's name. */
export function firstSentence(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const match = /^.+?[.!?](?= |$)/.exec(flat);
  return match ? match[0] : flat;
}

export interface LawGroup {
  rule: RuleCard;
  findings: Finding[];
}

/** A school's findings split by law, in law order. Findings for a law that isn't in `rules` are left out. */
export function groupByLaw(findings: readonly Finding[], rules: readonly RuleCard[]): LawGroup[] {
  return [...rules]
    .sort(compareLaws)
    .map((rule) => ({ rule, findings: findings.filter((f) => f.ruleId === rule.id) }))
    .filter((group) => group.findings.length > 0);
}

export type LawState = "found" | "nothing" | "notForSchool" | "soon";

export interface SchoolLaw {
  id: string;
  title: string;
  cite: string | null;
  state: LawState;
  /** Open findings for this law at this school ("found" only). */
  count: number;
}

// Grade order: preschool before TK/K (0), then 1–12 (same order as engine/doc-schools gradesFit).
export function gradeRank(grade: string): number {
  const g = grade.trim().toUpperCase();
  if (g === "PK" || g === "EC") return -1;
  if (g === "TK" || g === "K" || g === "P") return 0;
  if (g === "ADULT") return 13; // adult-education and special-ed programs run past grade 12
  return Number(g);
}

/**
 * When a law covers only some of a school's grades (Parkside, grades 5–8, under a K–5 law): the law's range and the
 * grades they share, as written in the data ("K", "5"). Null when the school sits wholly inside the law's range, the
 * ranges don't meet, or a grade can't be read.
 */
export function partialGrades(
  rule: Pick<RuleCard, "scope">,
  school: Pick<School, "gradeLow" | "gradeHigh">,
): { lawFrom: string; lawTo: string; from: string; to: string; schoolTo: string } | null {
  const grades = [school.gradeLow, school.gradeHigh, rule.scope.gradeLow, rule.scope.gradeHigh];
  const [low, high, from, to] = grades.map(gradeRank);
  if ([low, high, from, to].some((n) => !Number.isFinite(n))) return null;
  if (low >= from && high <= to) return null;
  if (low > to || high < from) return null;
  return {
    lawFrom: rule.scope.gradeLow,
    lawTo: rule.scope.gradeHigh,
    from: low >= from ? school.gradeLow : rule.scope.gradeLow,
    to: high <= to ? school.gradeHigh : rule.scope.gradeHigh,
    schoolTo: school.gradeHigh,
  };
}

/** Does a switched-on law cover this school at all (its grades, and charters)? */
export function lawCoversSchool(rule: RuleCard, school: Pick<School, "gradeLow" | "gradeHigh" | "charter">): boolean {
  if (school.charter && !rule.scope.charters) return false;
  return gradesFit(school, rule.scope);
}

/**
 * The "Laws we check" list for one school that had a readable handbook: every law that is on (found / nothing found /
 * not for this school's grades), then the cards for the same state still being written as "coming soon".
 */
export function schoolLaws(
  school: Pick<School, "gradeLow" | "gradeHigh" | "charter">,
  openFindings: readonly Finding[],
  rules: readonly RuleCard[],
  upcoming: readonly UpcomingCard[],
  state: StateCode = "CA",
): SchoolLaw[] {
  const on = onLaws(rules, state);
  const rows: SchoolLaw[] = on.map((rule) => {
    const count = openFindings.filter((f) => f.ruleId === rule.id).length;
    const state: LawState = count > 0 ? "found" : lawCoversSchool(rule, school) ? "nothing" : "notForSchool";
    return { id: rule.id, title: rule.title, cite: rule.law.cite, state, count };
  });
  const notOn = rules.filter((r) => r.status !== "on");
  const candidates: UpcomingCard[] = [
    ...notOn.map((r) => ({ id: r.id, title: r.title, jurisdiction: r.jurisdiction })),
    ...upcoming,
  ];
  const soon = new Map<string, SchoolLaw>();
  for (const c of candidates) {
    if (cardState(c) !== state || on.some((r) => r.id === c.id) || soon.has(c.id)) continue;
    soon.set(c.id, { id: c.id, title: c.title, cite: null, state: "soon", count: 0 });
  }
  return [...rows, ...[...soon.values()].sort(compareLaws)];
}

export interface LawCount {
  rule: RuleCard;
  /** Handbooks with at least one clear, open finding for this law, counted like the headline (current handbook families). */
  handbooks: number;
}

/** Handbooks flagged per switched-on law, lead law first. A handbook flagged for two laws counts once in each. */
export function lawCounts(
  results: readonly SchoolResult[],
  rules: readonly RuleCard[],
  state: StateCode = "CA",
): LawCount[] {
  // One unit with the headline: a current handbook family (newest school year, with its language copies), not a file.
  const familyByDoc = currentFamilyByDocId(results);
  const docs = new Map<string, Set<string>>();
  for (const result of results) {
    for (const f of result.findings) {
      if (f.level !== "clear" || f.status !== "open") continue;
      const family = familyByDoc.get(f.docId);
      if (!family) continue;
      const set = docs.get(f.ruleId) ?? new Set<string>();
      set.add(family);
      docs.set(f.ruleId, set);
    }
  }
  return onLaws(rules, state).map((rule) => ({ rule, handbooks: docs.get(rule.id)?.size ?? 0 }));
}

/** A results file with only the findings for laws that are on (drafts never show a quote). */
export function withOnlyOnLaws(result: SchoolResult, isOn: (ruleId: string) => boolean): SchoolResult {
  const findings = result.findings.filter((f) => isOn(f.ruleId));
  return findings.length === result.findings.length ? result : { ...result, findings };
}

export interface RepeatPlace {
  docId: string;
  page: number;
}

/**
 * One card per sentence: a district often posts the same rules in two handbooks (say, the elementary and the junior
 * high one), so a school can get the same sentence for the same law twice. Findings with the same law, status and
 * wording (spaces and case ignored) become one; a clear match is kept over a "possible" one, then the first in order.
 * `repeats` lists, by the kept finding's id, the other handbooks and pages with that sentence.
 */
export function mergeRepeats(findings: readonly Finding[]): {
  findings: Finding[];
  repeats: Map<string, RepeatPlace[]>;
} {
  const keyOf = (f: Finding) => `${f.ruleId}|${f.status}|${f.quote.replace(/\s+/g, " ").trim().toLowerCase()}`;
  const byKey = new Map<string, Finding[]>();
  for (const f of findings) byKey.set(keyOf(f), [...(byKey.get(keyOf(f)) ?? []), f]);
  const kept: Finding[] = [];
  const repeats = new Map<string, RepeatPlace[]>();
  for (const f of findings) {
    const same = byKey.get(keyOf(f)) ?? [f];
    const keep = same.find((x) => x.level === "clear") ?? same[0];
    if (keep !== f) continue;
    kept.push(f);
    const others = same.filter((x) => x !== f).map((x) => ({ docId: x.docId, page: x.page }));
    if (others.length > 0) repeats.set(f.id, others);
  }
  return { findings: kept, repeats };
}

export interface UpcomingLaw {
  id: string;
  title: string;
  jurisdiction?: string;
}

/**
 * Laws written up but not switched on, in any state: cards beside the live ones still in "draft", then cards in
 * engine/cards/drafts. A law that is on anywhere is never listed. California first, then other states by code; within
 * a state, the usual law order. Only names: these never come with a quote or a count.
 */
export function upcomingLaws(
  rules: readonly RuleCard[],
  drafts: readonly { id: string; title: string; jurisdiction?: string }[],
): UpcomingLaw[] {
  const on = new Set(rules.filter((r) => r.status === "on").map((r) => r.id));
  const seen = new Set<string>();
  const out: UpcomingLaw[] = [];
  for (const c of [...rules.filter((r) => r.status !== "on"), ...drafts]) {
    if (on.has(c.id) || seen.has(c.id)) continue;
    seen.add(c.id);
    out.push({ id: c.id, title: c.title, jurisdiction: c.jurisdiction });
  }
  const stateOf = (l: UpcomingLaw) => l.jurisdiction ?? "CA";
  return out.sort((a, b) => {
    const sa = stateOf(a);
    const sb = stateOf(b);
    if (sa !== sb) return sa === "CA" ? -1 : sb === "CA" ? 1 : sa.localeCompare(sb);
    return compareLaws(a, b);
  });
}

/**
 * The one sentence a school's share image shows: an open finding, clear before possible, and under the lead law
 * (recess) before any other, so a school with both laws shows its recess sentence. Otherwise in the result's order.
 */
export function shareFinding(findings: readonly Finding[]): Finding | undefined {
  const rank = (f: Finding) => (f.level === "clear" ? 0 : 2) + (f.ruleId === LEAD_LAW ? 0 : 1);
  return findings
    .filter((f) => f.status === "open")
    .map((f, i) => ({ f, i }))
    .sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i)[0]?.f;
}

/** Findings with the lead law's (recess) first, the rest after; each law keeps its own order (by page from /check). */
export function leadLawFirst(findings: readonly Finding[]): Finding[] {
  return findings
    .map((f, i) => ({ f, i }))
    .sort((a, b) => Number(a.f.ruleId !== LEAD_LAW) - Number(b.f.ruleId !== LEAD_LAW) || a.i - b.i)
    .map(({ f }) => f);
}

/** Open sentences a school has under every law except this one (for "+1 more under another law on this page"). */
export function openElsewhere(
  groups: readonly { rule: { id: string }; findings: readonly { status: string }[] }[],
  ruleId: string,
): number {
  return groups
    .filter((g) => g.rule.id !== ruleId)
    .reduce((n, g) => n + g.findings.filter((f) => f.status === "open").length, 0);
}
