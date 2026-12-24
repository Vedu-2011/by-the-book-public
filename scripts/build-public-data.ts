import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  CoverageSchema, DocSchema, FindingSchema, PassageSchema, PublicIndexSchema, SchoolResultSchema,
  type Doc, type Finding, type RuleCard, type School,
} from "@/lib/schema";
import { handbookFamilyKey, handbookYearRank, hasNewerUnreadHandbook, isLikelyHandbook } from "@/engine/handbook";
import { readCurrentDocLinks, readReplacements } from "@/engine/current-picks";
import { recheckFields } from "@/engine/recheck";
import { RecheckStateSchema } from "@/lib/schema";
import { dedupeFindings, findingId, legacyFindingId } from "@/engine/decide";
import { booksOfOtherSchools, districtFileOwnSchool, districtFileSchools, gradesFit, linkedSchools, sameWebsite, schoolsForSchoolDoc } from "@/engine/doc-schools";
import { RuleCardSchema } from "@/lib/schema";
import { onlyGradesNote } from "@/engine/validate";
import { readSchoolList, schoolJurisdiction } from "@/engine/schools";
import { applyCensus, hasCensusRow, readCensusVerdicts, type CensusVerdicts } from "@/engine/census-join";

const DEFAULT_DATA_DIR = "data";
const DEFAULT_OUTPUT_DIR = join(process.cwd(), "public-data/live");

