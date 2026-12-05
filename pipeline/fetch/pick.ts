// Picking: after a file is downloaded we can see its title and first page, which says far more than the
// link text did. A file that calls itself a handbook / code of conduct / discipline policy / parent-student
// guide moves up; logs, forms, minutes, agendas and complaint registers move down. Every point has a reason.
import type { Scored } from "../find/score";

const IS_HANDBOOK: [RegExp, string][] = [
  [/hand ?book/i, "handbook"],
  [/code of (student )?conduct/i, "code of conduct"],
  [/(parent|family)[ -/]+student|student[ -/]+(parent|family)/i, "parent-student"],
  [/manual (del estudiante|para padres|de padres)/i, "manual (es)"],
];
const ABOUT_RULES: [RegExp, string][] = [
  [/disciplin/i, "discipline"],
  [/behavio/i, "behavior"],
  [/(rights and responsibilities|annual notification|annual notice)/i, "rights / annual notice"],
];
const NOT_A_HANDBOOK: [RegExp, string][] = [
  [/\b(log|logs|sign[- ]?in sheet|register)\b/i, "a log or register"],
  [/\b(form|application|permission slip|request)\b/i, "a form"],
  [/\b(minutes|agenda)\b/i, "meeting minutes or agenda"],
  [/(complaint (log|register|report)|williams (quarterly|complaint)|uniform complaint report)/i, "a complaint register"],
  [/\b(menu|newsletter|calendar|budget|lcap|sarc|school accountability report card)\b/i, "not about school rules"],
  [/(governance|board (member )?handbook|facility use|device handbook|employee|staff handbook|athlete)/i, "not for families"],
];

const firstHit = (list: [RegExp, string][], s: string): string | null => list.find(([re]) => re.test(s))?.[1] ?? null;

/** Score from what the file says about itself. title = file title or name; firstPage = text of page 1 (and 2). */
export function contentScore(title: string, firstPage: string): Scored {
  const head = firstPage.slice(0, 600);
  const reasons: string[] = [];
  let score = 0;
  const titleBook = firstHit(IS_HANDBOOK, title);
  const pageBook = firstHit(IS_HANDBOOK, head);
  if (titleBook) {
    score += 4;
    reasons.push(`title says ${titleBook}`);
  } else if (pageBook) {
    score += 3;
    reasons.push(`first page says ${pageBook}`);
  }
  const rules = firstHit(ABOUT_RULES, `${title} ${firstPage.slice(0, 4000)}`);
  if (rules) {
    score += 2;
    reasons.push(`talks about ${rules}`);
  }
  // A real handbook mentions "form" or "calendar" somewhere, so the title decides; the first page only counts
  // when it doesn't call itself a handbook.
  const bad = firstHit(NOT_A_HANDBOOK, title) ?? (titleBook || pageBook ? null : firstHit(NOT_A_HANDBOOK, head.slice(0, 200)));
  if (bad) {
    score -= 6;
    reasons.push(`looks like ${bad}`);
  }
  return { score, reasons };
}
