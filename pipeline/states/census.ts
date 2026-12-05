import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { placeKey, type CensusVerdicts } from "@/engine/census-join";
import { keyFromFindings, labelsFromRows, parseCsv } from "@/scripts/census-lib";

export type CensusedState = "mn" | "ok";

type FindingRow = { id: string; docId: string; sourceUrl: string; page: number; level: string; ruleId: string; quote: string };
type DocumentRow = { url: string; textStatus?: string };

function readJsonl<T>(path: string): T[] {
  let source: string;
  try { source = readFileSync(path, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new Error(`State census input is missing: ${path}`);
    throw error;
  }
  return source.split(/\r?\n/).filter((line) => line.trim()).map((line, index) => {
    try { return JSON.parse(line) as T; }
    catch { throw new Error(`Invalid JSON on line ${index + 1} of ${path}`); }
  });
}

/**
 * Read a state's blind census answers and make every saved clear page possible unless both readers confirmed it.
 * Clear pages added after the census was drawn also stay possible until they have a row in a later census.
 */
export function readStateCensusVerdicts(state: CensusedState, dataDir: string, benchDir = join(process.cwd(), "bench/census", state)): CensusVerdicts {
  const rule = `${state}-recess`;
  const toLabelPath = join(benchDir, "to-label.csv");
  const claudePath = join(benchDir, "labels-claude.csv");
  const codexPath = join(benchDir, "labels-codex.csv");
  for (const path of [toLabelPath, claudePath, codexPath]) {
    if (!existsSync(path)) throw new Error(`State census input is missing: ${path}`);
  }

  const rows = parseCsv(readFileSync(toLabelPath, "utf8")).map((row) => ({
    id: row.id ?? "",
    link: row["handbook link"] ?? "",
    page: row.page ?? "",
    passage: row["passage text"] ?? row.passage_text ?? "",
  }));
  const findings = readJsonl<FindingRow>(join(dataDir, "findings.jsonl"));
  const documents = readJsonl<DocumentRow>(join(dataDir, "documents.jsonl"));
  const readLinks = new Set(documents.filter((document) => document.textStatus !== "failed").map((document) => document.url));
  const key = keyFromFindings(rows, findings, state.toUpperCase(), rule, readLinks);
  const ids = new Set(key.map((row) => row.id));
  const readerA = labelsFromRows(parseCsv(readFileSync(claudePath, "utf8")), ids, claudePath);
  const readerB = labelsFromRows(parseCsv(readFileSync(codexPath, "utf8")), ids, codexPath);
  // Apply each labeled URL/page outcome to every matching document record. Some handbooks have duplicate
  // saved document IDs for one URL; the census judges the source page, not one internal document ID.
  const confirmedPages = new Map<string, boolean>();
  const rowById = new Map(rows.map((row) => [row.id, row]));
  for (const row of key) {
    if (row.kind !== "clear") continue;
    const source = rowById.get(row.id);
    if (!source) continue;
    const pageKey = `${source.link}\0${source.page.trim()}`;
    const reviewedQuotesMatch = row.findingIds.length > 0 && row.findingIds.every((id) => {
      const finding = findings.find((candidate) => candidate.id === id);
      if (!finding || finding.sourceUrl !== source.link || String(finding.page) !== source.page.trim()) return false;
      return source.passage.includes(finding.quote);
    });
    const confirmed = reviewedQuotesMatch && readerA.get(row.id) === "conflict" && readerB.get(row.id) === "conflict";
    confirmedPages.set(pageKey, (confirmedPages.get(pageKey) ?? true) && confirmed);
  }

  const verdicts: CensusVerdicts = { confirmed: new Set(), unconfirmed: new Set() };
  for (const finding of findings) {
    if (finding.ruleId !== rule || finding.level !== "clear") continue;
    const place = placeKey(finding.docId, finding.ruleId, finding.page);
    const pageKey = `${finding.sourceUrl}\0${finding.page}`;
    if (confirmedPages.get(pageKey) === true) verdicts.confirmed.add(place);
    else verdicts.unconfirmed.add(place);
  }
  return verdicts;
}
