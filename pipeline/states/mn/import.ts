// Imports the public MDE ArcGIS directory into $DATA_DIR/states/mn. Only school/district fields needed by the
// pipeline are requested; street addresses and any personal/contact fields are never downloaded or saved.
import { writeFileAtomic } from "../../lib/log";
import { parseMnDirectory, type MnCounty, type MnDistrictRow, type MnSchoolRow } from "./parse";
import { mnPaths } from "./paths";

const BASE = "https://api.education.mn.gov/arcgis/rest/services";
const PUBLIC_SCHOOLS = `${BASE}/misc/schools_all/MapServer/0`;
const CHARTER_SCHOOLS = `${BASE}/misc/schools_all/MapServer/2`;
const REFERENCE = `${BASE}/find_school/fs_reference/MapServer`;
const COUNTIES = `${BASE}/find_school/find_sch_layers/MapServer/8`;

type Feature = { attributes: Record<string, unknown>; geometry?: { x?: number; y?: number; rings?: number[][][] } };

async function features(url: string, outFields: string, geometry = false): Promise<Feature[]> {
  const all: Feature[] = [];
  const pageSize = 1000;
  for (let resultOffset = 0; ; resultOffset += pageSize) {
    const query = new URLSearchParams({
      where: "1=1",
      outFields,
      returnGeometry: String(geometry),
      outSR: "4326",
      resultOffset: String(resultOffset),
      resultRecordCount: String(pageSize),
      f: "json",
    });
    const response = await fetch(`${url}/query?${query}`);
    if (!response.ok) throw new Error(`MDE directory request failed: ${response.status} ${response.statusText}`);
    const body = (await response.json()) as { features?: Feature[]; error?: { message?: string }; exceededTransferLimit?: boolean };
    if (body.error) throw new Error(`MDE directory query failed: ${body.error.message ?? "unknown ArcGIS error"}`);
    const page = body.features ?? [];
    all.push(...page);
    if (page.length < pageSize && !body.exceededTransferLimit) break;
  }
  return all;
}

function requiredString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function main(): Promise<void> {
  const [publicRows, charterRows, publicRef, districtRows, countyRows] = await Promise.all([
    features(PUBLIC_SCHOOLS, "ORGID_NUM,FORMID,SCHNAME,CITY,GRADE,CLASS,FED_SCHNUM,WEB_URL", true),
    features(CHARTER_SCHOOLS, "ORGID_NUM,FORMID,SCHNAME,CITY,GRADE,CLASS,FED_SCHNUM,WEB_URL", true),
    features(`${REFERENCE}/1`, "stateOrganizationId,preferredName,distorgid,CLASS"),
    features(`${REFERENCE}/7`, "SD_ORGID,FORMID,UNI_NAM,WEB_URL"),
    features(COUNTIES, "CTYNAME", true),
  ]);
  const parentById = new Map(publicRef.map((f) => [String(f.attributes.stateOrganizationId), f.attributes.distorgid]));
  const schools: MnSchoolRow[] = [...publicRows, ...charterRows].flatMap((f) => {
    const a = f.attributes;
    const id = String(a.ORGID_NUM ?? "");
    const charter = charterRows.includes(f);
    const districtId = charter ? a.ORGID_NUM : parentById.get(id);
    const geometry = f.geometry;
    if (!geometry || typeof geometry.x !== "number" || typeof geometry.y !== "number") return [];
    return [{
      ORGID_NUM: id,
      FORMID: requiredString(a.FORMID),
      // Keep the school if MDE's relationship layer misses a row; parse.ts falls back to FORMID.
      distorgid: districtId === undefined ? "" : String(districtId),
      SCHNAME: requiredString(a.SCHNAME),
      CITY: requiredString(a.CITY),
      GRADE: requiredString(a.GRADE),
      CLASS: requiredString(a.CLASS),
      FED_SCHNUM: requiredString(a.FED_SCHNUM) || null,
      WEB_URL: requiredString(a.WEB_URL) || null,
      x: geometry.x,
      y: geometry.y,
      charter,
    }];
  });
  const districts: MnDistrictRow[] = districtRows.flatMap((f) => {
    const a = f.attributes;
    return a.SD_ORGID === undefined ? [] : [{
      SD_ORGID: String(a.SD_ORGID),
      FORMID: requiredString(a.FORMID),
      UNI_NAM: requiredString(a.UNI_NAM),
      WEB_URL: requiredString(a.WEB_URL) || null,
    }];
  });
  const counties: MnCounty[] = countyRows.flatMap((f) => {
    const name = requiredString(f.attributes.CTYNAME);
    return name && f.geometry?.rings ? [{ name, rings: f.geometry.rings }] : [];
  });
  if (!schools.length || !districts.length || !counties.length) throw new Error("MDE returned an empty school, district, or county directory.");
  const { schools: elementary, districts: parsedDistricts, skipped } = parseMnDirectory(schools, districts, counties);
  writeFileAtomic(mnPaths.schools(), elementary.map((s) => JSON.stringify(s)).join("\n") + "\n");
  writeFileAtomic(mnPaths.districts(), parsedDistricts.map((d) => JSON.stringify(d)).join("\n") + "\n");
  process.stdout.write([
    `MDE source: ${elementary.length} public elementary schools (${elementary.filter((s) => s.charter).length} charter)`,
    `With school website: ${elementary.filter((s) => s.website).length}; districts: ${parsedDistricts.length}`,
    `Counties joined: ${elementary.filter((s) => s.county !== "Unknown").length}/${elementary.length}`,
    `Skipped: ${JSON.stringify(skipped)}`,
  ].join("\n") + "\n");
}

main().catch((err: unknown) => {
  process.stderr.write(`MN directory import failed: ${err instanceof Error ? err.stack ?? err.message : String(err)}\n`);
  process.exit(1);
});
