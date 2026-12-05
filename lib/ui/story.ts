// /story (the page made for the video): the laws list and the "how it works" steps, as pure functions.
// Every number comes from the data the page passes in (index.json, rule cards); nothing is typed here.
import type { PublicIndex, RuleCard } from "@/lib/schema";
import type { DraftCard } from "@/lib/ui/data";
import { formatNumber, t, tCount } from "@/lib/ui/i18n";
import { cardState, type StateCode } from "@/lib/ui/states";
import { compareLaws } from "@/lib/ui/laws";

export type LawStage = "now" | "testing" | "next";
export interface StoryLaw {
  id: string;
  title: string;
  cite: string;
  stage: LawStage;
}

/**
 * One state's laws (California by default; the page lists each state under its own name, so a card never shows under
 * the wrong state). Cards switched on = checked now. Cards beside them still in "draft" = being tested. Cards in engine/cards/drafts =
 * next. Each law once, in that order. Only these are shown, so the video never names a law that isn't real yet.
 */
export function storyLaws(
  cards: readonly RuleCard[],
  drafts: readonly DraftCard[],
  state: StateCode = "CA",
): StoryLaw[] {
  const seen = new Set<string>();
  const out: StoryLaw[] = [];
  const add = (id: string, title: string, cite: string, stage: LawStage) => {
    if (seen.has(id)) return;
    seen.add(id);
    out.push({ id, title, cite, stage });
  };
  const california = <T extends { jurisdiction?: string }>(c: T) => cardState(c) === state;
  // Lead law (recess) first, then by title, like every other law list on the site.
  const ordered = cards.filter(california).sort(compareLaws);
  for (const c of ordered) if (c.status === "on") add(c.id, c.title, c.law.cite, "now");
  for (const c of ordered) if (c.status !== "on") add(c.id, c.title, c.law.cite, "testing");
  for (const d of drafts.filter(california)) add(d.id, d.title, d.law.cite, "next");
  return out;
}

export interface PipelineStep {
  key: "find" | "read" | "shortlist" | "ai" | "prove" | "result";
  title: string;
  /** A number from the data, when the step has one. */
  figure: string | null;
  body: string;
  /** Who does it: plain code, or the AI model. */
  by: "code" | "ai";
}

/** "$0.87" from 0.8729…; under a cent shows "less than $0.01". */
export function formatUsd(value: number): string {
  if (value > 0 && value < 0.01) return t("story.lessThanCent");
  return `$${value.toFixed(2)}`;
}

export function pipelineSteps(index: PublicIndex): PipelineStep[] {
  const c = index.counts;
  return [
    {
      key: "find",
      title: t("story.how.find"),
      figure: formatNumber(c.schools),
      body: tCount("story.how.findBody", c.schools),
      by: "code",
    },
    {
      key: "read",
      title: t("story.how.read"),
      figure: formatNumber(c.handbooksRead),
      body: tCount("story.how.readBody", c.handbooksRead),
      by: "code",
    },
    { key: "shortlist", title: t("story.how.shortlist"), figure: null, body: t("story.how.shortlistBody"), by: "code" },
    {
      key: "ai",
      title: t("story.how.ai"),
      figure: formatUsd(index.aiSpendUsd),
      body: t("story.how.aiBody"),
      by: "ai",
    },
    { key: "prove", title: t("story.how.prove"), figure: null, body: t("story.how.proveBody"), by: "code" },
    {
      key: "result",
      title: t("story.how.result"),
      figure: formatNumber(c.handbooksWithConflict),
      body: tCount("story.how.resultBody", c.handbooksWithConflict),
      by: "code",
    },
  ];
}
