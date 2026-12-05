import fs from "node:fs";
import path from "node:path";

const seed = 20261201;
const input = process.argv[2];
if (!input) throw new Error("usage: tsx scripts/soppa-sample.ts <ISBE-converted-TSV>");
const lines = fs.readFileSync(input, "utf8").trim().split(/\r?\n/);
const header = lines.shift()!.split("\t");
const records = lines.map((line) => Object.fromEntries(line.split("\t").map((v, i) => [header[i], v])));
const rows = records.filter((r) => r.RecType === "Dist" && /^https?:\/\//i.test(r.Website ?? ""));
let state = seed >>> 0;
const random = () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 0x1_0000_0000; };
for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
const sample = rows.slice(0, 100).map((r, i) => ({ id: i + 1, district: r.FacilityName, county: r.CountyName, website: r.Website }));
const out = path.resolve("bench/soppa/sample.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify({ seed, source: "ISBE Directory of Educational Entities, public districts with listed websites", sampledFrom: rows.length, sample }, null, 2)}\n`);
console.log(`wrote ${sample.length} of ${rows.length} districts (seed ${seed}) to ${out}`);
