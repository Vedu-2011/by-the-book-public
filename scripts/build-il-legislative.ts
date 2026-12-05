import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dataDir } from "@/pipeline/lib/paths";
import { handbookFamilyKey, handbookYearRank } from "@/engine/handbook";
import { readCurrentDocLinks } from "@/engine/current-picks";
import { booksOfOtherSchools, districtFileSchools, linkedSchools, sameWebsite, schoolsForSchoolDoc } from "@/engine/doc-schools";
import { isLikelyHandbook } from "@/engine/handbook";
import { readSchoolList } from "@/engine/schools";
import { PoliteClient } from "@/pipeline/lib/http";
import { PassageSchema, type Doc, type Passage, type School as ProjectSchool } from "@/lib/schema";
import { assertResultSnapshotMatchesIndex, locateDistrict, readDistricts, type PolygonDistrict } from "@/pipeline/states/il/legislative";

type School = { cds: string; name: string; city: string; ncesId: string | null };
type PointRow = { ncesId: string; state: string; stfip: string; lat: number; lng: number };
type Finding = { docId: string; level: string; ruleId: string; status?: string };
type Result = { cds: string; checkedAt: string; docs: Doc[]; findings: Finding[] };
const root = process.cwd(), privateData = join(dataDir(), "states/il"), privateRoot = join(privateData, "legislative/source");
const schools = JSON.parse(readFileSync(join(root, "public-data/live/states/il/schools.json"), "utf8")) as School[];
const ilIndex = JSON.parse(readFileSync(join(root, "public-data/live/states/il/index.json"), "utf8")) as { generatedAt: string; counts: { handbooksRead: number; handbooksWithConflict: number } };
const points = new Map(readFileSync(join(privateRoot, "nces-points-2024-25.jsonl"), "utf8").trim().split(/\r?\n/).map((line) => { const p = JSON.parse(line) as PointRow; return [p.ncesId, p]; }));
const lower = readDistricts(join(privateRoot, "2026-sldl/tl_2026_17_sldl.shp"), join(privateRoot, "2026-sldl/tl_2026_17_sldl.dbf"), "SLDLST").filter((district) => district.code !== "ZZZ");
const upper = readDistricts(join(privateRoot, "2026-sldu/tl_2026_17_sldu.shp"), join(privateRoot, "2026-sldu/tl_2026_17_sldu.dbf"), "SLDUST").filter((district) => district.code !== "ZZZ");
const resultDir = join(root, "public-data/live/states/il/results");
const results = new Map(schools.map((school) => [school.cds, JSON.parse(readFileSync(join(resultDir, `${school.cds}.json`), "utf8")) as Result]));
assertResultSnapshotMatchesIndex(results.values(), ilIndex.generatedAt);
type Placed = { school: School; point: PointRow; house: PolygonDistrict; senate: PolygonDistrict };
const placed: Placed[] = [], notPlaced: Array<{ cds: string; name: string; reason: string }> = [];
for (const school of schools) {
  const point = school.ncesId ? points.get(school.ncesId) : undefined;
  if (!point) { notPlaced.push({ cds: school.cds, name: school.name, reason: school.ncesId ? "NCES ID not present in official 2024–25 Illinois point layer" : "school record has no NCES ID" }); continue; }
  if (point.state !== "IL" || point.stfip !== "17" || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) { notPlaced.push({ cds: school.cds, name: school.name, reason: "NCES point has inconsistent state/FIPS or invalid coordinates" }); continue; }
  const h = locateDistrict(point, lower), s = locateDistrict(point, upper);
  if (!h.district || !s.district) { notPlaced.push({ cds: school.cds, name: school.name, reason: [h.reason && `House: ${h.reason}`, s.reason && `Senate: ${s.reason}`].filter(Boolean).join("; ") }); continue; }
  placed.push({ school, point, house: h.district, senate: s.district });
}
function chamberRows(chamber: "house" | "senate", familyById: Map<string, string>) {
  const source = chamber === "house" ? lower : upper;
  return source.map((district) => {
    const assigned = placed.filter((p) => p[chamber].geoid === district.geoid), books = new Set<string>(), conflicts = new Set<string>(), schoolIds: string[] = [];
    for (const item of assigned) {
      schoolIds.push(item.school.cds);
      const result = results.get(item.school.cds)!;
      for (const doc of result.docs) if (familyById.has(doc.id)) books.add(familyById.get(doc.id)!);
      for (const finding of result.findings) if (finding.ruleId === "il-recess" && finding.level === "clear" && finding.status !== "fixed") {
        const doc = result.docs.find((d) => d.id === finding.docId);
        if (doc && familyById.has(doc.id)) conflicts.add(familyById.get(doc.id)!);
      }
    }
    return { district: district.code, geoid: district.geoid, name: district.name, schools: schoolIds.length, handbooksRead: books.size, handbooksThatAppearToConflict: conflicts.size, schoolIds: schoolIds.sort() };
  });
}
function mulberry32(seed: number) { return () => { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const seed = 190731, random = mulberry32(seed), shuffledPlaced = [...placed].sort((a, b) => a.school.cds.localeCompare(b.school.cds));
for (let i = shuffledPlaced.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [shuffledPlaced[i], shuffledPlaced[j]] = [shuffledPlaced[j], shuffledPlaced[i]]; }
const checkSamples = shuffledPlaced.slice(0, 10);
if (checkSamples.length !== 10) throw new Error(`Need ten placed schools for the official Geocoder check; found ${checkSamples.length}.`);
type GeocoderCheck = { cds: string; school: string; ncesId: string | null; coordinates: { lat: number; lng: number }; pointSource: string; tigerHouse: string; geocoderHouse: string | null; tigerSenate: string; geocoderSenate: string | null; matched: boolean; lookupUrl: string; geocoderBenchmark: string; geocoderVintage: string; geocoderHouseLayer: string; geocoderSenateLayer: string; retrievedAt: string };
const geocoderCachePath = join(privateRoot, "census-geocoder-cache.json");
const geocoderCache: GeocoderCheck[] = existsSync(geocoderCachePath) ? JSON.parse(readFileSync(geocoderCachePath, "utf8")) as GeocoderCheck[] : [];
let lastGeocoderRequest = 0;
const geocoderClient = new PoliteClient({ cacheDir: join(privateRoot, "geocoder-http-cache"), minIntervalMs: 1000 });
async function censusLookup(p: PointRow) {
  const url = new URL("https://geocoding.geo.census.gov/geocoder/geographies/coordinates");
  url.searchParams.set("x", String(p.lng)); url.searchParams.set("y", String(p.lat)); url.searchParams.set("benchmark", "Public_AR_Current"); url.searchParams.set("vintage", "Current_Current"); url.searchParams.set("format", "json");
  const response = await geocoderClient.get(url.href);
  if (!response.ok) throw new Error(`Census Geocoder request failed (${response.reason}: ${response.detail})`);
  const json = JSON.parse(response.body.toString("utf8")) as { result: { geographies: Record<string, Array<Record<string, string>>> } };
  const layers = json.result.geographies;
  const houseLayer = Object.entries(layers).find(([name]) => /^2026 State Legislative Districts - Lower$/i.test(name));
  const senateLayer = Object.entries(layers).find(([name]) => /^2026 State Legislative Districts - Upper$/i.test(name));
  const house = houseLayer?.[1].find((row) => row.SLDL)?.SLDL;
  const senate = senateLayer?.[1].find((row) => row.SLDU)?.SLDU;
  if (!house || !senate || !houseLayer || !senateLayer) throw new Error(`Census Geocoder did not return both 2026 state legislative district layers: ${Object.keys(layers).join(", ")}`);
  return { url: url.href, house: house.padStart(3, "0"), senate: senate.padStart(3, "0"), houseLayer: houseLayer[0], senateLayer: senateLayer[0], retrievedAt: new Date().toISOString() };
}
async function main() {
  const geocoderChecks: GeocoderCheck[] = [];
  for (const p of checkSamples) {
    const cached = geocoderCache.find((check) => check.matched && check.cds === p.school.cds && check.coordinates.lat === p.point.lat && check.coordinates.lng === p.point.lng && check.tigerHouse === p.house.code && check.tigerSenate === p.senate.code && check.geocoderBenchmark === "Public_AR_Current" && check.geocoderVintage === "Current_Current" && check.geocoderHouseLayer === "2026 State Legislative Districts - Lower" && check.geocoderSenateLayer === "2026 State Legislative Districts - Upper" && Date.parse(check.retrievedAt) > 0);
    let check = cached;
    if (!check) {
      const wait = Math.max(0, 1000 - (Date.now() - lastGeocoderRequest));
      if (lastGeocoderRequest && wait) await new Promise((resolve) => setTimeout(resolve, wait));
      const found = await censusLookup(p.point); lastGeocoderRequest = Date.now();
      check = { cds: p.school.cds, school: p.school.name, ncesId: p.school.ncesId, coordinates: { lat: p.point.lat, lng: p.point.lng }, pointSource: "NCES EDGE public school locations 2024–25", tigerHouse: p.house.code, geocoderHouse: found.house, tigerSenate: p.senate.code, geocoderSenate: found.senate, matched: found.house === p.house.code && found.senate === p.senate.code, lookupUrl: found.url, geocoderBenchmark: "Public_AR_Current", geocoderVintage: "Current_Current", geocoderHouseLayer: found.houseLayer, geocoderSenateLayer: found.senateLayer, retrievedAt: found.retrievedAt };
      if (check.matched) { geocoderCache.push(check); writeFileSync(geocoderCachePath, `${JSON.stringify(geocoderCache, null, 2)}\n`); }
    }
    geocoderChecks.push(check);
  }
  if (geocoderChecks.length !== 10 || geocoderChecks.some((check) => !check.matched)) throw new Error(`Expected ten successful Census Geocoder checks: ${JSON.stringify(geocoderChecks.filter((c) => !c.matched))}`);
  const publisherFamilies = await currentPublisherFamilies();
  if (publisherFamilies.keys.size !== ilIndex.counts.handbooksRead) throw new Error(`Current private handbook families (${publisherFamilies.keys.size}) do not match the published index (${ilIndex.counts.handbooksRead}); rebuild the public snapshot first.`);
  if (Date.parse(publisherFamilies.latestFetchedAt) > Date.parse(ilIndex.generatedAt)) throw new Error(`Private Illinois source documents are newer than the published index; rebuild the public snapshot first.`);
  const changedLinkSnapshots = ["raw/doc-links.jsonl", "recheck/links.jsonl"].map((file) => join(privateData, file))
    .filter(existsSync).filter((file) => statSync(file).mtimeMs > Date.parse(ilIndex.generatedAt));
  if (changedLinkSnapshots.length) throw new Error(`Illinois source school/district links changed after the published index (${changedLinkSnapshots.map((file) => file.split("/").at(-1)).join(", ")}); rebuild the public snapshot first.`);
  const staleResultDocs = [...new Set([...results.values()].flatMap((result) => result.docs.map((doc) => doc.id).filter((id) => !publisherFamilies.activeDocIds.has(id))))];
  if (staleResultDocs.length) throw new Error(`Published Illinois school results reference ${staleResultDocs.length} source document(s) no longer active in DATA_DIR; rebuild the public snapshot first.`);
  const familyById = publisherFamilies.byId;
  const placedIds = new Set(placed.map(({ school }) => school.cds));
  const resultReadFamilies = new Set<string>(), placedReadFamilies = new Set<string>();
  const resultConflictFamilies = new Set<string>(), placedConflictFamilies = new Set<string>();
  for (const result of results.values()) {
    const isPlaced = placedIds.has(result.cds);
    for (const doc of result.docs) { const family = familyById.get(doc.id); if (family) { resultReadFamilies.add(family); if (isPlaced) placedReadFamilies.add(family); } }
    for (const f of result.findings) if (f.ruleId === "il-recess" && f.level === "clear" && f.status !== "fixed") {
      const family = familyById.get(f.docId); if (family) { resultConflictFamilies.add(family); if (isPlaced) placedConflictFamilies.add(family); }
    }
  }
  const allIndexFamilies = publisherFamilies.keys.size;
  const unplacedConflictFamilies = resultConflictFamilies.size - placedConflictFamilies.size;
  const indexConflictFamiliesNotInResults = Math.max(0, ilIndex.counts.handbooksWithConflict - resultConflictFamilies.size);
  const conflictFamilyDifference = placedConflictFamilies.size - ilIndex.counts.handbooksWithConflict;
  const uniqueHandbooksReadNotAttachedToSchoolResults = allIndexFamilies - resultReadFamilies.size;
  const data = {
    generatedAt: new Date().toISOString(),
    indexGeneratedAt: ilIndex.generatedAt,
    sources: {
      schools: { name: "NCES EDGE public school locations 2024–25", url: "https://nces.ed.gov/opengis/rest/services/K12_School_Locations/EDGE_GEOCODE_PUBLICSCH_2425/MapServer/0", query: "STFIP='17'; fields NCESSCH,STATE,STFIP,LAT,LON", retrievedAt: "2026-12-01" },
      tiger: { name: "U.S. Census Bureau TIGER/Line 2026 State Legislative Districts", vintage: "2026; legal boundaries and names as of January 1, 2026", retrievedAt: "2026-12-01", house: "https://www2.census.gov/geo/tiger/TIGER2026/SLDL/tl_2026_17_sldl.zip", senate: "https://www2.census.gov/geo/tiger/TIGER2026/SLDU/tl_2026_17_sldu.zip" },
      verification: { name: "U.S. Census Geocoder coordinate geography lookup", url: "https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html", benchmark: "Public_AR_Current", vintage: "Current_Current", retrievedAt: "2026-12-01" },
    },
    counts: { schoolsInIndex: schools.length, placedInBothChambers: placed.length, notPlaced: notPlaced.length, uniqueHandbooksReadInSchoolResults: resultReadFamilies.size, handbooksReadNotAssociatedWithSchoolResults: uniqueHandbooksReadNotAttachedToSchoolResults, placedSchoolHandbookFamilies: placedReadFamilies.size, indexHandbooksRead: ilIndex.counts.handbooksRead, uniqueHandbooksThatAppearToConflictInSchoolResults: resultConflictFamilies.size, conflictFamiliesWithoutPlacedSchool: unplacedConflictFamilies, indexConflictFamiliesNotInSchoolResults: indexConflictFamiliesNotInResults, placedSchoolConflictFamilies: placedConflictFamilies.size, indexHandbooksThatAppearToConflict: ilIndex.counts.handbooksWithConflict, conflictFamilyDifference },
    districtTotalsAreNonAdditive: `A handbook may serve schools whose campuses are in multiple legislative districts, so district counts overlap. Counts use the live index's title/URL/publisher-owner family and newest-edition rule; each family is counted once within each district. The index has ${ilIndex.counts.handbooksRead} readable families; ${resultReadFamilies.size} are associated with school results and ${uniqueHandbooksReadNotAttachedToSchoolResults} have no school-result association. Of associated families, ${placedReadFamilies.size} have at least one placed campus and ${resultReadFamilies.size - placedReadFamilies.size} are attached only to schools without a placed campus. The index has ${ilIndex.counts.handbooksWithConflict} conflict families; ${indexConflictFamiliesNotInResults} are not attached to a current school result, ${placedConflictFamilies.size} appear among placed campuses, and ${unplacedConflictFamilies} additional result families are attached only to not-placed campuses. The placed-campus count differs from the index by ${conflictFamilyDifference}; district totals explain that gap without assigning a location that the snapshot does not show.`,
    houseDistricts: chamberRows("house", familyById), senateDistricts: chamberRows("senate", familyById), notPlaced,
    handCheck: { seed, method: "Mulberry32 seeded ordering of placed school CDS values sorted lexically", checked: geocoderChecks },
  };
  writeFileSync(join(root, "public-data/live/states/il/legislative.json"), `${JSON.stringify(data, null, 2)}\n`);
  console.log(JSON.stringify(data.counts));
}

async function currentPublisherFamilies(): Promise<{ byId: Map<string, string>; keys: Set<string>; activeDocIds: Set<string>; latestFetchedAt: string }> {
  const readRows = <T,>(path: string): T[] => {
    if (!existsSync(path)) return [];
    return readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as T);
  };
  const manualDocs = readRows<Doc>(join(privateData, "manual/documents.jsonl"));
  const docs = [...new Map([...readRows<Doc>(join(privateData, "documents.jsonl")), ...manualDocs].map((doc) => [doc.id, doc])).values()];
  const manualIds = new Set(manualDocs.map((doc) => doc.id));
  const schoolsForOwners = await readSchoolList(privateData) as ProjectSchool[] | null;
  if (!schoolsForOwners) throw new Error("Illinois source school list is missing from DATA_DIR/states/il.");
  const links = await readCurrentDocLinks(privateData);
  const activeIds = links === null ? null : new Set(links.map((link) => link.docId));
  const activeDocs = docs.filter((doc) => !activeIds || activeIds.has(doc.id) || manualIds.has(doc.id));
  const handbookIds = new Set<string>();
  for (const doc of activeDocs) {
    if (doc.textStatus !== "ok") continue;
    const pages: Passage[] = [];
    for (const file of [
      join(privateData, "text", `${doc.id}.jsonl`), join(privateData, "text", `${doc.id}.json`),
      join(privateData, "manual/text", `${doc.id}.jsonl`), join(privateData, "manual/text", `${doc.id}.json`),
    ]) {
      if (!existsSync(file)) continue;
      const source = readFileSync(file, "utf8");
      const pageRows: unknown[] = file.endsWith(".jsonl") ? source.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as unknown) : (() => {
        const raw: unknown = JSON.parse(source);
        return Array.isArray(raw) ? raw : raw && typeof raw === "object" && "pages" in raw && Array.isArray(raw.pages) ? raw.pages : [];
      })();
      pages.push(...pageRows.map((item, i) => PassageSchema.parse(typeof item === "string" ? { docId: doc.id, page: i + 1, text: item } : item && typeof item === "object" ? { docId: doc.id, ...item } : item)));
      break;
    }
    if (isLikelyHandbook(doc, pages)) handbookIds.add(doc.id);
  }
  const publicDocs = activeDocs.filter((doc) => doc.textStatus !== "ok" || handbookIds.has(doc.id));
  const schoolsByCds = new Map(schoolsForOwners.map((school) => [school.cds, school]));
  const schoolsByDistrict = new Map<string, ProjectSchool[]>();
  for (const school of schoolsForOwners) schoolsByDistrict.set(school.districtCds, [...(schoolsByDistrict.get(school.districtCds) ?? []), school]);
  const linksById = new Map<string, NonNullable<typeof links>>();
  for (const link of links ?? []) linksById.set(link.docId, [...(linksById.get(link.docId) ?? []), link]);
  const otherSchoolsBooks = booksOfOtherSchools(publicDocs, [...(links ?? [])], schoolsByCds);
  const ownersByDocId = new Map<string, Set<string>>();
  for (const doc of publicDocs) {
    const linked = linkedSchools(linksById.get(doc.id) ?? [], schoolsByCds);
    if (!linked.length) continue;
    if (otherSchoolsBooks.has(doc.id)) { ownersByDocId.set(doc.id, new Set()); continue; }
    const district = [...new Set(linked.map((school) => school.districtCds))].flatMap((code) => schoolsByDistrict.get(code) ?? []);
    ownersByDocId.set(doc.id, new Set(schoolsForSchoolDoc(doc, linked, sameWebsite(linked, schoolsForOwners), district).map((school) => school.cds)));
  }
  const familyKeyFor = (docId: string) => {
    const doc = docs.find((row) => row.id === docId);
    if (!doc) return docId;
    const owners = linksById.get(docId) ?? [];
    const owner = owners.length ? owners.map((link) => {
      const covered = link.scope === "district" ? districtFileSchools(doc, schoolsByDistrict.get(link.districtCds) ?? []) : ownersByDocId.get(docId) ?? new Set(link.cds);
      return `${link.scope}:${link.districtCds}:${[...covered].map((school) => typeof school === "string" ? school : school.cds).sort().join(",")}`;
    }).sort().join("+") : `${doc.scope}:${doc.districtCds}:${doc.cds ?? ""}`;
    return handbookFamilyKey(doc.title, doc.url, owner);
  };
  const editions = new Map<string, { rank: number; ids: Set<string> }>();
  for (const id of handbookIds) {
    const doc = docs.find((row) => row.id === id);
    if (!doc) continue;
    const family = familyKeyFor(id), rank = handbookYearRank(doc.schoolYear, doc.title, doc.url), previous = editions.get(family);
    if (!previous || rank > previous.rank) editions.set(family, { rank, ids: new Set([id]) });
    else if (rank === previous.rank) previous.ids.add(id);
  }
  const keys = new Set(editions.keys());
  const currentIds = new Set([...editions.values()].flatMap((row) => [...row.ids]));
  const latestFetchedAt = docs.filter((doc) => activeIds === null || activeIds.has(doc.id) || manualIds.has(doc.id)).map((doc) => doc.fetchedAt).sort().at(-1) ?? "1970-01-01T00:00:00.000Z";
  return { byId: new Map([...currentIds].map((id) => [id, familyKeyFor(id)])), keys, activeDocIds: new Set(activeDocs.map((doc) => doc.id)), latestFetchedAt };
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
