import { readFileSync } from "node:fs";

export type PolygonDistrict = { geoid: string; code: string; name: string; parts: number[][][] };
export type Point = { lng: number; lat: number };

export function assertResultSnapshotMatchesIndex(results: Iterable<{ cds: string; checkedAt: string }>, indexGeneratedAt: string): void {
  for (const result of results) {
    if (result.checkedAt !== indexGeneratedAt) throw new Error(`Illinois result ${result.cds} is from a different index snapshot; rebuild the public snapshot first.`);
  }
}

function parseDbf(path: string): Array<Record<string, string>> {
  const b = readFileSync(path);
  const count = b.readUInt32LE(4), headerLength = b.readUInt16LE(8), recordLength = b.readUInt16LE(10);
  const fields: Array<{ name: string; length: number }> = [];
  let offset = 32;
  while (offset < headerLength - 1 && b[offset] !== 0x0d) {
    const end = b.indexOf(0, offset);
    fields.push({ name: b.toString("ascii", offset, Math.min(offset + 11, end < 0 ? offset + 11 : end)), length: b[offset + 16] });
    offset += 32;
  }
  return Array.from({ length: count }, (_, i) => {
    let pos = headerLength + i * recordLength + 1;
    const row: Record<string, string> = {};
    for (const field of fields) { row[field.name] = b.toString("ascii", pos, pos + field.length).trim(); pos += field.length; }
    return row;
  });
}

export function readDistricts(shpPath: string, dbfPath: string, codeField: "SLDLST" | "SLDUST"): PolygonDistrict[] {
  const shp = readFileSync(shpPath), dbf = parseDbf(dbfPath), districts: PolygonDistrict[] = [];
  let offset = 100, record = 0;
  while (offset + 8 <= shp.length) {
    const bytes = shp.readInt32BE(offset + 4) * 2, start = offset + 8, type = shp.readInt32LE(start);
    if (type !== 5 && type !== 15 && type !== 25) throw new Error(`Unsupported shape type ${type} in ${shpPath}`);
    const partsCount = shp.readInt32LE(start + 36), pointsCount = shp.readInt32LE(start + 40);
    const starts = Array.from({ length: partsCount }, (_, i) => shp.readInt32LE(start + 44 + i * 4));
    const pointsOffset = start + 44 + partsCount * 4;
    const points = Array.from({ length: pointsCount }, (_, i) => [shp.readDoubleLE(pointsOffset + i * 16), shp.readDoubleLE(pointsOffset + i * 16 + 8)]);
    const parts = starts.map((s, i) => points.slice(s, starts[i + 1] ?? pointsCount));
    const row = dbf[record++];
    if (!row) throw new Error(`DBF has fewer records than SHP in ${shpPath}`);
    districts.push({ geoid: row.GEOID, code: row[codeField], name: row.NAMELSAD, parts });
    offset += 8 + bytes;
  }
  if (record !== dbf.length) throw new Error(`SHP/DBF record count mismatch: ${record}/${dbf.length}`);
  return districts;
}

function pointRing(point: Point, ring: number[][]): "inside" | "outside" | "boundary" {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    const cross = (point.lng - xi) * (yj - yi) - (point.lat - yi) * (xj - xi);
    if (Math.abs(cross) < 1e-10 && point.lng >= Math.min(xi, xj) - 1e-10 && point.lng <= Math.max(xi, xj) + 1e-10 && point.lat >= Math.min(yi, yj) - 1e-10 && point.lat <= Math.max(yi, yj) + 1e-10) return "boundary";
    if ((yi > point.lat) !== (yj > point.lat) && point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside ? "inside" : "outside";
}

export function locateDistrict(point: Point, districts: PolygonDistrict[]): { district?: PolygonDistrict; reason?: string } {
  const candidates: PolygonDistrict[] = [], boundaries: PolygonDistrict[] = [];
  for (const district of districts) {
    const states = district.parts.map((ring) => pointRing(point, ring));
    if (states.includes("boundary")) boundaries.push(district);
    else if (states.filter((s) => s === "inside").length % 2 === 1) candidates.push(district);
  }
  if (boundaries.length) return { reason: `point lies on district boundary (${boundaries.map((d) => d.geoid).join(", ")})` };
  if (candidates.length === 1) return { district: candidates[0] };
  if (!candidates.length) return { reason: "point is outside all published districts" };
  return { reason: `ambiguous point in ${candidates.length} districts (${candidates.map((d) => d.geoid).join(", ")})` };
}
