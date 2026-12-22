// Loads every published state the same way the site does, and builds the combined research tables in memory.
// Shared by build.ts (writes the files) and the tests (checks the committed files equal a fresh build).
import type { RuleCard } from "@/lib/schema";
import { loadAllResults, loadIndex, loadRules, loadSchools } from "@/lib/ui/data";
import { loadStateIndex, loadStateResults, loadStateSchools } from "@/lib/ui/state-data";
import { onLaws } from "@/lib/ui/laws";
import { OTHER_STATES } from "@/lib/ui/states";
import type { StateInput } from "./rows";
import type { TableInput } from "./tables";
import { loadArchive, loadNces, tableTexts } from "./build-tables";

export interface Loaded { input: StateInput; dataDate: string; generatedAt: string; handbooksRead: number }

export function load(): Loaded[] {
  const rules = loadRules();
  const out: Loaded[] = [];
  const ca = loadIndex();
  if (ca) out.push({ input: { state: "CA", schools: loadSchools(), results: loadAllResults(), rules: onLaws(rules, "CA") }, dataDate: ca.dataDate, generatedAt: ca.generatedAt, handbooksRead: ca.counts.handbooksRead });
  for (const code of OTHER_STATES) {
    const index = loadStateIndex(code);
    const lawsOn = onLaws(rules, code);
    if (!index || lawsOn.length === 0) continue;
    out.push({ input: { state: code, schools: loadStateSchools(code), results: loadStateResults(code), rules: lawsOn }, dataDate: index.dataDate, generatedAt: index.generatedAt, handbooksRead: index.counts.handbooksRead });
  }
  return out;
}

export function buildTables(loaded: readonly Loaded[]): { tableInputs: TableInput[]; tables: ReturnType<typeof tableTexts> } {
  const nces = loadNces();
  const archive = loadArchive();
  const tableInputs: TableInput[] = loaded.map(({ input, generatedAt }) => ({
    state: input.state, schools: input.schools, results: input.results, rules: input.rules as RuleCard[], generatedAt, ncesByCds: nces, archive,
  }));
  return { tableInputs, tables: tableTexts(tableInputs, loaded.flatMap(({ input }) => input.rules as RuleCard[])) };
}
