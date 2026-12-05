import { quoteInText } from "@/engine/bench/baseline";
import { CONDITIONS, CONSEQUENCES, FORCES, GRADE_MAX, GRADE_MIN, REASONS, type Condition, type Consequence, type Force, type Reason } from "@/engine/logic/vocab";
import { FACT_SLOTS, type Fact, type FactSlot, type Facts } from "@/lib/schema/logic";

// Facts → the checker's input. Code, not the AI, decides which facts are kept: a fact whose value is not in the
// vocabulary, or whose words are not in the passage, is rejected (and recorded with the reason).

/** One handbook rule as the checker sees it. Empty lists = not stated (except conditions: none stated = none). */
export type HandbookRule = {
  consequences: Consequence[];
  forces: Force[];
  reasons: Reason[];
  conditions: Condition[];
  grades: [number, number] | null;
  words: Partial<Record<FactSlot, string[]>>;
};

export type Rejected = Fact & { why: string };
export type KeptFact = Fact & { rule: number };

const GRADE_WORD: Record<string, number> = { tk: -1, pk: -1, prek: -1, "pre-k": -1, k: 0, kindergarten: 0 };

/** "0-5", "K-5", "6–8", "9" → [lo, hi]; null if it is not a grade range. */
export function parseGrades(value: string): [number, number] | null {
  const parts = value.toLowerCase().replace(/grades?/g, "").replace(/[–—]/g, "-").split(/\s*(?:-|to|through)\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 1 || parts.length > 2) return null;
  const num = (p: string) => (p in GRADE_WORD ? GRADE_WORD[p] : /^-?\d{1,2}$/.test(p) ? Number(p) : NaN);
  const lo = num(parts[0]);
  const hi = num(parts[parts.length - 1]);
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo > hi || lo < GRADE_MIN || hi > GRADE_MAX) return null;
  return [lo, hi];
}

const VALUES: Record<Exclude<FactSlot, "grades">, readonly string[]> = { consequence: CONSEQUENCES, force: FORCES, reason: REASONS, condition: CONDITIONS };

/** Why a fact is rejected, or null if it is kept. */
export function factProblem(fact: Fact, passage: string): string | null {
  if (!FACT_SLOTS.includes(fact.slot)) return `unknown slot ${fact.slot}`;
  if (fact.value === "not_stated") return "not stated";
  if (fact.slot === "grades" ? parseGrades(fact.value) === null : !VALUES[fact.slot].includes(fact.value)) return `value "${fact.value}" is not allowed for ${fact.slot}`;
  if (!fact.words.trim()) return "no words given";
  if (!quoteInText(fact.words, passage)) return "words are not in the passage";
  return null;
}

const uniq = <T>(values: T[]) => [...new Set(values)];

/** Keep only facts with allowed values and words found in the passage; group them into handbook rules. */
export function checkFacts(facts: Facts, passage: string): { rules: HandbookRule[]; kept: KeptFact[]; rejected: Rejected[] } {
  const kept: KeptFact[] = [];
  const rejected: Rejected[] = [];
  const rules = facts.rules.map((r, index) => {
    const ok = r.facts.filter((fact) => {
      const why = factProblem(fact, passage);
      if (why && why !== "not stated") rejected.push({ ...fact, why });
      return why === null;
    });
    kept.push(...ok.map((fact) => ({ ...fact, rule: index })));
    return toHandbookRule(ok);
  });
  return { rules, kept, rejected };
}

/** Kept facts → one handbook rule. Several grade facts are joined into the smallest range covering them. */
export function toHandbookRule(facts: Fact[]): HandbookRule {
  const of = (slot: FactSlot) => facts.filter((f) => f.slot === slot);
  const ranges = of("grades").map((f) => parseGrades(f.value)!).filter(Boolean);
  const words: HandbookRule["words"] = {};
  for (const f of facts) (words[f.slot] ??= []).push(f.words);
  return {
    consequences: uniq(of("consequence").map((f) => f.value as Consequence)),
    forces: uniq(of("force").map((f) => f.value as Force)),
    reasons: uniq(of("reason").map((f) => f.value as Reason)),
    conditions: uniq(of("condition").map((f) => f.value as Condition)),
    grades: ranges.length ? [Math.min(...ranges.map((r) => r[0])), Math.max(...ranges.map((r) => r[1]))] : null,
    words,
  };
}

export const STATED_SLOTS = (rule: HandbookRule): FactSlot[] => FACT_SLOTS.filter((slot) => (rule.words[slot] ?? []).length > 0);
export const notStatedSlots = (rule: HandbookRule): FactSlot[] => FACT_SLOTS.filter((slot) => !(rule.words[slot] ?? []).length);
