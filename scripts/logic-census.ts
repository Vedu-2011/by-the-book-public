import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { quoteInText } from "@/engine/bench/baseline";
import type { LogicRuleId } from "@/engine/logic/rule";
import { DATA_DIR, readPages } from "@/scripts/baseline-data";
import { parseCsv } from "@/scripts/census-lib";
import { readDocs, startYear, type Item } from "@/scripts/logic-data";

// The census set (bench/census/live/to-label.csv, made by scripts/census.ts) as logic-check items (prompts/logic-3-claude.md
// step 2). Only to-label.csv is read: never a label file, the key, or $DATA_DIR/census/. The known facts are the ones the
// blind readers see in the same row (grades, school year), so both sides work from the same facts.

const RULE_OF: Record<string, { rule: LogicRuleId; dataDir: string }> = {
  "recess-punishment": { rule: "ca-recess", dataDir: DATA_DIR },
  "defiance-suspension": { rule: "ca-defiance", dataDir: DATA_DIR },
  "il-recess": { rule: "il-recess", dataDir: join(DATA_DIR, "states/il") },
};

export const CENSUS_FILE = join(process.cwd(), "bench/census/live/to-label.csv");

const GRADE: Record<string, number> = { PK: -1, TK: -1, P: -1, K: 0 };
const grade = (g: string) => (g.toUpperCase() in GRADE ? GRADE[g.toUpperCase()] : /^\d+$/.test(g) ? Number(g) : null);

/** "6–12; K–5" → [0, 12]; "not stated" → null. */
export function gradeSpanOf(text: string): [number, number] | null {
  const nums = text.split(/[;,]/).flatMap((part) => part.trim().split(/[–-]/).map((g) => grade(g.trim()))).filter((n): n is number => n !== null);
  return nums.length ? [Math.max(-1, Math.min(...nums)), Math.min(12, Math.max(...nums))] : null;
}

/** Does a saved page hold this passage? The set masks contact details ("[phone]", "[email]"), so the longest unmasked
 * stretch is matched (at most 120 characters of it). */
export function holdsPassage(pageText: string, passage: string): boolean {
  const longest = passage.split(/\[[a-z ]+\]/i).map((s) => s.trim()).sort((a, b) => b.length - a.length)[0] ?? "";
  return longest.length >= 30 && quoteInText(longest.slice(0, 120), pageText);
}

export async function censusItems(): Promise<{ items: Item[]; missing: string[] }> {
  const rows = parseCsv(await readFile(CENSUS_FILE, "utf8"));
  const byUrl = new Map<string, Map<string, string[]>>();
  const items: Item[] = [];
  const missing: string[] = [];
  for (const r of rows) {
    const spec = RULE_OF[r.rule];
    if (!spec) { missing.push(`${r.id}: no logic rule for ${r.rule}`); continue; }
    if (!byUrl.has(spec.dataDir)) {
      const m = new Map<string, string[]>();
      for (const d of (await readDocs(spec.dataDir)).values()) m.set(d.url, [...(m.get(d.url) ?? []), d.id]);
      byUrl.set(spec.dataDir, m);
    }
    const page = Number(r.page);
    let docId: string | null = null;
    for (const id of byUrl.get(spec.dataDir)!.get(r.handbook_link) ?? []) {
      const p = (await readPages(join(spec.dataDir, "text"), id))?.find((x) => x.page === page);
      if (p && holdsPassage(p.text, r.passage_text)) { docId = id; break; }
    }
    if (!docId) { missing.push(`${r.id}: no saved handbook page holds the passage`); continue; }
    items.push({
      key: `census:${r.id}`, kind: "census", set: `census-${r.rule}`, split: "census", rule: spec.rule, cardId: r.rule,
      dataDir: spec.dataDir, passageId: r.id, docId, page, text: r.passage_text, today: null, labels: {},
      ctx: { schoolYear: startYear(r.school_year), schoolGrades: gradeSpanOf(r.grades) }, findingIds: [],
    });
  }
  return { items, missing };
}
