import "server-only";
import type { Finding, RuleCard, School, SchoolResult } from "@/lib/schema";
import {
  dataSource,
  engineRoot,
  loadAllResults,
  loadIndex,
  loadLawText,
  loadRules,
  loadSchools,
  publicRoot,
} from "@/lib/ui/data";
import { isStateLive, loadStateIndex, loadStateLawText, loadStateResults, loadStateSchools } from "@/lib/ui/state-data";
import { schoolClaim } from "@/lib/ui/document-kind";
import { firstSentence, onLaws } from "@/lib/ui/laws";
import { OTHER_STATES, SCHOOL_ID, type OtherState } from "@/lib/ui/states";
import {
  ApiStateSchema,
  FindingProofSchema,
  type ApiLaw,
  type ApiState,
  type FindingProof,
  type SchoolDetail,
  type SchoolSummary,
  type StateStats,
  SchoolDetailSchema,
  SchoolSummarySchema,
  StateStatsSchema,
} from "./contracts";

const FIXED_LINE = "Appears to conflict with the law quoted. Not legal advice." as const;
const STATE_NAMES: Record<ApiState, string> = { CA: "California", IL: "Illinois", MN: "Minnesota", OK: "Oklahoma" };

export class ApiDataError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
    this.name = "ApiDataError";
  }
}

type AnySchool = School & { state?: OtherState; ncesId?: string | null };
type Snapshot = {
  state: ApiState;
  schools: AnySchool[];
  results: SchoolResult[];
  rules: RuleCard[];
  stats: StateStats;
};

function requireLiveData(): void {
  if (dataSource() !== "live") {
    throw new ApiDataError(503, "live_data_unavailable", "Published data is not available right now.");
  }
}

function schoolState(school: AnySchool, fallback: ApiState): ApiState {
  const candidate = school.state ?? fallback;
  return ApiStateSchema.parse(candidate);
}

function toProof(finding: Finding, result: SchoolResult, rules: Map<string, RuleCard>): FindingProof | null {
  if (finding.status === "hidden") return null;
  const document = result.docs.find((doc) => doc.id === finding.docId);
  const rule = rules.get(finding.ruleId);
  if (!document || !rule) return null;
  return FindingProofSchema.parse({
    quote: finding.quote,
    page: finding.page,
    handbookLink: finding.sourceUrl || document.url,
    dateRead: (finding.lastChecked ?? document.fetchedAt).slice(0, 10),
    lawCitation: rule.law.cite,
    lawLink: rule.law.url,
    level: finding.level,
    status: finding.status,
    line: FIXED_LINE,
  });
}

function proofsFor(result: SchoolResult | undefined, rules: Map<string, RuleCard>): FindingProof[] {
  if (!result) return [];
  return result.findings
    .map((finding) => toProof(finding, result, rules))
    .filter((finding): finding is FindingProof => finding !== null);
}

function summaryFor(school: AnySchool, state: ApiState, result: SchoolResult | undefined, rules: Map<string, RuleCard>): SchoolSummary {
  const proofs = proofsFor(result, rules);
  return SchoolSummarySchema.parse({
    cds: school.cds,
    state: schoolState(school, state),
    name: school.name,
    district: school.district,
    county: school.county,
    city: school.city,
    gradeLow: school.gradeLow,
    gradeHigh: school.gradeHigh,
    charter: school.charter,
    website: school.website,
    clearFindings: proofs.filter((finding) => finding.level === "clear").length,
    possibleFindings: proofs.filter((finding) => finding.level === "possible").length,
  });
}

/**
 * A state's snapshot reads every results file, so one is kept for a short time: without this, a handful of searches
 * at once kept the server busy for seconds. New data (another folder or index date) is read at once.
 */
const SNAPSHOT_MS = 60_000;
const snapshots = new Map<ApiState, { version: string; until: number; value: Snapshot }>();

function snapshotVersion(state: ApiState): string {
  const index = state === "CA" ? loadIndex() : loadStateIndex(state);
  return [publicRoot(), engineRoot(), dataSource(), index?.generatedAt ?? "none"].join("|");
}

