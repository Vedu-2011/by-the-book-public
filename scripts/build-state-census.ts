import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readStateCensusVerdicts, type CensusedState } from "@/pipeline/states/census";
import { placeKey } from "@/engine/census-join";
import { handbookFamilyKey, handbookYearRank } from "@/engine/handbook";
import { keyFromFindings, labelsFromRows, parseCsv } from "@/scripts/census-lib";

type Finding = { id: string; docId: string; sourceUrl: string; page: number; ruleId: string; quote: string; level: string; status?: string };
type Result = { cds: string; docs?: Array<{ id: string; title: string; url: string; scope: "school" | "district"; districtCds: string; cds: string | null; schoolYear: string | null; textStatus?: string }>; findings: Finding[] };
type Index = { generatedAt: string };

export function buildStateCensusSummary(args: {
  state: CensusedState;
  stateDataDir: string;
  benchDir: string;
  outputDir: string;
}): Record<string, unknown> {
  const { state, stateDataDir, benchDir, outputDir } = args;
  const readJsonl = <T,>(path: string): T[] => readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T);
  const findings = readJsonl<Finding>(join(stateDataDir, "findings.jsonl")).filter((f) => f.ruleId === `${state}-recess` && f.level === "clear");
  const verdicts = readStateCensusVerdicts(state, stateDataDir, benchDir);
  const rows = parseCsv(readFileSync(join(benchDir, "to-label.csv"), "utf8")).map((row) => ({ id: row.id ?? "", link: row["handbook link"] ?? "", page: row.page ?? "", "passage text": row["passage text"] ?? row.passage_text ?? "" }));
  const documents = readJsonl<{ url: string; textStatus?: string }>(join(stateDataDir, "documents.jsonl"));
  const readLinks = new Set(documents.filter((doc) => doc.textStatus !== "failed").map((doc) => doc.url));
  const key = keyFromFindings(rows, findings, state.toUpperCase(), `${state}-recess`, readLinks);
  const claude = labelsFromRows(parseCsv(readFileSync(join(benchDir, "labels-claude.csv"), "utf8")), new Set(key.map((row) => row.id)), "Claude census labels");
  const codex = labelsFromRows(parseCsv(readFileSync(join(benchDir, "labels-codex.csv"), "utf8")), new Set(key.map((row) => row.id)), "Codex census labels");
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const checkedIds = new Set(key.filter((row) => row.kind === "clear" && claude.has(row.id) && codex.has(row.id))
    .flatMap((row) => row.findingIds.filter((id) => {
      const finding = findings.find((candidate) => candidate.id === id);
      const source = rowById.get(row.id);
      return finding && source?.["passage text"]?.includes(finding.quote);
    })));
  const checked = findings.filter((finding) => checkedIds.has(finding.id));
  const confirmed = checked.filter((f) => verdicts.confirmed.has(placeKey(f.docId, f.ruleId, f.page)));
  const currentSchools = JSON.parse(readFileSync(join(outputDir, "schools.json"), "utf8")) as { cds: string }[];
  const currentSchoolIds = new Set(currentSchools.map((school) => school.cds));
  const publishedFindings: Finding[] = [];
  const docsById = new Map<string, NonNullable<Result["docs"]>[number]>();
  const ownersByDocId = new Map<string, Set<string>>();
  for (const name of readdirSync(join(outputDir, "results")).filter((file) => file.endsWith(".json"))) {
    const result = JSON.parse(readFileSync(join(outputDir, "results", name), "utf8")) as Result;
    if (!currentSchoolIds.has(name.slice(0, -".json".length))) continue;
    publishedFindings.push(...result.findings.filter((f) => f.level === "clear" && f.status !== "fixed"));
    for (const doc of result.docs ?? []) {
      docsById.set(doc.id, doc);
      ownersByDocId.set(doc.id, (ownersByDocId.get(doc.id) ?? new Set()).add(result.cds));
    }
  }
  const checkedQuotes = new Set(checked.filter((f) => verdicts.confirmed.has(placeKey(f.docId, f.ruleId, f.page)))
    .map((f) => `${f.sourceUrl}\0${f.page}\0${f.quote}`));
  const unbackedPublished = publishedFindings.filter((f) => !checkedQuotes.has(`${f.sourceUrl}\0${f.page}\0${f.quote}`));
  if (unbackedPublished.length) throw new Error(`Published clear findings include ${unbackedPublished.length} passage(s) not confirmed by both blind readers; rebuild state results before writing census.json.`);
  const index = JSON.parse(readFileSync(join(outputDir, "index.json"), "utf8")) as Index;
  const familyForDoc = (docId: string) => {
    const doc = docsById.get(docId);
    if (!doc) return null;
    const owner = `${doc.scope}:${doc.districtCds}:${[...(ownersByDocId.get(docId) ?? [])].sort().join(",")}`;
    return handbookFamilyKey(doc.title, doc.url, owner);
  };
  const latestEditionByFamily = new Map<string, number>();
  for (const [docId, doc] of docsById) {
    if (doc.textStatus !== "ok") continue;
    const family = familyForDoc(docId);
    if (family) latestEditionByFamily.set(family, Math.max(latestEditionByFamily.get(family) ?? -1, handbookYearRank(doc.schoolYear, doc.title, doc.url)));
  }
  const currentEditionFamily = (docId: string) => {
    const doc = docsById.get(docId), family = familyForDoc(docId);
    return doc && doc.textStatus === "ok" && family && handbookYearRank(doc.schoolYear, doc.title, doc.url) === latestEditionByFamily.get(family) ? family : null;
  };
  const confirmedHandbooks = new Set(confirmed.flatMap((finding) => {
    const family = currentEditionFamily(finding.docId);
    return family ? [family] : [];
  }));
  const currentFamilies = new Set(publishedFindings.flatMap((finding) => {
    if (!verdicts.confirmed.has(placeKey(finding.docId, finding.ruleId, finding.page))) return [];
    const family = currentEditionFamily(finding.docId);
    return family ? [family] : [];
  }));
  const summary = {
    generatedAt: index.generatedAt,
    clearFindingsChecked: checked.length,
    confirmedByBothReaders: confirmed.length,
    handbooksWithConfirmedClearFindings: confirmedHandbooks.size,
    publishedClearFindings: publishedFindings.length,
    publishedHandbooksWithClearFindings: currentFamilies.size,
  };
  writeFileSync(join(outputDir, "census.json"), `${JSON.stringify(summary, null, 2)}\n`);
  return summary;
}
