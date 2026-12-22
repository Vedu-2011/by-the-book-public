// File side of the combined tables (handbooks.csv, findings.csv, laws.csv): loads the extra inputs (California NCES
// ids, Internet Archive copies, accuracy tests, the 50-state recess list), writes the CSVs, their Parquet copies
// (DuckDB CLI) and the release zip. Called by build.ts. No network, no AI, $0.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { RuleCard } from "@/lib/schema";
import { publicRoot } from "@/lib/ui/data";
import { COLUMNS } from "./codebook";
import { toCsv } from "./rows";
import {
  ALL_FINDING_COLUMNS, HANDBOOK_COLUMNS, LAW_COLUMNS, allFindingRows, handbookRows, lawRows,
  type LawBench, type NcesIds, type TableInput,
} from "./tables";

const ROOT = process.cwd();

export function loadNces(): Map<string, NcesIds> {
  const file = path.join(ROOT, "research", "dataset", "ca-nces.json");
  const data = JSON.parse(readFileSync(file, "utf8")) as { ids: Record<string, NcesIds> };
  return new Map(Object.entries(data.ids));
}

interface Copy { date: string; archiveUrl?: string; quotePresent?: boolean | string; mark?: string }
interface ArchiveRow { docId?: string; sourceUrl?: string; linkUsed?: string; copies?: Copy[] }

/** Archive timelines say quotePresent "unreadable"; history rows say mark "could not read". */
const isUnreadable = (c: Copy): boolean => c.quotePresent === "unreadable" || c.mark === "could not read";
const holdsQuote = (c: Copy): boolean => c.quotePresent === true || c.mark === "present";

function readArchiveRows(): ArchiveRow[] {
  const folders = [path.join(publicRoot(), "archive"), path.join(publicRoot(), "live", "history")];
  return folders.filter(existsSync).flatMap((folder) =>
    readdirSync(folder)
      .filter((name) => name.endsWith(".json") && name !== "index.json")
      .map((name) => JSON.parse(readFileSync(path.join(folder, name), "utf8")) as ArchiveRow),
  );
}

/**
 * Best saved Internet Archive copy per handbook id and per link, from the archive timelines and history rows.
 * A copy marked unreadable (cut-off PDF) in ANY file is never used. A copy confirmed to hold the quote beats one
 * that is not; after that the newest wins. No readable copy = no link (the cell stays empty).
 */
export function loadArchive(): Map<string, string> {
  const rows = readArchiveRows();
  const unreadable = new Set(rows.flatMap((r) => (r.copies ?? []).filter(isUnreadable).map((c) => c.archiveUrl)));
  const best = new Map<string, { rank: number; date: string; url: string }>();
  const offer = (key: string | undefined, copies: Copy[] | undefined) => {
    if (!key) return;
    for (const c of copies ?? []) {
      if (!c.archiveUrl?.startsWith("https://web.archive.org/") || unreadable.has(c.archiveUrl)) continue;
      const rank = holdsQuote(c) ? 1 : 0;
      const prev = best.get(key);
      if (!prev || rank > prev.rank || (rank === prev.rank && c.date > prev.date)) best.set(key, { rank, date: c.date, url: c.archiveUrl });
    }
  };
  for (const row of rows) {
    offer(row.docId, row.copies);
    offer(row.sourceUrl, row.copies);
    offer(row.linkUsed, row.copies);
  }
  return new Map([...best].map(([key, v]) => [key, v.url]));
}

/** Every accuracy test file, by the rule it tests (the file's own "rule" field). */
export function loadBenches(): Map<string, LawBench> {
  const live = path.join(publicRoot(), "live");
  const files = [path.join(live, "bench.json"), path.join(live, "bench-defiance-suspension.json")];
  const states = path.join(live, "states");
  if (existsSync(states)) for (const s of readdirSync(states)) files.push(path.join(states, s, "bench.json"));
  const out = new Map<string, LawBench>();
  for (const file of files) {
    if (!existsSync(file)) continue;
    const b = JSON.parse(readFileSync(file, "utf8")) as { rule?: string; gate?: { passed?: boolean }; keys?: LawBench["keys"]; scores?: LawBench["scores"] };
    if (!b.rule || !b.keys || !b.scores) continue;
    out.set(b.rule, { passed: typeof b.gate?.passed === "boolean" ? b.gate.passed : null, keys: b.keys, scores: b.scores });
  }
  return out;
}