async function readJsonl<T>(path: string): Promise<T[]> {
  let source: string;
  try { source = await readFile(path, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  return source.split(/\r?\n/).filter(Boolean).map((line, index) => {
    try { return JSON.parse(line) as T; }
    catch { throw new Error(`Invalid JSON on line ${index + 1} of ${path}`); }
  });
}

async function readJson<T>(path: string): Promise<T | null> {
  try { return JSON.parse(await readFile(path, "utf8")) as T; }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}

function hiddenOverrides(input: unknown): Set<string> {
  if (Array.isArray(input)) {
    return new Set(input.flatMap((row) => row && typeof row === "object" && (row as { status?: string }).status === "hidden" && typeof (row as { id?: unknown }).id === "string" ? [(row as { id: string }).id] : []));
  }
  if (input && typeof input === "object") {
    return new Set(Object.entries(input as Record<string, unknown>).flatMap(([id, value]) => value === "hidden" || (value && typeof value === "object" && ((value as { status?: string }).status === "hidden" || (value as { hidden?: boolean }).hidden === true)) ? [id] : []));
  }
  return new Set();
}

export type BuildPublicOptions = { dataDir?: string; outputDir?: string; now?: string; censusVerdicts?: CensusVerdicts | null };

export async function buildPublicData(options: BuildPublicOptions = {}) {
  const dataDir = options.dataDir ?? process.env.DATA_DIR ?? DEFAULT_DATA_DIR;
  const outputDir = options.outputDir ?? DEFAULT_OUTPUT_DIR;
  const now = options.now ?? new Date().toISOString();
  const [normalDocs, manualDocs, findingRaw, overridesRaw, ledger] = await Promise.all([
    readJsonl<unknown>(join(dataDir, "documents.jsonl")),
    readJsonl<unknown>(join(dataDir, "manual/documents.jsonl")),
    readJsonl<unknown>(join(dataDir, "findings.jsonl")),
    readJson<unknown>(join(dataDir, "overrides.json")),
    readJsonl<{ costUsd?: number }>(join(dataDir, "ai-ledger.jsonl")),
  ]);
  // The shared school list (engine/schools): a state folder's schools.jsonl first, never California's list for a state.
  const parsedSchools = await readSchoolList(dataDir);
  if (!parsedSchools) throw new Error("No schools found in DATA_DIR/schools.jsonl, DATA_DIR/schools.json or public-data/live/schools.json.");
  // Another state's folder (e.g. DATA_DIR/states/il): no California funding types, and its school list is published too.
  const otherState = parsedSchools.some((school) => schoolJurisdiction(school) !== "CA");
  const coverageRaw = await readJson<unknown>(join(process.cwd(), "public-data/live/coverage.json"));
  const coverage = coverageRaw === null ? null : CoverageSchema.parse(coverageRaw);
  const coveredCounties = new Set(coverage?.counties.filter((row) => row.tried > 0).map((row) => row.county) ?? []);
  // coverage.json lists California counties only; another state's same-named county ("Lake") must not match it.
  const matchingCounties = !otherState && parsedSchools.some((school) => coveredCounties.has(school.county));
  const schoolsToPublish = matchingCounties ? parsedSchools.filter((school) => coveredCounties.has(school.county)) : parsedSchools;
  const manualDocIds = new Set(manualDocs.map((raw) => DocSchema.parse(raw).id));
  const docs = [...new Map([...normalDocs, ...manualDocs].map((raw) => {
    const doc = DocSchema.parse(raw);
    return [doc.id, doc] as const;
  })).values()];
  const currentDocLinks = await readCurrentDocLinks(dataDir);
  const currentDocIds = currentDocLinks === null ? null : new Set(currentDocLinks.map((link) => link.docId));
  const fundingTypes = await readFundingTypes(dataDir);
  const linksByDocId = new Map<string, NonNullable<typeof currentDocLinks>>();
  for (const link of currentDocLinks ?? []) {
    linksByDocId.set(link.docId, [...(linksByDocId.get(link.docId) ?? []), link]);
  }
  const activeDocs = docs.filter((doc) => !currentDocIds || currentDocIds.has(doc.id) || manualDocIds.has(doc.id));
  const readableDocs = await Promise.all(activeDocs.filter((doc) => doc.textStatus === "ok").map(async (doc) => {
    const passages = await readDocumentPassages(dataDir, doc);
    return isLikelyHandbook(doc, passages) ? doc.id : null;
  }));
  const handbookIds = new Set(readableDocs.filter((id): id is string => id !== null));
  const publicDocs = activeDocs.filter((doc) => doc.textStatus !== "ok" || handbookIds.has(doc.id));
  const hidden = hiddenOverrides(overridesRaw);
  // A hide works by the finding's current id or any id it had before (ids changed on Nov 26).
  const isHidden = (finding: Finding) => finding.status === "hidden" || hidden.has(finding.id) || (finding.formerIds ?? []).some((id) => hidden.has(id));
  const docsById = new Map(docs.map((doc) => [doc.id, doc] as const));
  // Which handbook year a quote is from, and whether the same site has a newer handbook we could not read in full.
  const withYear = (finding: Finding): Finding => {
    const doc = docsById.get(finding.docId);
    return {
      ...finding,
      handbookYear: doc?.schoolYear ?? finding.schoolYear,
      newerVersionUnread: doc ? hasNewerUnreadHandbook(doc, docs, handbookIds) : false,
    };
  };
  // Re-check results (scripts/recheck.ts): lastChecked, sourceMissing, and "fixed" only where a re-read showed the text gone.
  const recheckRaw = await readJson<unknown>(join(dataDir, "recheck/state.json"));
  const recheck = recheckRaw === null ? { docs: {}, findings: {}, runs: [] } : RecheckStateSchema.parse(recheckRaw);
  const replacements = await readReplacements(dataDir);
  // A fixed finding's old file was replaced by the version without the text; it is shown wherever that version is.
  const attachedDocId = (finding: Finding) => finding.status === "fixed" ? replacements.get(finding.docId) ?? finding.docId : finding.docId;
  const engineFindings = dedupeFindings(findingRaw.map((raw) => FindingSchema.parse(raw))
    .map((finding) => ({ ...finding, ...recheckFields(finding, recheck.docs, recheck.findings) }))
    .filter((finding) => !isHidden(finding) && handbookIds.has(attachedDocId(finding)))).map(withYear);
  // The census step (engine/census-join, decided Nov 29): clear stays clear only where both blind readers said conflict.
  const verdicts = options.censusVerdicts === undefined ? readCensusVerdicts(dataDir) : options.censusVerdicts;
  const censusStep = verdicts ? applyCensus(engineFindings, verdicts) : null;
  const findings = censusStep?.findings ?? engineFindings;
  const publishedNoRow = new Set<string>(); // published clear findings on a page no census row covers (read later)
  const idMap: Record<string, string> = {};
  const docsBySchool = new Map<string, Doc[]>();
  const schoolsByCds = new Map(parsedSchools.map((school) => [school.cds, school] as const));
  const cardScopes = await readCardScopes();
  // Which schools each school-level file really belongs to (see engine/doc-schools).
  const ownersByDocId = new Map<string, Set<string>>();
  const schoolsByDistrict = new Map<string, School[]>();
  for (const school of parsedSchools) schoolsByDistrict.set(school.districtCds, [...(schoolsByDistrict.get(school.districtCds) ?? []), school]);
  const otherSchoolsBooks = booksOfOtherSchools(publicDocs, [...linksByDocId.values()].flat(), schoolsByCds);
  for (const doc of publicDocs) {
    const linked = linkedSchools(linksByDocId.get(doc.id) ?? [], schoolsByCds);
    if (linked.length === 0) continue;
    if (otherSchoolsBooks.has(doc.id)) { ownersByDocId.set(doc.id, new Set()); continue; }
    const district = [...new Set(linked.map((own) => own.districtCds))].flatMap((code) => schoolsByDistrict.get(code) ?? []);
    ownersByDocId.set(doc.id, new Set(schoolsForSchoolDoc(doc, linked, sameWebsite(linked, parsedSchools), district).map((owner) => owner.cds)));
  }
  // Which district schools each district-level file belongs to, from its title (see engine/doc-schools districtFileSchools).
  const districtOwners = new Map<string, Set<string>>();
  const districtOwnersOf = (doc: Doc, districtCds: string) => {
    const key = `${doc.id}:${districtCds}`;
    if (!districtOwners.has(key)) districtOwners.set(key, new Set(districtFileSchools(doc, schoolsByDistrict.get(districtCds) ?? []).map((owner) => owner.cds)));
    return districtOwners.get(key)!;
  };
  const schoolsPerDistrict = new Map<string, number>();
  for (const school of schoolsToPublish) schoolsPerDistrict.set(school.districtCds, (schoolsPerDistrict.get(school.districtCds) ?? 0) + 1);
  for (const school of schoolsToPublish) {
    const inCalifornia = schoolJurisdiction(school) === "CA";
    // Outside California there is no CDE FundingType: a charter inherits its district's handbook only when it IS the
    // district (the only school in it, e.g. Illinois' Prairie Crossing Charter School), so the "district" file is its own.
    const ownDistrictCharter = !inCalifornia && school.charter && schoolsPerDistrict.get(school.districtCds) === 1;
    const canInheritDistrict = !school.charter || ownDistrictCharter || (inCalifornia && fundingTypes.get(school.cds)?.toLowerCase() === "locally funded");
    const applicable = publicDocs.flatMap((doc) => {
      const links = linksByDocId.get(doc.id) ?? [];
      const districtLink = links.find((link) => link.scope === "district" && link.districtCds === school.districtCds);
      if (districtLink) {
        if (districtLink.cds.length > 0 && !districtLink.cds.includes(school.cds)) return [];
        if (!inCalifornia && school.charter && !ownDistrictCharter) return [];
        if (inCalifornia && school.charter && !["locally funded", "directly funded"].includes(fundingTypes.get(school.cds)?.toLowerCase() ?? "")) {
          throw new Error(`Missing or unknown FundingType for charter ${school.cds}; cannot safely publish district handbook ${doc.id}.`);
        }
        if (!canInheritDistrict || !gradeOverlapsTk6(school)) return [];
        if (!districtOwnersOf(doc, school.districtCds).has(school.cds)) return [];
        // A charter run from its own website (another operator's network) keeps its own handbooks, not the district's.
        if (school.charter && !ownDistrictCharter && otherSite(school.website, districtLink.site)) return [];
        return [{ ...doc, cds: null, districtCds: school.districtCds, scope: "district" as const }];
      }
      const owners = ownersByDocId.get(doc.id);
      if (owners) {
        if (!owners.has(school.cds)) return [];
        return [{ ...doc, cds: school.cds, districtCds: school.districtCds, scope: "school" as const }];
      }
      if (links.length > 0) return [];
      const legacyMatch = doc.scope === "school"
        ? doc.cds === school.cds
        : canInheritDistrict && doc.districtCds === school.districtCds && gradeOverlapsTk6(school);
      return legacyMatch ? [doc] : [];
    });
    docsBySchool.set(school.cds, applicable);
    const districtDocIds = new Set(applicable.filter((doc) => doc.scope === "district").map((doc) => doc.id));
    // A school's findings come only from files attached to it, and only for rules whose grades it serves.
    const applicableIds = new Set(applicable.map((doc) => doc.id));
    const schoolFindings = dedupeFindings(findings.flatMap((finding) => {
      if (!applicableIds.has(attachedDocId(finding))) return [];
      const card = cardScopes.get(finding.ruleId);
      if (!card || card.status !== "on") return []; // draft cards are tested, never published
      if (!gradesFit(school, card.scope)) return [];
      if (finding.cds === school.cds) return [finding];
      if (!canInheritDistrict || !districtDocIds.has(attachedDocId(finding))) return [];
      // A district file's finding shown at another school of that district: before Nov 26 its id was the district
      // finding's id + ":school:<cds>".
      const formerIds = (finding.formerIds?.length ? finding.formerIds : [legacyFindingId(finding.docId, finding.ruleId, finding.page, finding.quote)])
        .map((id) => `${id}:school:${school.cds}`);
      return [{ ...finding, id: findingId(school.cds, finding.docId, finding.ruleId, finding.page), cds: school.cds, formerIds, copied: true }];
    }).filter((finding, _, all) => {
      // A school's own finding (decided with its own grades) beats copies of the same file page decided for other
      // schools of the district: a middle school's grade-6-only "possible" must not turn an elementary school's "clear"
      // into "possible" (Education Code 49056(c)(2), law fix Nov 29).
      if (!("copied" in finding)) return true;
      const samePage = (other: Finding) => other !== finding && other.docId === finding.docId && other.ruleId === finding.ruleId && other.page === finding.page;
      if (all.some((other) => samePage(other) && !("copied" in other))) return false;
      // A note about the deciding school's own grades (grade 6 only) does not carry to another school: a copy decided
      // for a school whose grades did not matter wins over it.
      const gradeNote = cardScopes.get(finding.ruleId)?.gradeNote;
      return !(gradeNote && finding.note === gradeNote && all.some((other) => samePage(other) && other.note !== gradeNote));
    }).map((finding) => {
      if (!("copied" in finding)) return finding;
      const { copied: _copied, ...rest } = finding;
      void _copied;
      return copyForSchoolGrades(rest, school, cardScopes.get(rest.ruleId));
    })).filter((finding) => !isHidden(finding));
    for (const finding of schoolFindings) for (const id of finding.formerIds ?? []) idMap[id] = finding.id;
    if (verdicts) for (const finding of schoolFindings) if (finding.level === "clear" && finding.status !== "fixed" && !hasCensusRow(verdicts, finding)) publishedNoRow.add(finding.id);
    const readable = applicable.some((doc) => doc.textStatus === "ok");
    const result = SchoolResultSchema.parse({
      cds: school.cds,
      state: schoolFindings.length ? "findings" : readable ? "none_found" : applicable.length ? "unreadable" : "no_handbook",
      findings: schoolFindings,
      // Label only: a district-site file whose title or file name names exactly this school is shown as the school's
      // own handbook. Which findings and editions count was decided above with the crawler's district label.
      // Only when the file is attached to this one school alone (a crawled district link narrowed to it), so the same
      // file never shows "school" here and "district" at another school.
      docs: applicable.map((doc) => doc.scope === "district"
        && (linksByDocId.get(doc.id) ?? []).some((link) => link.scope === "district" && link.districtCds === school.districtCds)
        && [...districtOwnersOf(doc, school.districtCds)].join() === school.cds
        && districtFileOwnSchool(doc, schoolsByDistrict.get(school.districtCds) ?? [])?.cds === school.cds
        ? { ...doc, cds: school.cds, scope: "school" as const }
        : doc),
      checkedAt: now,
    });
    await mkdir(join(outputDir, "results"), { recursive: true });
    await writeFile(join(outputDir, "results", `${school.cds}.json`), `${JSON.stringify(result, null, 2)}\n`, "utf8");
  }
  const latestDocDate = activeDocs.map((doc) => doc.fetchedAt.slice(0, 10)).sort().at(-1) ?? now.slice(0, 10);
  const familyKeyFor = (docId: string) => {
    const doc = docsById.get(docId);
    if (!doc) return docId;
    const owners = linksByDocId.get(docId) ?? [];
    const owner = owners.length
      ? owners.map((link) => {
        const covered = link.scope === "district"
          ? districtOwnersOf(doc, link.districtCds)
          : ownersByDocId.get(docId) ?? new Set(link.cds);
        return `${link.scope}:${link.districtCds}:${[...covered].sort().join(",")}`;
      }).sort().join("+")
      : `${doc.scope}:${doc.districtCds}:${doc.cds ?? ""}`;
    return handbookFamilyKey(doc.title, doc.url, owner);
  };
  const editions = new Map<string, { rank: number; ids: Set<string> }>();
  for (const id of handbookIds) {
    const doc = docsById.get(id);
    if (!doc) continue;
    const key = familyKeyFor(id);
    const rank = handbookYearRank(doc.schoolYear, doc.title, doc.url);
    const previous = editions.get(key);
    if (!previous || rank > previous.rank) editions.set(key, { rank, ids: new Set([id]) });
    else if (rank === previous.rank) previous.ids.add(id); // same-year language copies share one count
  }
  const currentEditionIds = new Set([...editions.values()].flatMap((edition) => [...edition.ids]));
  const distinctRead = new Set(editions.keys());
  // A handbook counts as fixed only from a real "fixed" finding, and then no longer as a conflict for that finding.
  // Counts use published cards only: a draft card's findings are tested, never shown or counted.
  const published = findings.filter((finding) => cardScopes.get(finding.ruleId)?.status === "on");
  const distinctConflict = new Set(published.filter((finding) => currentEditionIds.has(attachedDocId(finding)) && finding.level === "clear" && finding.status !== "fixed").map((finding) => familyKeyFor(attachedDocId(finding))));
  const distinctFixed = new Set(published.filter((finding) => currentEditionIds.has(attachedDocId(finding)) && finding.status === "fixed").map((finding) => familyKeyFor(attachedDocId(finding))));
  const index = PublicIndexSchema.parse({
    dataDate: latestDocDate,
    generatedAt: now,
    benchmarked: await readBenchmarked(outputDir),
    aiSpendUsd: ledger.reduce((sum, row) => sum + (typeof row.costUsd === "number" && Number.isFinite(row.costUsd) ? row.costUsd : 0), 0),
    counts: {
      schools: schoolsToPublish.length,
      handbooksRead: distinctRead.size,
      handbooksWithConflict: distinctConflict.size,
      handbooksFixed: distinctFixed.size,
    },
  });
  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, "index.json"), `${JSON.stringify(index, null, 2)}\n`, "utf8");
  // A state's pages read their school list from its own folder (lib/ui/state-data.ts); California's is committed separately.
  if (otherState) await writeFile(join(outputDir, "schools.json"), `${JSON.stringify(schoolsToPublish, null, 2)}\n`, "utf8");
  // Old finding id → new finding id, so a link or report that used an old id still finds its finding.
  const sortedIdMap = Object.fromEntries(Object.entries(idMap).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(join(outputDir, "finding-ids.json"), `${JSON.stringify(sortedIdMap, null, 2)}\n`, "utf8");
  // Counts of engine findings before they are copied to schools; publishedNoRow counts the school copies on the site.
  const census = censusStep && { demoted: censusStep.demoted, confirmed: censusStep.confirmed, noRow: censusStep.noRow, publishedNoRow: publishedNoRow.size };
  return { index, resultsWritten: schoolsToPublish.length, census };
}

/** The badge stays on only while the last bench run passed its gate (bench.ts writes bench.json). */
async function readBenchmarked(outputDir: string): Promise<boolean> {
  const bench = await readJson<{ gate?: { passed?: unknown } }>(join(outputDir, "bench.json"));
  return bench?.gate?.passed === true;
}

async function readFundingTypes(dataDir: string): Promise<Map<string, string>> {
  const directory = join(dataDir, "raw/directory");
  let files: string[];
  try { files = await readdir(directory); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Map(); throw error; }
  const sourceFile = files.filter((name) => /^pubschls-\d{4}-\d{2}-\d{2}\.txt$/.test(name)).sort().at(-1);
  if (!sourceFile) return new Map();
  const rows = (await readFile(join(directory, sourceFile), "utf8")).split(/\r?\n/);
  const headers = rows[0]?.split("\t") ?? [];
  const cdsIndex = headers.indexOf("CDSCode");
  const fundingIndex = headers.indexOf("FundingType");
  if (cdsIndex < 0 || fundingIndex < 0) throw new Error(`Missing CDSCode or FundingType in ${sourceFile}.`);
  const fundingTypes = new Map<string, string>();
  for (const row of rows.slice(1)) {
    if (!row) continue;
    const fields = row.split("\t");
    if (fields[cdsIndex] && fields[fundingIndex]) fundingTypes.set(fields[cdsIndex].trim(), fields[fundingIndex].trim());
  }
  return fundingTypes;
}

async function readDocumentPassages(dataDir: string, doc: Doc) {
  for (const path of [join(dataDir, "text", `${doc.id}.jsonl`), join(dataDir, "text", `${doc.id}.json`), join(dataDir, "manual/text", `${doc.id}.jsonl`), join(dataDir, "manual/text", `${doc.id}.json`)]) {
    try {
      const source = await readFile(path, "utf8");
      const rows: unknown[] = path.endsWith(".jsonl") ? source.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line)) : (() => {
        const raw: unknown = JSON.parse(source);
        return Array.isArray(raw) ? raw : raw && typeof raw === "object" && "pages" in raw && Array.isArray(raw.pages) ? raw.pages : [];
      })();
      return rows.map((item, index) => PassageSchema.parse(typeof item === "string" ? { docId: doc.id, page: index + 1, text: item } : item && typeof item === "object" ? { docId: doc.id, ...item } : item));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw new Error(`Could not parse page text for document ${doc.id}: ${(error as Error).message}`);
    }
  }
  return [];
}

