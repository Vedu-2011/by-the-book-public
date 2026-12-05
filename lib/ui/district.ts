// District codes. The state's district code is 7 digits (county 2 + district 5). The school file writes it either
// as those 7 digits (sample data) or as a 14-digit CDS code ending in seven zeros (the live pipeline).
// The site uses the 7-digit form everywhere: in URLs, links and comparisons.
const SHORT = /^\d{7}$/;
const LONG = /^(\d{7})0000000$/;

/** The 7-digit district code, or null when this isn't a district code. */
export function districtCode(cds: string): string | null {
  if (SHORT.test(cds)) return cds;
  return LONG.exec(cds)?.[1] ?? null;
}

/** The one URL for a district page. */
export function districtHref(districtCds: string): string {
  return `/district/${districtCode(districtCds) ?? encodeURIComponent(districtCds)}`;
}