/** A small CSV reader for the 50-state list (quoted cells with commas). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** State → BAN / LIMIT / POLICY_ONLY / NONE from data/laws/recess-withholding-states.csv. */
export function loadRecessTypes(): Map<string, string> {
  const file = path.join(ROOT, "data", "laws", "recess-withholding-states.csv");
  if (!existsSync(file)) return new Map();
  const [head, ...rows] = parseCsv(readFileSync(file, "utf8"));
  const stateAt = head.indexOf("state");
  const typeAt = head.indexOf("type");
  return new Map(rows.filter((r) => r[stateAt]).map((r) => [r[stateAt], r[typeAt]]));
}

const isRecessRule = (rule: RuleCard) => /recess/.test(rule.id);

export interface TableText {
  handbooks: { text: string; rows: number };
  findings: { text: string; rows: number };
  laws: { text: string; rows: number };
}

export function tableTexts(inputs: readonly TableInput[], rules: readonly RuleCard[]): TableText {
  const handbooks = inputs.flatMap(handbookRows);
  const findings = inputs.flatMap(allFindingRows);
  const benches = loadBenches();
  const recessTypes = loadRecessTypes();
  const laws = lawRows(rules.map((rule) => ({
    rule,
    bench: benches.get(rule.id) ?? null,
    recessLawType: isRecessRule(rule) ? recessTypes.get(rule.jurisdiction) ?? "" : "",
  })));
  return {
    handbooks: { text: toCsv(HANDBOOK_COLUMNS, handbooks), rows: handbooks.length },
    findings: { text: toCsv(ALL_FINDING_COLUMNS, findings), rows: findings.length },
    laws: { text: toCsv(LAW_COLUMNS, laws), rows: laws.length },
  };
}

const SQL_TYPE = { string: "VARCHAR", integer: "INTEGER", decimal: "DOUBLE", boolean: "BOOLEAN", date: "DATE" } as const;

/** Writes <name>.parquet next to <name>.csv with DuckDB: every cell read as text, then cast by the codebook type. */
export function writeParquet(dir: string, csvName: string, columns: readonly string[]): string {
  const parquetName = csvName.replace(/\.csv$/, ".parquet");
  const select = columns.map((c) => {
    const type = SQL_TYPE[COLUMNS[c].type];
    const value = `NULLIF("${c}", '')`;
    return type === "VARCHAR" ? `${value} AS "${c}"` : `CAST(${value} AS ${type}) AS "${c}"`;
  }).join(", ");
  const csvPath = path.join(dir, csvName).replace(/'/g, "''");
  const outPath = path.join(dir, parquetName).replace(/'/g, "''");
  const sql = `COPY (SELECT ${select} FROM read_csv('${csvPath}', header=true, all_varchar=true, quote='"', escape='"')) TO '${outPath}' (FORMAT parquet, COMPRESSION zstd);`;
  execFileSync("duckdb", ["-c", sql], { stdio: "pipe" });
  return parquetName;
}

/** The release zip. File times are fixed so the same inputs give the same bytes. */
export function writeZip(dir: string, zipName: string, files: readonly string[]): void {
  const work = mkdtempSync(path.join(tmpdir(), "btb-zip-"));
  try {
    const fixed = new Date("2026-01-01T00:00:00Z");
    for (const f of files) {
      copyFileSync(path.join(dir, f), path.join(work, f));
      utimesSync(path.join(work, f), fixed, fixed);
    }
    rmSync(path.join(dir, zipName), { force: true });
    execFileSync("zip", ["-X", "-q", "-j", path.join(dir, zipName), ...files.map((f) => path.join(work, f))], { stdio: "pipe" });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
