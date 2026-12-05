// One-time generator (committed output) for the home page's small US map. Run: npx tsx lib/ui/geo/make-us-states.ts
// Source: us-atlas states-albers-10m.json = US Census Bureau cartographic state boundaries, 2017 edition (public
// domain), already projected (Albers USA, 975×610). No new library: points closer than TOLERANCE px are dropped.
// Writes:
//   public/us-states.svg   every state EXCEPT the covered ones, light fill: a cached image, so its ~20 KB never
//                          sits in the home page HTML
//   lib/ui/geo/us-covered.json   the covered states' outlines (inline, ~1.6 KB) + where their labels go
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Feature, Geometry, Position } from "geojson";

const TOLERANCE = 4;
const WIDTH = 975;
const HEIGHT = 610;
const COVERED: Record<string, string> = { "06": "CA", "17": "IL" };
const REST_FILL = "#dfe6ee";
const GAP = "#eef2f6"; // the page background, so states read as separate shapes without a drawn line

const topology = JSON.parse(
  readFileSync(path.join(process.cwd(), "node_modules/us-atlas/states-albers-10m.json"), "utf8"),
) as Topology<{ states: GeometryCollection<{ name: string }> }>;
const states = feature(topology, topology.objects.states).features as Feature<Geometry, { name: string }>[];

function ring(points: Position[]): Position[] {
  const kept: Position[] = [];
  for (const p of points) {
    const last = kept[kept.length - 1];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= TOLERANCE) kept.push(p);
  }
  return kept.length >= 3 ? kept : [];
}

function pathOf(g: Geometry): string {
  const polygons = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  return polygons
    .flatMap((poly) => poly.map(ring).filter((r) => r.length > 0))
    .map((r) => `M${r.map((p) => `${Math.round(p[0])},${Math.round(p[1])}`).join("L")}Z`)
    .join("");
}

const rest = states.filter((s) => !(String(s.id) in COVERED));
const covered = states.filter((s) => String(s.id) in COVERED);
if (states.length < 50 || covered.length !== Object.keys(COVERED).length) throw new Error("unexpected us-atlas data");

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
  `<path fill="${REST_FILL}" stroke="${GAP}" stroke-width="2" stroke-linejoin="round" d="${rest.map((s) => pathOf(s.geometry)).join("")}"/>` +
  `</svg>\n`;
mkdirSync(path.join(process.cwd(), "public"), { recursive: true });
writeFileSync(path.join(process.cwd(), "public/us-states.svg"), svg);

const centroid = geoPath(null);
const out = {
  source: "US Census Bureau cartographic boundary files, 2017 (via us-atlas 3.0.1, Albers USA)",
  width: WIDTH,
  height: HEIGHT,
  states: covered.map((s) => {
    const [x, y] = centroid.centroid(s);
    return { code: COVERED[String(s.id)], d: pathOf(s.geometry), x: Math.round(x), y: Math.round(y) };
  }),
};
writeFileSync(path.join(process.cwd(), "lib/ui/geo/us-covered.json"), JSON.stringify(out));
console.log(`us-states.svg ${svg.length} bytes; covered ${out.states.map((s) => `${s.code}@${s.x},${s.y}`).join(" ")}`);
