import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { basename, join } from "node:path";
import { loadEnvConfig } from "@next/env";
import { ReuseSchema } from "@/lib/schema/reuse";
import { maskContactDetails } from "@/pipeline/reuse/text";
import { consistencyTotals, groupConsistencyObservations, resolvePublishedAnswer, type ConsistencyObservation } from "@/pipeline/consistency/analyze";
import { findingsSourceVersion } from "@/scripts/findings-source";

loadEnvConfig(process.cwd());
type SavedFinding = { id: string; docId: string; page: number; ruleId: string; level?: "clear" | "possible"; status?: string; sourceUrl?: string };
type ResultFile = { findings?: SavedFinding[]; docs?: Array<{ id: string; url: string }> };
type SavedSchool = { cds: string; name: string; gradeLow?: string; gradeHigh?: string };
type Card = { id: string; jurisdiction?: string; scope?: { gradeLow?: string; gradeHigh?: string }; appliesFrom?: string | null; effectiveDate?: string | null };
type Recording = { reading?: { verdict?: string; gradesNamed?: string | null; isPunishment?: boolean; safetyExceptionOnly?: boolean; quote?: string } };
type LogicFile = { findingIds?: string[]; findingId?: string; cardId?: string; doc?: { id?: string; schoolYear?: string | null }; page?: number; verdict?: string; todaysDecision?: string | null; facts?: Array<{ slot?: string; value?: string }> };

function filesUnder(dir: string): string[] {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(path) : entry.isFile() && entry.name.endsWith(".json") ? [path] : [];
  });
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8")) as unknown;
}

function gradeNumber(value: string | undefined): number | null {
  if (!value) return null;
  const grade = value.trim().toUpperCase();
  if (["PK", "PRESCHOOL"].includes(grade)) return -2;
  if (grade === "TK") return -1;
  if (grade === "K" || grade === "KG") return 0;
  const number = Number(grade.replace(/^(GRADE|GR)\s*/, ""));
  return Number.isInteger(number) && number >= 0 && number <= 12 ? number : null;
}

function gradeBand(school: SavedSchool | undefined, card: Card | undefined): { band: string; label: string } {
  const low = gradeNumber(school?.gradeLow);
  const high = gradeNumber(school?.gradeHigh);
  if (low === null || high === null) return { band: "unknown", label: "unknown" };
  const ruleLow = gradeNumber(card?.scope?.gradeLow);
  const ruleHigh = gradeNumber(card?.scope?.gradeHigh);
  if (ruleLow === null && ruleHigh === null) return { band: "unspecified", label: `${school?.gradeLow}-${school?.gradeHigh}` };
  const lower = ruleLow ?? -2;
  const upper = ruleHigh ?? 12;
  const relation = high < lower ? "below" : low > upper ? "above" : low >= lower && high <= upper ? "within" : "crosses";
  return { band: relation, label: `${school?.gradeLow}-${school?.gradeHigh}` };
}

function yearBand(schoolYear: string | null, card: Card | undefined): string {
  const startYear = Number(card?.appliesFrom?.match(/^(\d{4})/)?.[1] ?? card?.effectiveDate?.match(/^(\d{4})/)?.[1]);
  if (!Number.isFinite(startYear) || startYear <= 0) return "date-unspecified";
  if (!schoolYear) return "year-unknown";
  const schoolStart = Number(schoolYear.match(/^(\d{4})/)?.[1]);
  if (!Number.isFinite(schoolStart)) return "year-unknown";
  return schoolStart < startYear ? "before-rule-start" : "on-or-after-rule-start";
}

function sanitize(value: unknown, key = ""): unknown {
  if (/^(?:url|sourceUrl|handbookUrl)$/i.test(key)) return value;
  if (typeof value === "string") return maskContactDetails(value);
  if (Array.isArray(value)) return value.map((item) => sanitize(item));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([childKey, item]) => [childKey, sanitize(item, childKey)]));
  return value;
}

