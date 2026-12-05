import { createHash } from "node:crypto";

export type ConsistencyObservation = {
  familyId: string;
  wording: string;
  normalized: string;
  ruleId: string;
  state: string;
  gradeBand: string;
  yearBand: string;
  docId: string;
  title: string;
  page: number;
  school: { cds: string; name: string; grades: string } | null;
  schoolProfiles?: Array<{ cds: string; name: string; grades: string }>;
  sourceUrl: string | null;
  findingIds: string[];
  answer: "clear" | "possible" | "none";
  logicCheck?: { answer: string; decision: string | null; facts: string[] };
  savedFacts: string[];
  schoolYear: string | null;
};

export type SavedFindingAnswer = { level?: "clear" | "possible"; status?: string };

export function resolvePublishedAnswer(
  finding: SavedFindingAnswer | undefined,
  hasReaderRecording: boolean,
): ConsistencyObservation["answer"] | null {
  if (finding?.status === "hidden" || finding?.status === "fixed") return "none";
  if (finding?.level === "clear" || finding?.level === "possible") return finding.level;
  if (finding) return null;
  return hasReaderRecording ? "none" : null;
}

export type ConsistencyGroup = {
  id: string;
  familyId: string;
  wording: string;
  normalized: string;
  ruleId: string;
  state: string;
  gradeBand: string;
  yearBand: string;
  handbookCount: number;
  members: ConsistencyObservation[];
  answers: Array<"clear" | "possible" | "none">;
  agrees: boolean;
  disagreementKind: "clear" | "possible" | "none" | null;
  savedOutputDifference: { kind: "fact" | "grades" | "year" | "nothing visible"; details: string[] };
};

export function groupConsistencyObservations(rows: ConsistencyObservation[]): ConsistencyGroup[] {
  const grouped = new Map<string, ConsistencyObservation[]>();
  for (const row of rows) {
    const key = [row.familyId, row.ruleId, row.state, row.normalized, row.gradeBand, row.yearBand].join("\0");
    grouped.set(key, [...(grouped.get(key) ?? []), row]);
  }
  const groups: ConsistencyGroup[] = [];
  for (const rowsInGroup of grouped.values()) {
    // Keep one saved read per handbook page, while preserving every linked
    // school's grade profile within this grade-side group.
    const uniqueMembers = new Map<string, ConsistencyObservation>();
    for (const member of rowsInGroup) {
      const key = `${member.docId}\0${member.page}`;
      const prior = uniqueMembers.get(key);
      if (!prior) {
        uniqueMembers.set(key, { ...member, schoolProfiles: member.school ? [member.school] : [] });
      } else if (member.school && !prior.schoolProfiles?.some((school) => school.cds === member.school?.cds)) {
        prior.schoolProfiles?.push(member.school);
      }
    }
    const members = [...uniqueMembers.values()];
    if (members.length < 2) continue;
    const first = members[0]!;
    const answers = [...new Set(members.map((member) => member.answer))].sort() as ConsistencyGroup["answers"];
    const agrees = answers.length === 1;
    const disagreementKind = agrees ? null : answers.includes("clear") ? "clear" : answers.includes("possible") ? "possible" : "none";
    const factCounts = new Map<string, number>();
    for (const member of members) for (const fact of new Set(member.savedFacts)) factCounts.set(fact, (factCounts.get(fact) ?? 0) + 1);
    const facts = [...factCounts].filter(([, count]) => count > 0 && count < members.length).map(([fact]) => fact).sort();
    const gradeProfiles = [...new Set(members.flatMap((member) => member.schoolProfiles?.map((school) => school.grades) ?? [member.school?.grades ?? "unknown"]))];
    const years = [...new Set(members.map((member) => member.schoolYear ?? "unknown"))];
    const savedOutputDifference = facts.length
      ? { kind: "fact" as const, details: facts }
      : gradeProfiles.length > 1
        ? { kind: "grades" as const, details: gradeProfiles.sort() }
        : years.length > 1
          ? { kind: "year" as const, details: years.sort() }
          : { kind: "nothing visible" as const, details: [] };
    const id = `cg-${createHash("sha256").update([first.familyId, first.ruleId, first.state, first.normalized, first.gradeBand, first.yearBand].join("\n")).digest("hex").slice(0, 20)}`;
    groups.push({
      id, familyId: first.familyId, wording: first.wording, normalized: first.normalized, ruleId: first.ruleId,
      state: first.state, gradeBand: first.gradeBand, yearBand: first.yearBand,
      handbookCount: new Set(members.map((member) => member.docId)).size,
      members, answers, agrees, disagreementKind, savedOutputDifference,
    });
  }
  return groups;
}

export function consistencyTotals(groups: ConsistencyGroup[]) {
  const disagreements = groups.filter((group) => !group.agrees);
  return {
    familiesConsidered: new Set(groups.map((group) => group.familyId)).size,
    groupsChecked: groups.length,
    groupsAgree: groups.length - disagreements.length,
    groupsDisagree: disagreements.length,
    disagreementGroupsByAnswer: {
      clear: disagreements.filter((group) => group.answers.includes("clear")).length,
      possible: disagreements.filter((group) => group.answers.includes("possible")).length,
      none: disagreements.filter((group) => group.answers.includes("none")).length,
    },
    disagreementPairs: {
      clearPossible: disagreements.filter((group) => group.answers.includes("clear") && group.answers.includes("possible")).length,
      clearNone: disagreements.filter((group) => group.answers.includes("clear") && group.answers.includes("none")).length,
      possibleNone: disagreements.filter((group) => group.answers.includes("possible") && group.answers.includes("none")).length,
    },
  };
}
