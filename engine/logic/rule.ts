import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { quoteInText } from "@/engine/bench/baseline";
import { BEHAVIORS, CONDITIONS, CONSEQUENCES, FORCES, GRADE_MAX, GRADE_MIN, REASONS } from "@/engine/logic/vocab";

// A law written as logic (docs/LOGIC.md). One JSON file per rule in engine/logic/rules/. Every clause, exception and
// open question carries the exact words of the saved law text it comes from; loadLogicRule refuses words it can't find.

const behavior = z.enum(BEHAVIORS);
const words = z.string().min(8);
const range = z.tuple([z.number().int(), z.number().int()]).refine(([lo, hi]) => lo <= hi, "range low > high");

/** A fact about the made-up student (all listed parts must hold). `meaning` = an open question answered "yes". */
export const WorldCondSchema = z.object({
  behavior: z.array(behavior).min(1).optional(),
  consent: z.boolean().optional(),
  specialEd: z.boolean().optional(),
  iep: z.boolean().optional(),
  choice: z.boolean().optional(),
  meaning: z.string().min(1).optional(),
}).strict();

/** Where a date comes from when the law text itself does not print it (a chaptered bill, a Public Act): exact words of a
 * saved official file. loadLogicRule checks them like the law words. */
const DatesFromSchema = z.array(z.object({ file: z.string().min(1), words }).strict()).min(1);

const ExceptionSchema = z.object({ id: z.string().min(1), when: z.array(WorldCondSchema).min(1), words }).strict();

/** "The law does not allow <action> for a student who did <behaviors>, in these grades and years, unless …". */
const ClauseSchema = z.object({
  id: z.string().min(1),
  action: z.enum(CONSEQUENCES),
  behaviors: z.array(behavior).min(1),
  grades: range.optional(),
  years: range.optional(), // first and last school year (start year: 2025 = 2025-26) the clause is in force
  unless: z.array(ExceptionSchema),
  words,
  alsoWords: z.array(words).optional(),
  datesFrom: DatesFromSchema.optional(),
}).strict();

/** A question the law's words leave open; the checker tries both answers. `action` = a consequence that counts as another. */
const MeaningSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(8),
  words,
  action: z.object({ from: z.enum(CONSEQUENCES), as: z.enum(CONSEQUENCES), notWhen: WorldCondSchema.optional() }).strict().optional(),
}).strict();

export const LogicRuleSchema = z.object({
  id: z.string().min(1),
  cardId: z.string().min(1),
  title: z.string().min(1),
  state: z.string().length(2),
  lawFile: z.string().min(1),
  lawCite: z.string().min(1),
  topic: z.string().min(1), // what the fact reader looks for, in plain words
  covered: z.object({ grades: range, years: range, unknownYears: range, words: z.array(words).min(1), datesFrom: DatesFromSchema.optional() }).strict(),
  reasonMeans: z.record(z.enum(REASONS), z.array(behavior)),
  conditionMeans: z.record(z.enum(CONDITIONS), WorldCondSchema),
  forbids: z.array(ClauseSchema).min(1),
  meanings: z.array(MeaningSchema),
  restates: z.object({ forces: z.array(z.enum(FORCES)), words: z.array(words).min(1) }).strict(),
  notEncoded: z.array(z.object({ words, why: z.string().min(8) }).strict()),
}).strict();

export type WorldCond = z.infer<typeof WorldCondSchema>;
export type LogicRule = z.infer<typeof LogicRuleSchema>;

export const LOGIC_RULE_IDS = ["ca-recess", "ca-defiance", "il-recess", "mn-recess", "ok-recess"] as const;
export type LogicRuleId = (typeof LOGIC_RULE_IDS)[number];

/** The law file's text as quotable words (markdown block-quote marks removed). */
export function lawWords(lawText: string): string {
  return lawText.split("\n").map((line) => line.replace(/^\s*>\s?/, "")).join("\n");
}

export const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** Every set of law words in a rule (for the words check). */
export function ruleWords(rule: LogicRule): string[] {
  return [
    ...rule.covered.words,
    ...rule.forbids.flatMap((c) => [c.words, ...(c.alsoWords ?? []), ...c.unless.map((u) => u.words)]),
    ...rule.meanings.map((m) => m.words),
    ...rule.restates.words,
    ...rule.notEncoded.map((n) => n.words),
  ];
}

/** Problems with a rule: words not in the law text, unknown meaning ids, grades out of range. Empty = fine. */
export function ruleProblems(rule: LogicRule, lawText: string): string[] {
  const text = lawWords(lawText);
  const problems = ruleWords(rule).filter((w) => !quoteInText(w, text)).map((w) => `words not in ${rule.lawFile}: "${w.slice(0, 80)}"`);
  const meaningIds = new Set(rule.meanings.map((m) => m.id));
  const conds = [...Object.values(rule.conditionMeans), ...rule.forbids.flatMap((c) => c.unless.flatMap((u) => u.when)), ...rule.meanings.flatMap((m) => (m.action?.notWhen ? [m.action.notWhen] : []))];
  for (const cond of conds) if (cond.meaning && !meaningIds.has(cond.meaning)) problems.push(`unknown meaning id ${cond.meaning}`);
  const ranges = [rule.covered.grades, ...rule.forbids.flatMap((c) => (c.grades ? [c.grades] : []))];
  for (const [lo, hi] of ranges) if (lo < GRADE_MIN || hi > GRADE_MAX) problems.push(`grade range ${lo}-${hi} outside ${GRADE_MIN}-${GRADE_MAX}`);
  for (const reason of REASONS) if (!rule.reasonMeans[reason]) problems.push(`reasonMeans has no entry for ${reason}`);
  for (const condition of CONDITIONS) if (!rule.conditionMeans[condition]) problems.push(`conditionMeans has no entry for ${condition}`);
  return problems;
}

/** Every date source of a rule. */
export const dateSources = (rule: LogicRule) => [...(rule.covered.datesFrom ?? []), ...rule.forbids.flatMap((c) => c.datesFrom ?? [])];

/** Problems with a rule's date sources: words not in the named file. */
export function dateProblems(rule: LogicRule, read: (file: string) => string): string[] {
  return dateSources(rule).filter((d) => !quoteInText(d.words, lawWords(read(d.file)))).map((d) => `date words not in ${d.file}: "${d.words.slice(0, 80)}"`);
}

export type LoadedRule = { rule: LogicRule; lawText: string; lawHash: string };

/** Load a rule and its saved law text; throws if any of its words are not in that text. */
export function loadLogicRule(id: LogicRuleId, root = process.cwd()): LoadedRule {
  const rule = LogicRuleSchema.parse(JSON.parse(readFileSync(join(root, "engine/logic/rules", `${id}.json`), "utf8")));
  const lawText = readFileSync(join(root, rule.lawFile), "utf8");
  const problems = [...ruleProblems(rule, lawText), ...dateProblems(rule, (file) => readFileSync(join(root, file), "utf8"))];
  if (problems.length) throw new Error(`Logic rule ${id}: ${problems.join("; ")}`);
  return { rule, lawText, lawHash: sha256(lawText) };
}