async function main() {
  const root = process.cwd();
  const dataDir = process.env.DATA_DIR ?? "data";
  const reuse = ReuseSchema.parse(readJson(join(root, "public-data/live/reuse.json")));
  const cards = new Map<string, Card>();
  for (const path of filesUnder(join(root, "engine/cards"))) {
    const card = readJson(path) as Card;
    cards.set(card.id, card);
  }
  const schools = new Map<string, SavedSchool>();
  for (const path of [join(root, "public-data/live/schools.json"), join(root, "public-data/live/states/il/schools.json")]) {
    try { for (const school of readJson(path) as SavedSchool[]) schools.set(school.cds, school); } catch { /* optional state snapshot */ }
  }

  const results = new Map<string, SavedFinding>();
  const documentUrls = new Map<string, string>();
  for (const path of [...filesUnder(join(root, "public-data/live/results")), ...filesUnder(join(root, "public-data/live/states/il/results"))]) {
    try {
      const result = readJson(path) as ResultFile;
      for (const doc of result.docs ?? []) documentUrls.set(doc.id, doc.url);
      for (const finding of result.findings ?? []) results.set(`${finding.docId}\0${finding.page}\0${finding.ruleId}`, finding);
    } catch { /* malformed result is not an answer record */ }
  }

  const recordings = new Map<string, Recording>();
  for (const path of filesUnder(join(dataDir, "recordings"))) {
    try {
      const decoded = decodeURIComponent(basename(path).replace(/\.json$/, ""));
      const [docId, page, cardId] = decoded.split(":");
      if (docId && page && cardId) recordings.set(`${docId}\0${page}\0${cardId}`, readJson(path) as Recording);
    } catch { /* malformed recording is not an answer record */ }
  }

  const logic = new Map<string, LogicFile>();
  for (const path of filesUnder(join(root, "public-data/live/logic"))) {
    try {
      const row = readJson(path) as LogicFile;
      for (const id of row.findingIds ?? (row.findingId ? [row.findingId] : [])) logic.set(id, row);
    } catch { /* malformed logic record is ignored */ }
  }

  const observations: ConsistencyObservation[] = [];
  let excludedUnknownGradeRecords = 0;
  let unclassifiablePublishedFindings = 0;
  for (const family of reuse.sentenceFamilies) {
    for (const member of family.members) {
      for (const ruleId of family.ruleIds) {
        const read = recordings.get(`${member.docId}\0${member.page}\0${ruleId}`);
        const finding = results.get(`${member.docId}\0${member.page}\0${ruleId}`);
        if (!read && !finding) continue;
        const answer = resolvePublishedAnswer(finding, Boolean(read));
        if (!answer) {
          unclassifiablePublishedFindings += 1;
          continue;
        }
        const logicRow = [...member.sourceIds, ...(finding ? [finding.id] : [])]
          .flatMap((id) => [id, id.replace(/^finding:/, "")])
          .map((id) => logic.get(id)).find((row) => row?.cardId === ruleId);
        const savedFacts = (logicRow?.facts ?? []).flatMap((fact) => fact.slot && fact.value ? [`${fact.slot}=${fact.value}`] : []);
        if (read?.reading) {
          if (read.reading.gradesNamed) savedFacts.push(`reader grades=${read.reading.gradesNamed}`);
          if (read.reading.isPunishment !== undefined) savedFacts.push(`reader punishment=${read.reading.isPunishment}`);
          if (read.reading.safetyExceptionOnly !== undefined) savedFacts.push(`reader safetyExceptionOnly=${read.reading.safetyExceptionOnly}`);
        }
        const card = cards.get(ruleId);
        const state = card?.jurisdiction ?? "unknown";
        const linkedSchools = [...new Map(member.schools.map((school) => [school.cds, school])).values()];
        const byGradeBand = new Map<string, Array<{ cds: string; name: string; grades: string }>>();
        for (const linked of linkedSchools) {
          const school = schools.get(linked.cds);
          const grades = gradeBand(school, card);
          if (!school || grades.band === "unknown") {
            excludedUnknownGradeRecords += 1;
            continue;
          }
          byGradeBand.set(grades.band, [
            ...(byGradeBand.get(grades.band) ?? []),
            { cds: school.cds, name: school.name, grades: grades.label },
          ]);
        }
        for (const [band, schoolProfiles] of byGradeBand) {
          const logicCheck = logicRow ? {
            answer: logicRow.verdict ?? "unknown",
            decision: logicRow.todaysDecision ?? null,
            facts: savedFacts,
          } : undefined;
          observations.push({
            familyId: family.id, wording: member.text, normalized: member.normalized, ruleId, state,
            gradeBand: band,
            yearBand: yearBand(member.schoolYear, card), docId: member.docId,
            title: member.title, page: member.page,
            school: schoolProfiles[0] ?? null,
            schoolProfiles,
            sourceUrl: finding?.sourceUrl ?? documentUrls.get(member.docId) ?? null,
            findingIds: member.sourceIds.flatMap((id) => {
              const normalizedId = id.replace(/^finding:/, "");
              return normalizedId === finding?.id ? [normalizedId] : [];
            }),
            answer, ...(logicCheck ? { logicCheck } : {}), savedFacts, schoolYear: member.schoolYear,
          });
        }
      }
    }
  }

  const allGroups = groupConsistencyObservations(observations);
  const disagreements = allGroups.filter((group) => !group.agrees).sort((a, b) => b.handbookCount - a.handbookCount || a.id.localeCompare(b.id));
  const output = sanitize({
    generatedAt: new Date().toISOString(),
    sourceFindingsGeneratedAt: findingsSourceVersion(root),
    sourceNextCommit: process.env.CONSISTENCY_NEXT_COMMIT ?? execFileSync("git", ["rev-parse", "origin/next"], { encoding: "utf8" }).trim(),
    method: {
      grouping: "Exact normalized wording within each sentence family, grouped by state, rule, school grade band relative to the rule scope, and school year before/on-or-after the rule start date.",
      answer: "Published finding level (clear/possible); none when a saved reader recording exists for that member and rule but no active published finding exists.",
      disagreementSplitNote: "disagreementGroupsByAnswer and disagreementPairs overlap: one group can include multiple answer levels.",
    },
    totals: {
      ...consistencyTotals(allGroups),
      observationsWithSavedRead: observations.length,
      linkedSchoolRecordsExcludedForUnknownGrades: excludedUnknownGradeRecords,
      publishedFindingsWithoutUsableAnswerExcluded: unclassifiablePublishedFindings,
      disagreementGroupsPublished: Math.min(50, disagreements.length),
    },
    disagreements: disagreements.slice(0, 50),
  });
  writeFileSync(join(root, "public-data/live/consistency.json"), `${JSON.stringify(output)}\n`);
  console.log(JSON.stringify({ totals: (output as { totals: unknown }).totals, groupsWithNoAnswer: observations.filter((row) => row.answer === "none").length, disagreements: disagreements.length }, null, 2));
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
