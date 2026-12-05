// One-time generator for lib/ui/geo/il-counties.json (committed). Run: npx tsx lib/ui/geo/make-il-counties.ts
// Source: us-atlas counties-10m.json = US Census Bureau cartographic county boundaries, 2017 edition (public domain).
// Same as make-ca-counties.ts, for Illinois's 102 counties (state FIPS 17), so /il needs no map library either.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { geoTransverseMercator, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";

const WIDTH = 420;
const HEIGHT = 700;
const ILLINOIS_FIPS = "17";
const ILLINOIS_COUNTIES = 102;

const topology = JSON.parse(
  readFileSync(path.join(process.cwd(), "node_modules/us-atlas/counties-10m.json"), "utf8"),
) as Topology<{ counties: GeometryCollection<{ name: string }> }>;

const all = feature(topology, topology.objects.counties);
const il = { ...all, features: all.features.filter((f) => String(f.id).startsWith(ILLINOIS_FIPS)) };

// Illinois is tall and narrow: a transverse Mercator centred on its middle meridian (−89.5°) keeps shapes true.
const projection = geoTransverseMercator().rotate([89.5, 0]).fitSize([WIDTH, HEIGHT], il);
const toPath = geoPath(projection).digits(1);

const counties = il.features
  .map((f) => ({ fips: String(f.id), name: f.properties.name, d: toPath(f) ?? "" }))
  .sort((a, b) => a.name.localeCompare(b.name));

if (counties.length !== ILLINOIS_COUNTIES) throw new Error(`expected 102 Illinois counties, got ${counties.length}`);
const out = {
  source: "US Census Bureau cartographic boundary files, 2017 (via us-atlas 3.0.1)",
  width: WIDTH,
  height: HEIGHT,
  counties,
};
writeFileSync(path.join(process.cwd(), "lib/ui/geo/il-counties.json"), JSON.stringify(out));
console.log(`wrote ${counties.length} counties`);
