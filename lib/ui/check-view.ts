// What /check shows, as pure functions: the three example handbooks (picked from the published data), the step list
// with real counts, the engine's notes, and the plain-text summary behind "Copy this result". No file reads here.
import { pickProof } from "@/app/_lib/proof";
import type { Doc, Finding, RuleCard, School, SchoolResult } from "@/lib/schema";
import type { CheckStage } from "@/lib/ui/check";
import { documentClaim, schoolClaim } from "@/lib/ui/document-kind";
import { HOME_EXAMPLE_CDS } from "@/lib/ui/home-example";
import { i18n, type Translator } from "@/lib/ui/i18n";
import { onLaws } from "@/lib/ui/laws";

// ---- example handbooks ----
export type ExampleKind = "clear" | "clean" | "maybe";
export interface CheckExample {
  kind: ExampleKind;
  url: string;
  schoolName: string;
  district: string;
  /** The published handbook behind this example: its real title and the day the statewide read opened it. */
  doc: Doc | null;
}

const isWebLink = (url: string) => /^https?:\/\//i.test(url);
const openAt = (r: SchoolResult, level: Finding["level"]) =>
  r.findings.filter((f) => f.status === "open" && f.level === level && isWebLink(f.sourceUrl));

/**
 * One handbook with a clear match (the home page's one when it is there), one where nothing was found,
 * and one with only a "possible" match. Each is a real, published result; any kind with no example is left out.
 */
export function pickExamples(
  results: readonly SchoolResult[],
  schoolOf: (cds: string) => School | null,
): CheckExample[] {
  const sorted = [...results].sort((a, b) => a.cds.localeCompare(b.cds));
  const used = new Set<string>();
  const docOf = (cds: string, docId: string) =>
    results.find((r) => r.cds === cds)?.docs.find((d) => d.id === docId) ?? null;
  const make = (kind: ExampleKind, cds: string, url: string, doc: Doc | null): CheckExample | null => {
    const school = schoolOf(cds);
    if (!school || used.has(url)) return null;
    used.add(url);
    return { kind, url, schoolName: school.name, district: school.district, doc };
  };

  const proof = pickProof(results, HOME_EXAMPLE_CDS);
  const clear = proof ? make("clear", proof.finding.cds, proof.finding.sourceUrl, docOf(proof.finding.cds, proof.finding.docId)) : null;

  let clean: CheckExample | null = null;
  for (const r of sorted) {
    if (r.state !== "none_found" || schoolClaim(r) !== "handbook") continue;
    const doc = r.docs.find(
      (d) => documentClaim(d.id) === "handbook" && d.kind === "pdf" && d.textStatus !== "scanned" && isWebLink(d.url) && !used.has(d.url),
    );
    clean = doc ? make("clean", r.cds, doc.url, doc) : null;
    if (clean) break;
  }

  let maybe: CheckExample | null = null;
  // A district file can be clear at one school and possible at another (its own grades decide): a "maybe" example
  // must be a link with no clear finding at any school.
  const clearUrls = new Set(results.flatMap((r) => openAt(r, "clear").map((x) => x.sourceUrl)));
  for (const r of sorted) {
    if (openAt(r, "clear").length > 0) continue;
    // Only PDFs: the live check reads them reliably (a shared Google Doc, for example, is an app page, not a file).
    const isPdf = (x: Finding) => r.docs.some((d) => d.id === x.docId && d.kind === "pdf");
    const f = openAt(r, "possible").find((x) => isPdf(x) && !used.has(x.sourceUrl) && !clearUrls.has(x.sourceUrl));
    maybe = f ? make("maybe", r.cds, f.sourceUrl, docOf(r.cds, f.docId)) : null;
    if (maybe) break;
  }

  return [clear, clean, maybe].filter((e): e is CheckExample => e !== null);
}

// ---- which laws the check looks for ----
export interface CheckedLaw {
  id: string;
  title: string;
  cite: string;
  url: string;
}

/**
 * The cards the /check engine actually runs on a pasted handbook: engine/check/index.ts reads only
 * recess-punishment.json today. Kept in step by tests/ui/two-ca-laws.test.ts, which reads that engine file.
 */
export const CHECK_RUNS: readonly string[] = ["recess-punishment"];

/**
 * The laws /check says it looked for: switched-on California cards that the check engine really runs. A law switched
 * on for the statewide data (defiance) is not listed until /check runs it too; drafts and other states never are.
 */
export function checkedLaws(rules: readonly RuleCard[]): CheckedLaw[] {
  return onLaws(rules, "CA")
    .filter((r) => CHECK_RUNS.includes(r.id))
    .map((r) => ({ id: r.id, title: r.title, cite: r.law.cite, url: r.law.url }));
}