function makeSnapshot(state: ApiState): Snapshot {
  const version = snapshotVersion(state);
  const kept = snapshots.get(state);
  if (kept && kept.version === version && kept.until > Date.now()) return kept.value;
  const value = readSnapshot(state);
  snapshots.set(state, { version, until: Date.now() + SNAPSHOT_MS, value });
  return value;
}

function readSnapshot(state: ApiState): Snapshot {
  requireLiveData();
  if (state === "CA") {
    const index = loadIndex();
    const schools = loadSchools();
    if (!index || schools.length === 0) throw new ApiDataError(503, "live_data_unavailable", "California data is not available right now.");
    const results = loadAllResults();
    const rules = onLaws(loadRules(), "CA");
    const rulesById = new Map(rules.map((rule) => [rule.id, rule]));
    const allProofs = results.flatMap((result) => proofsFor(result, rulesById));
    return {
      state,
      schools,
      results,
      rules,
      stats: StateStatsSchema.parse({
        code: state,
        name: STATE_NAMES[state],
        dataDate: index.dataDate,
        schools: index.counts.schools,
        handbooksRead: index.counts.handbooksRead,
        handbooksWithFindings: index.counts.handbooksWithConflict,
        handbooksFixed: index.counts.handbooksFixed,
        activeLaws: rules.length,
        clearFindings: allProofs.filter((proof) => proof.level === "clear").length,
        possibleFindings: allProofs.filter((proof) => proof.level === "possible").length,
      }),
    };
  }

  // Illinois, Minnesota, Oklahoma: each from its own public-data/live/states/<x>/ files.
  const index = loadStateIndex(state);
  const schools = loadStateSchools(state);
  if (!index || schools.length === 0 || !isStateLive(state)) throw new ApiDataError(404, "state_not_available", `${STATE_NAMES[state]} data is not available right now.`);
  const results = loadStateResults(state);
  const rules = onLaws(loadRules(), state);
  const rulesById = new Map(rules.map((rule) => [rule.id, rule]));
  const allProofs = results.flatMap((result) => proofsFor(result, rulesById));
  return {
    state,
    schools,
    results,
    rules,
    stats: StateStatsSchema.parse({
      code: state,
      name: STATE_NAMES[state],
      dataDate: index.dataDate,
      schools: index.counts.schools,
      handbooksRead: index.counts.handbooksRead,
      handbooksWithFindings: index.counts.handbooksWithConflict,
      handbooksFixed: index.counts.handbooksFixed,
      activeLaws: rules.length,
      clearFindings: allProofs.filter((proof) => proof.level === "clear").length,
      possibleFindings: allProofs.filter((proof) => proof.level === "possible").length,
    }),
  };
}

export function availableStates(): ApiState[] {
  requireLiveData();
  const states: ApiState[] = [];
  if (loadIndex() && loadSchools().length > 0) states.push("CA");
  for (const code of OTHER_STATES) if (isStateLive(code) && loadStateSchools(code).length > 0) states.push(code);
  return states;
}

export function getStateStats(state?: ApiState): StateStats[] {
  const states = state ? [state] : availableStates();
  return states.map((code) => makeSnapshot(code).stats);
}

export function getStates(): StateStats[] {
  return getStateStats();
}

export function getLaws(state?: ApiState): ApiLaw[] {
  const available = availableStates();
  // A named state that is not published gets the same error as every other route (makeSnapshot throws it).
  if (state && !available.includes(state)) makeSnapshot(state);
  const states = state ? [state] : available;
  // Only the rule cards are needed here, not every school's results.
  return states.flatMap((code) => onLaws(loadRules(), code).map((rule) => ({
    id: rule.id,
    state: code,
    title: rule.title,
    citation: rule.law.cite,
    url: rule.law.url,
    summary: firstSentence(rule.plain.en),
    text: code === "CA" ? loadLawText(rule) : loadStateLawText(rule),
  })));
}

