// The district demographics add-on (NCES size + locale per district), built by pipeline/demographics/build.ts.
// Served from public-data/derived (data/ is not shipped to Vercel); a test keeps it identical to data/derived.
import { readFileSync } from "node:fs";
import path from "node:path";

export const DISTRICT_DEMOGRAPHICS_HREF = "/data/district-demographics.csv";
const FILE = path.join(process.cwd(), "public-data", "derived", "district-demographics.csv");

export function districtDemographicsCsv(): string {
  return readFileSync(FILE, "utf8");
}

/** Data rows (districts), not counting the header. */
export function districtDemographicsRows(): number {
  return districtDemographicsCsv().trim().split("\n").length - 1;
}