/**
 * Two websites of different owners: their site names differ, the label before ".org"/".net"/".k12.ca.us"
 * (csi.campbellusd.org, campbellusd.k12.ca.us and www.campbellusd.org are all "campbellusd"; pacificcharters.org is not
 * nuestroschool.org). Unknown sites never count as different.
 */
export function otherSite(a: string | null | undefined, b: string | null | undefined): boolean {
  const siteName = (url: string) => {
    try {
      const labels = new URL(url).hostname.toLowerCase().split(".");
      const suffix = /\.k12\.[a-z]{2}\.us$/.test(new URL(url).hostname) ? 3 : /\.[a-z]{2}\.us$/.test(new URL(url).hostname) ? 2 : 1;
      return labels.length > suffix ? labels[labels.length - suffix - 1] : null;
    } catch { return null; }
  };
  const [x, y] = [a ? siteName(a) : null, b ? siteName(b) : null];
  return x !== null && y !== null && x !== y;
}

function gradeValue(value: string) {
  const grade = value.trim().toUpperCase();
  if (grade === "PK" || grade === "EC") return -1; // pre-K (Illinois PK, Minnesota EC)
  if (grade === "TK" || grade === "K" || grade === "P") return 0;
  const number = Number(grade);
  return Number.isFinite(number) ? number : null;
}