// ---- the step list ----
export type StepState = "done" | "now" | "later";
export interface Counts {
  done: number;
  total: number;
}
export interface ProgressSoFar {
  stage: CheckStage;
  reading: Counts | null;
  checking: Counts | null;
}
export interface Step {
  stage: Exclude<CheckStage, "done">;
  state: StepState;
  label: string;
}

const STAGES: Exclude<CheckStage, "done">[] = ["fetching", "reading", "shortlisting", "checking"];

/** The view after a progress event. Once an answer is on screen it stays: the live check still sends progress
 * ("done") after the result, while the logic check finishes. */
export function viewAfterProgress<V extends { kind: string }>(current: V, running: V): V {
  return current.kind === "result" ? current : running;
}

/** Folds one progress event into what we know so far (counts are kept after their stage ends). */
export function nextProgress(
  prev: ProgressSoFar | null,
  e: { stage: CheckStage; done?: number; total?: number },
): ProgressSoFar {
  const counts = e.total != null ? { done: e.done ?? 0, total: e.total } : null;
  return {
    stage: e.stage,
    reading: e.stage === "reading" && counts ? counts : (prev?.reading ?? null),
    checking: e.stage === "checking" && counts ? counts : (prev?.checking ?? null),
  };
}

function stepLabel(stage: Step["stage"], state: StepState, p: ProgressSoFar, tr: Translator): string {
  const { t, tCount, formatNumber } = tr;
  const n = (c: Counts) => ({ done: formatNumber(c.done), total: formatNumber(c.total) });
  if (stage === "reading" && p.reading) {
    if (state === "done") return tCount("check.step.readingDone", p.reading.total);
    return t("check.step.readingNow", n(p.reading));
  }
  if (stage === "shortlisting" && state === "done" && p.checking) {
    return p.checking.total === 0
      ? t("check.step.shortlistNone")
      : tCount("check.step.shortlistDone", p.checking.total);
  }
  if (stage === "checking" && p.checking && p.checking.total > 0) {
    if (state === "done") return tCount("check.step.checkingDone", p.checking.total);
    return t("check.step.checkingNow", n(p.checking));
  }
  return t(`check.stage.${stage}`);
}

export function progressSteps(p: ProgressSoFar, tr: Translator = i18n()): Step[] {
  const at = p.stage === "done" ? STAGES.length : STAGES.indexOf(p.stage);
  return STAGES.map((stage, i) => {
    const state: StepState = i < at ? "done" : i === at ? "now" : "later";
    return { stage, state, label: stepLabel(stage, state, p, tr) };
  });
}

// ---- the result heading ----
/** Clear matches lead; "possible" ones are only ever a maybe. Null title when nothing was found. */
export function resultTitle(
  findings: readonly Finding[],
  { tCount }: Translator = i18n(),
): { title: string; more: string | null } | null {
  const clear = findings.filter((f) => f.level === "clear").length;
  const maybe = findings.length - clear;
  if (findings.length === 0) return null;
  if (clear === 0) return { title: tCount("check.foundMaybe", maybe), more: null };
  return { title: tCount("check.found", clear), more: maybe > 0 ? tCount("check.alsoMaybe", maybe) : null };
}

// ---- "Copy this result" ----
export interface ShareInput {
  link: string | null;
  findings: readonly Finding[];
  rules: Record<string, RuleCard>;
  laws: readonly CheckedLaw[];
  pagesRead: number;
  /** A saved file that isn't a school handbook. */
  notHandbook?: boolean;
  checkedOn: string;
  siteUrl: string;
}

/** A short plain-text summary someone can paste into an email or a message. Wording rule: "appears to conflict". */
export function shareText(s: ShareInput, { t, tCount }: Translator = i18n()): string {
  const lines = [t("check.share.head", { date: s.checkedOn })];
  if (s.link) lines.push(t(s.notHandbook ? "check.share.linkFile" : "check.share.link", { url: s.link }));
  lines.push(tCount("check.share.pages", s.pagesRead), "");
  if (s.findings.length === 0) {
    lines.push(t(s.notHandbook ? "check.share.noneFile" : "check.share.none", { laws: s.laws.map((l) => l.cite).join("; ") }));
  } else {
    const heading = resultTitle(s.findings)!;
    lines.push(`${heading.title}.`);
    if (heading.more) lines.push(heading.more);
    lines.push("");
    for (const f of s.findings) {
      const rule = s.rules[f.ruleId];
      lines.push(`“${f.quote}”`, t("check.share.page", { page: f.page }));
      if (f.level === "possible") lines.push(t("check.share.maybe"));
      if (rule) lines.push(t("check.share.law", { cite: rule.law.cite, url: rule.law.url }));
      lines.push("");
    }
  }
  lines.push(t("check.share.foot", { url: s.siteUrl }));
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}