export function searchSchools(args: { state: ApiState; q: string; page: number; pageSize: number }): { items: SchoolSummary[]; total: number; page: number; pageSize: number; pages: number } {
  const snapshot = makeSnapshot(args.state);
  const resultsByCds = new Map(snapshot.results.map((result) => [result.cds, result]));
  const rules = new Map(snapshot.rules.map((rule) => [rule.id, rule]));
  const query = args.q.trim().toLocaleLowerCase();
  const matches = snapshot.schools.filter((school) => !query || [school.name, school.district, school.county, school.city].some((value) => value.toLocaleLowerCase().includes(query)));
  const start = (args.page - 1) * args.pageSize;
  const items = matches.slice(start, start + args.pageSize).map((school) => summaryFor(school, args.state, resultsByCds.get(school.cds), rules));
  return { items, total: matches.length, page: args.page, pageSize: args.pageSize, pages: Math.ceil(matches.length / args.pageSize) };
}

/** California school ids are 14-digit CDS codes; Minnesota ids have the same shape. */
const CA_SCHOOL_ID = /^\d{14}$/;
const ID_SHAPE: Record<ApiState, RegExp> = { CA: CA_SCHOOL_ID, ...SCHOOL_ID };
const BAD_ID = "Use a published school ID from California, Illinois, Minnesota or Oklahoma.";

function hasSchool(state: ApiState, id: string): boolean {
  if (state === "CA") return loadSchools().some((school) => school.cds === id);
  return loadStateSchools(state).some((school) => school.cds === id);
}

/**
 * The state a school id belongs to. Ids are looked up, never guessed from their shape alone: Minnesota ids are 14 digits
 * like California's. With a state named, the id must have that state's shape. Without one, every published state whose
 * id shape fits is searched; an id found in two states needs ?state=.
 */
export function resolveSchoolState(id: string, requested?: ApiState): ApiState {
  if (requested) {
    if (!ID_SHAPE[requested].test(id)) throw new ApiDataError(400, "invalid_school_id", "The school ID does not match the requested state.");
    return requested;
  }
  // The shape check comes first, over every state the API knows, so a well-formed id of a state that is not published
  // right now still gets that state's own "not available" answer (as before MN and OK were added).
  const shaped = ApiStateSchema.options.filter((state) => ID_SHAPE[state].test(id));
  if (shaped.length === 0) throw new ApiDataError(400, "invalid_school_id", BAD_ID);
  if (shaped.length === 1) return shaped[0];
  const available = availableStates();
  const found = shaped.filter((state) => available.includes(state) && hasSchool(state, id));
  if (found.length === 1) return found[0];
  if (found.length > 1) throw new ApiDataError(400, "ambiguous_school_id", `This school ID is used in more than one state (${found.join(", ")}). Add ?state= to choose one.`);
  return shaped[0]; // found nowhere: the lookup below answers 404 school_not_found
}

/** The saved state, except that "none_found" is only said when a handbook was read. */
function handbookStatus(result: SchoolResult | undefined): SchoolDetail["handbookStatus"] {
  if (!result) return "not_checked";
  const claim = schoolClaim(result);
  return result.state === "none_found" && claim !== "handbook" ? claim : result.state;
}

export function getSchoolDetail(id: string, requestedState?: ApiState): SchoolDetail {
  const snapshot = makeSnapshot(resolveSchoolState(id, requestedState));
  const school = snapshot.schools.find((candidate) => candidate.cds === id);
  if (!school) throw new ApiDataError(404, "school_not_found", "That school was not found in the published data.");
  const result = snapshot.results.find((candidate) => candidate.cds === id);
  const rules = new Map(snapshot.rules.map((rule) => [rule.id, rule]));
  return SchoolDetailSchema.parse({
    school: summaryFor(school, snapshot.state, result, rules),
    handbookStatus: handbookStatus(result),
    checkedAt: result?.checkedAt ?? null,
    findings: proofsFor(result, rules),
  });
}

export function statsForTool(state?: string): StateStats[] {
  const parsed = state === undefined ? undefined : ApiStateSchema.parse(state);
  return getStateStats(parsed);
}

export function schoolStateForId(id: string, state?: string): ApiState {
  return resolveSchoolState(id, state === undefined ? undefined : ApiStateSchema.parse(state));
}