type CardScope = { status: "on" | "draft"; scope: { gradeLow: string; gradeHigh: string }; gradeNote?: string; maybeWhenOnlyGrades?: RuleCard["maybeWhenOnlyGrades"] };

async function readCardScopes(): Promise<Map<string, CardScope>> {
  const dir = join(process.cwd(), "engine/cards");
  const files = (await readdir(dir)).filter((name) => name.endsWith(".json"));
  const cards = await Promise.all(files.map(async (name) => RuleCardSchema.parse(JSON.parse(await readFile(join(dir, name), "utf8")))));
  return new Map(cards.map((card) => [card.id, { status: card.status, scope: card.scope, gradeNote: card.maybeWhenOnlyGrades?.note, maybeWhenOnlyGrades: card.maybeWhenOnlyGrades }] as const));
}

/**
 * A district file's clear finding copied to another school of the district was decided with the deciding school's
 * grades. Where the law covers only the card's "maybe" grades at THIS school (grade 6 alone at a grades 6-8 middle
 * school, Education Code 49056(c)(2)(C)), the copy gets the same downgrade the engine gives a school's own finding
 * (engine/decide: onlyGradesNote): "possible", with the card's note. Review ws5 170 B1 (Pioneer Middle, Dec 23).
 */
export function copyForSchoolGrades(finding: Finding, school: Pick<School, "gradeLow" | "gradeHigh">, card: Pick<CardScope, "scope" | "maybeWhenOnlyGrades"> | undefined): Finding {
  if (finding.level !== "clear" || !card?.maybeWhenOnlyGrades) return finding;
  const [schoolLow, schoolHigh, cardLow, cardHigh] = [school.gradeLow, school.gradeHigh, card.scope.gradeLow, card.scope.gradeHigh].map(gradeValue);
  if (schoolLow === null || schoolHigh === null || cardLow === null || cardHigh === null) return finding;
  const covered: [number, number] = [Math.max(schoolLow, cardLow), Math.min(schoolHigh, cardHigh)];
  if (covered[0] > covered[1]) return finding;
  const note = onlyGradesNote(covered, card);
  return note ? { ...finding, level: "possible", note: finding.note ?? note } : finding;
}

function gradeOverlapsTk6(school: School) {
  const low = gradeValue(school.gradeLow);
  const high = gradeValue(school.gradeHigh);
  return low !== null && high !== null && low <= 6 && high >= 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const readArg = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : undefined; };
  buildPublicData({ dataDir: readArg("--data-dir"), outputDir: readArg("--output-dir") })
    .then(({ index, resultsWritten, census }) => {
      console.log(`Wrote ${resultsWritten} school results; ${index.counts.handbooksRead} handbooks read; ${index.counts.handbooksWithConflict} with a clear finding.`);
      console.log(census
        ? `Census: of the engine's clear findings, ${census.confirmed} confirmed by both readers, ${census.demoted} made possible, ${census.noRow} on no census row (most are never published: draft rules, older editions). Published clear findings with no census row (kept as the engine decided): ${census.publishedNoRow}.`
        : "Census: no key in DATA_DIR/census, so no census step (clear stays as the engine decided).");
    })
    .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
