import { createHash } from "node:crypto";
import { CompiledLawSchema, toLogicRule, type CompiledLaw } from "@/engine/compiler/schema";
import { coverageGaps, lawBody, shapeProblems, wordCheck } from "@/engine/compiler/checks";
import { PROMPTS, repairPrompt, type PromptVariant } from "@/engine/compiler/prompt";
import type { LogicRule } from "@/engine/logic/rule";

// One compilation: prompt → the AI's JSON → checks by code → at most one repair round with the problems code found.
// The AI never says whether its rule is right; code reports what passed.

export type Ask = (prompt: string, round: number) => Promise<string>;

export type Checked = {
  parsed: boolean; parseError?: string;
  wordMisses: Array<{ where: string; words: string }>; coverageGaps: string[]; shape: string[];
};

export type Compilation = {
  lawId: string; variant: PromptVariant; model: string; rounds: number;
  firstTry: Checked; final: Checked; law: CompiledLaw | null; rule: LogicRule | null;
};

export const promptHash = (variant: PromptVariant) => createHash("sha256").update(PROMPTS[variant]("§LAW§")).digest("hex").slice(0, 16);

/** The JSON object in a model answer (code fences and any text around it removed). */
export function parseLaw(text: string): { law: CompiledLaw | null; error?: string } {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) return { law: null, error: "no JSON object in the answer" };
  try {
    const r = CompiledLawSchema.safeParse(JSON.parse(text.slice(start, end + 1)));
    return r.success ? { law: r.data } : { law: null, error: r.error.issues.slice(0, 8).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  } catch (e) {
    return { law: null, error: `JSON: ${(e as Error).message}` };
  }
}

export function checkLaw(lawId: string, text: string, lawText: string, lawFile: string): { checked: Checked; law: CompiledLaw | null; rule: LogicRule | null } {
  const { law, error } = parseLaw(text);
  if (!law) return { checked: { parsed: false, parseError: error, wordMisses: [], coverageGaps: [], shape: [] }, law: null, rule: null };
  const rule = toLogicRule(lawId, law, lawFile);
  return { checked: { parsed: true, wordMisses: wordCheck(law, lawText), coverageGaps: coverageGaps(law, lawText), shape: shapeProblems(rule, lawText) }, law, rule };
}

export const problemsOf = (c: Checked): string[] => [
  ...(c.parsed ? [] : [`The answer was not valid: ${c.parseError}`]),
  ...c.wordMisses.map((w) => `${w.where}: these words are not in the law text exactly as written: "${w.words}"`),
  ...c.coverageGaps.map((s) => `This sentence holds a duty, ban or exception but no rule line points to it and notEncoded does not list it: "${s}"`),
  ...c.shape,
];

/** Compile one law with one set of instructions. `ask` is live or replay (scripts/compile.ts). */
export async function compileLaw(lawId: string, lawText: string, lawFile: string, variant: PromptVariant, model: string, ask: Ask): Promise<Compilation> {
  const first = PROMPTS[variant](lawBody(lawText).trim());
  const a1 = await ask(first, 1);
  const r1 = checkLaw(lawId, a1, lawText, lawFile);
  const problems = problemsOf(r1.checked);
  if (!problems.length) return { lawId, variant, model, rounds: 1, firstTry: r1.checked, final: r1.checked, law: r1.law, rule: r1.rule };
  const a2 = await ask(repairPrompt(first, problems, a1), 2);
  const r2 = checkLaw(lawId, a2, lawText, lawFile);
  return { lawId, variant, model, rounds: 2, firstTry: r1.checked, final: r2.checked, law: r2.law, rule: r2.rule };
}
