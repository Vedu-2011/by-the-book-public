import { z } from "zod";
import { WorldCondSchema, type LogicRule } from "@/engine/logic/rule";
import { BEHAVIORS, CONSEQUENCES } from "@/engine/logic/vocab";

// The law compiler (docs/COMPILER.md). What the AI writes is ONLY the law's part of a rule: who is covered, what the
// law does not allow, its exceptions, the questions its words leave open, and the words it leaves out. The handbook
// side (what a handbook's "for misbehavior" or "with a parent's OK" means) is fixed by code below, the same for every
// compiled rule, so the AI never decides how a handbook is read.

const words = z.string().min(8);
const range = z.tuple([z.number().int(), z.number().int()]);

export const CompiledLawSchema = z.object({
  title: z.string().min(1),
  lawCite: z.string().min(1),
  topic: z.string().min(1),
  covered: z.object({ grades: range, years: range, words: z.array(words).min(1) }).strict(),
  forbids: z.array(z.object({
    id: z.string().min(1),
    action: z.enum(CONSEQUENCES),
    behaviors: z.array(z.enum(BEHAVIORS)).min(1),
    grades: range.optional(),
    years: range.optional(),
    // A ban with no exceptions may leave the list out (seen on 48900, instructions A, round 2).
    unless: z.array(z.object({ id: z.string().min(1), when: z.array(WorldCondSchema).min(1), words }).strict()).default([]),
    words,
  }).strict()),
  meanings: z.array(z.object({
    id: z.string().min(1),
    question: z.string().min(8),
    words,
    action: z.object({ from: z.enum(CONSEQUENCES), as: z.enum(CONSEQUENCES), notWhen: WorldCondSchema.optional() }).strict().optional(),
  }).strict()),
  notEncoded: z.array(z.object({ words, why: z.string().min(8) }).strict()),
  newWords: z.array(z.object({ words, need: z.string().min(4) }).strict()),
}).strict();

export type CompiledLaw = z.infer<typeof CompiledLawSchema>;

/** Code-fixed handbook side (the same as the hand-written recess rules). */
export const HANDBOOK_SIDE: Pick<LogicRule, "reasonMeans" | "conditionMeans"> = {
  reasonMeans: {
    misbehavior: ["misbehavior", "defiance", "safety_threat", "serious_harm"],
    defiance: ["defiance"], incomplete_work: ["incomplete_work"], safety_threat: ["safety_threat"],
    serious_harm: ["serious_harm"], medical: ["medical"], other: ["other"],
  },
  conditionMeans: {
    safety_threat_only: { behavior: ["safety_threat"] }, serious_harm_only: { behavior: ["serious_harm"] },
    parent_consent: { consent: true }, iep_team: { specialEd: true, iep: true }, student_choice: { choice: true },
    as_law_allows: { meaning: "lawWordsKeepIt" }, other: {},
  },
};

/** The open question every rule carries for a handbook's own "as the law allows" words. */
export const LAW_WORDS_KEEP_IT = "lawWordsKeepIt";

/** Turns the AI's law part into a full rule in the engine/logic/rules format (a draft until a person reads it). */
export function toLogicRule(id: string, law: CompiledLaw, lawFile: string): LogicRule {
  const firstWords = law.forbids[0]?.words ?? law.covered.words[0];
  const start = law.covered.years[0];
  const meanings = law.meanings.some((m) => m.id === LAW_WORDS_KEEP_IT) ? law.meanings : [...law.meanings, {
    id: LAW_WORDS_KEEP_IT,
    question: "whether the handbook's own words \"as the law allows\" (or \"when legally authorized\") still leave this consequence in place",
    words: firstWords,
  }];
  return {
    id, cardId: "draft", title: law.title, state: id.slice(0, 2).toUpperCase(), lawFile, lawCite: law.lawCite, topic: law.topic,
    covered: { ...law.covered, unknownYears: [Math.max(start, 2024), Math.max(start, 2024, 2027)] },
    ...HANDBOOK_SIDE,
    forbids: law.forbids,
    meanings,
    restates: { forces: ["forbidden", "defines_only"], words: [firstWords] },
    notEncoded: law.notEncoded,
  };
}
