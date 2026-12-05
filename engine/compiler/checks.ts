import { quoteInText } from "@/engine/bench/baseline";
import { lawWords, ruleProblems, type LogicRule } from "@/engine/logic/rule";
import type { CompiledLaw } from "@/engine/compiler/schema";

// Checks on a compiled rule done by plain code, never by an AI's say-so (docs/COMPILER.md B2 a, b).

/** The law's own words: header lines of the saved file (title, source link, date read, notes) are left out. */
export function lawBody(lawText: string): string {
  const lines = lawWords(lawText).split("\n");
  const rule = lines.findIndex((l) => /^-{3,}\s*$/.test(l.trim()));
  const body = rule >= 0 && rule < 12 ? lines.slice(rule + 1) : lines;
  return body.filter((l) => !/^(#|Source:|Read:|History line|Official source|Date fetched|Source note|Used by|Note:)/i.test(l.trim())).join("\n");
}

/** Every words string the compiler wrote, with where it sits. */
export function compiledWords(law: CompiledLaw): Array<{ where: string; words: string }> {
  return [
    ...law.covered.words.map((w) => ({ where: "covered", words: w })),
    ...law.forbids.flatMap((f) => [{ where: `forbids.${f.id}`, words: f.words }, ...f.unless.map((u) => ({ where: `forbids.${f.id}.unless.${u.id}`, words: u.words }))]),
    ...law.meanings.map((m) => ({ where: `meanings.${m.id}`, words: m.words })),
    ...law.notEncoded.map((n, i) => ({ where: `notEncoded[${i}]`, words: n.words })),
    ...law.newWords.map((n, i) => ({ where: `newWords[${i}]`, words: n.words })),
  ];
}

/** a. Word check: every words string is in the law's own words (not the file's header). Returns the ones that are not. */
export function wordCheck(law: CompiledLaw, lawText: string): Array<{ where: string; words: string }> {
  const text = lawBody(lawText);
  return compiledWords(law).filter((w) => !quoteInText(w.words, text));
}

/** Other problems with the rule as a rule (unknown open-question ids, grades out of range), from engine/logic/rule.ts. */
export function shapeProblems(rule: LogicRule, lawText: string): string[] {
  return ruleProblems(rule, lawText).filter((p) => !p.startsWith("words not in"));
}

const DUTY = /\b(shall|must|may not|unless|except|only if|does not apply|do not apply)\b/i;
const squash = (s: string) => s.toLowerCase().replace(/[‘’`]/g, "'").replace(/[“”]/g, "\"").replace(/\s+/g, " ").trim();

/** The law's sentences (split at sentence ends and at list items like "(2)"). */
export function sentences(lawText: string): string[] {
  return lawBody(lawText)
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.;:])\s+(?=\([a-zA-Z0-9]{1,4}\)|[A-Z0-9“"])/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
}

/** Sentences that hold a duty, a ban or an exception. */
export const dutySentences = (lawText: string) => sentences(lawText).filter((s) => DUTY.test(s));

/** b. Coverage: duty/ban/exception sentences that no rule line points to and notEncoded does not list. */
export const coverageGaps = (law: CompiledLaw, lawText: string): string[] => coverageGapsOfWords(compiledWords(law).map((w) => w.words), lawText);

/** The same coverage check for any list of words (used on the hand-written rules too). */
export function coverageGapsOfWords(words: string[], lawText: string): string[] {
  const used = words.map(squash);
  return dutySentences(lawText).filter((s) => {
    const q = squash(s);
    return !used.some((w) => q.includes(w) || w.includes(q));
  });
}
