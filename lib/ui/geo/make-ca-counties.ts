// One-time generator for lib/ui/geo/ca-counties.json (committed). Run: npx tsx lib/ui/geo/make-ca-counties.ts
// Source: us-atlas counties-10m.json = US Census Bureau cartographic county boundaries, 2017 edition (public domain).
// Projects California's 58 counties to SVG paths so the browser needs no map library.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { geoConicEqualArea, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";

const WIDTH = 600;
const HEIGHT = 700;
const CALIFORNIA_FIPS = "06";

const topology = JSON.parse(
  readFileSync(path.join(process.cwd(), "node_modules/us-atlas/counties-10m.json"), "utf8"),
) as Topology<{ counties: GeometryCollection<{ name: string }> }>;

const all = feature(topology, topology.objects.counties);
const ca = { ...all, features: all.features.filter((f) => String(f.id).startsWith(CALIFORNIA_FIPS)) };

// Standard California equal-area setup (parallels 34° and 40.5°, centred on −120°).
const projection = geoConicEqualArea().parallels([34, 40.5]).rotate([120, 0]).fitSize([WIDTH, HEIGHT], ca);
const toPath = geoPath(projection).digits(1);

const counties = ca.features
  .map((f) => ({ fips: String(f.id), name: f.properties.name, d: toPath(f) ?? "" }))
  .sort((a, b) => a.name.localeCompare(b.name));

if (counties.length !== 58) throw new Error(`expected 58 California counties, got ${counties.length}`);
const out = { source: "US Census Bureau cartographic boundary files, 2017 (via us-atlas 3.0.1)", width: WIDTH, height: HEIGHT, counties };
writeFileSync(path.join(process.cwd(), "lib/ui/geo/ca-counties.json"), JSON.stringify(out));
console.log(`wrote ${counties.length} counties`);
