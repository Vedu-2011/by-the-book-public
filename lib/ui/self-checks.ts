// "How we check ourselves" (ui-3-claude-b.md step 5): one card per self-check, every number read from a data file.
// Pure functions over parsed files; lib/ui/data.ts reads them. A file built from the findings must say which findings
// (sourceFindingsGeneratedAt, "CA:<index generatedAt>;IL:<…>"); one that doesn't match today's indexes shows
// "being rebuilt", never an old number. Never "proof", "proved", "guaranteed", "first" or "copied".

export type Freshness = "current" | "rebuilding";

/** "CA:2026-…Z;IL:2026-…Z" → { CA: "2026-…Z", IL: "2026-…Z" }. */
export function parseSourceClock(value: unknown): Record<string, string> | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const out: Record<string, string> = {};
  for (const part of value.split(";")) {
    const at = part.indexOf(":");
    if (at <= 0) return null;
    out[part.slice(0, at).trim()] = part.slice(at + 1).trim();
  }
  return out;
}

/** Current only when the file names the exact findings indexes the site shows today (every state). */
export function freshness(
  file: { sourceFindingsGeneratedAt?: unknown } | null,
  indexes: Record<string, string | undefined>,
): Freshness {
  const clock = parseSourceClock(file?.sourceFindingsGeneratedAt);
  if (!clock) return "rebuilding";
  const states = Object.entries(indexes).filter(([, at]) => at !== undefined);
  if (states.length === 0) return "rebuilding";
  return states.every(([state, at]) => clock[state] !== undefined && Date.parse(clock[state]) === Date.parse(at!))
    ? "current"
    : "rebuilding";
}

export interface CheckersAgree {
  agree: number;
  total: number;
}

/** TypeScript's answer ("final") against the Z3 solver's ("z3") on every benchmark passage both answered. */
export function checkersAgree(rows: readonly { final?: unknown; z3?: unknown }[]): CheckersAgree | null {
  const both = rows.filter((r) => typeof r.final === "string" && typeof r.z3 === "string");
  if (both.length === 0) return null;
  return { agree: both.filter((r) => r.final === r.z3).length, total: both.length };
}

export interface TrapSummary {
  passed: number;
  total: number;
  failed: { id: string; why: string }[];
}

export function trapSummary(file: unknown): TrapSummary | null {
  const f = file as { passed?: unknown; total?: unknown; results?: unknown } | null;
  if (!f || typeof f.passed !== "number" || typeof f.total !== "number" || !Array.isArray(f.results)) return null;
  const failed = (f.results as { id?: unknown; passed?: unknown; why?: unknown }[])
    .filter((r) => r.passed === false && typeof r.id === "string")
    .map((r) => ({ id: r.id as string, why: typeof r.why === "string" ? r.why : "" }));
  return { passed: f.passed, total: f.total, failed };
}

export interface ConsistencySummary {
  agree: number;
  checked: number;
  disagree: number;
}

export function consistencySummary(file: unknown): ConsistencySummary | null {
  const totals = (file as { totals?: Record<string, unknown> } | null)?.totals;
  if (!totals) return null;
  const { groupsAgree, groupsChecked, groupsDisagree } = totals;
  if (typeof groupsAgree !== "number" || typeof groupsChecked !== "number" || typeof groupsDisagree !== "number") return null;
  return { agree: groupsAgree, checked: groupsChecked, disagree: groupsDisagree };
}

export interface CompilerSummary {
  /** Laws where the two drafts (A and B) agreed fully, of all laws compiled. */
  draftsAgree: number;
  laws: number;
  /** Law-change replay (older vs current law, no AI): pages rerun, checkers agreeing, answers that changed. */
  replayPages: number | null;
  replayAgree: number | null;
  replayChanged: number | null;
}

export function compilerSummary(results: unknown, replay: unknown): CompilerSummary | null {
  if (!Array.isArray(results) || results.length === 0) return null;
  const draftsAgree = (results as { ab?: { same?: unknown } }[]).filter((r) => r.ab?.same === true).length;
  const r = replay as { pages?: unknown; runs?: { variant?: unknown; checkersAgree?: unknown; changed?: unknown }[] } | null;
  const runs = Array.isArray(r?.runs) ? r.runs : [];
  const run = runs.find((x) => x.variant === "A") ?? runs[0];
  return {
    draftsAgree,
    laws: results.length,
    replayPages: typeof r?.pages === "number" ? r.pages : null,
    replayAgree: typeof run?.checkersAgree === "number" ? run.checkersAgree : null,
    replayChanged: Array.isArray(run?.changed) ? run.changed.length : null,
  };
}

export interface CensusSummary {
  confirmed: number;
  of: number;
}

/** The score line `npx tsx scripts/census.ts score` writes into docs/CENSUS.md, or null while there is no score. */
export function censusSummary(doc: string | null): CensusSummary | null {
  const m = doc?.match(/Published clear findings: ([\d,]+); both readers say conflict on ([\d,]+)\./);
  if (!m) return null;
  const num = (s: string) => Number(s.replace(/,/g, ""));
  return { of: num(m[1]), confirmed: num(m[2]) };
}

/**
 * The "both readers must agree" rule is in the build (confirmed-claude-d.md): the census step marks every finding it
 * demotes with the "two readers" note, so a published finding carrying that note is the build's own record that the
 * rule ran. Read from the findings, never inferred from matching totals. `twoReadersNote` is the English message
 * (messages en.json findingNote.twoReaders), the exact string the build writes.
 */
export function headlineDoubleConfirmed(findings: readonly { note?: string | null }[], twoReadersNote: string): boolean {
  return twoReadersNote !== "" && findings.some((f) => f.note === twoReadersNote);
}
