import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { dataDir } from "../pipeline/lib/paths";

type Raw = { id: number; district: string; county: string; website: string; result?: string; automatedResult?: string; status?: string; pageUrl: string | null; vendors: string[]; placesLooked: string[]; crawledAt?: string; listUrl?: string; linkedListVerified?: boolean; districtListVerified?: boolean };
const input = path.join(dataDir(), "soppa", "results-redacted-v3-linked.jsonl");
const rows = fs.readFileSync(input, "utf8").trim().split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as Raw);
const originalScanPath = path.join(dataDir(), "soppa", "results-redacted-v3.jsonl");
const originalScan = fs.readFileSync(originalScanPath, "utf8").trim().split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as Raw);
const originalById = new Map(originalScan.map((row) => [row.id, row]));
const listingPath = path.join(dataDir(), "soppa", "linked-list-results-redacted-v3.json");
const parsedListings = JSON.parse(fs.readFileSync(listingPath, "utf8")) as { id: number; listUrl: string; vendors: string[] }[];
const sample = JSON.parse(fs.readFileSync("bench/soppa/sample.json", "utf8")) as { sample: { id: number; district: string; website: string }[] };
const manual = JSON.parse(fs.readFileSync("bench/soppa/manual-review.json", "utf8")) as { sampleHash?: string; decisions: { id: number; result: string; pageUrl?: string; listUrl?: string; vendorsComplete?: boolean }[] };
const sampleHash = createHash("sha256").update(JSON.stringify(sample.sample)).digest("hex");
if (manual.sampleHash !== sampleHash) throw new Error("manual SOPPA decisions do not match the current seeded sample");
const sampleById = new Map(sample.sample.map((district) => [district.id, district]));
for (const row of rows) {
  const current = sampleById.get(row.id);
  if (!current || current.district !== row.district || current.website !== row.website) throw new Error(`SOPPA report input no longer matches sample identity for district id ${row.id}`);
  const original = originalById.get(row.id);
  if (!original || original.district !== row.district || original.website !== row.website) throw new Error(`original SOPPA scan no longer matches sample identity for district id ${row.id}`);
}
const manualById = new Map(manual.decisions.map((decision) => [decision.id, decision]));
const candidateIds = new Set([1, 7, 15, 17, 20, 19, 8, 13, 23, 24, 16, 14, 31, 41, 42, 37, 44, 46, 47, 49, 48, 54, 57, 45, 62, 50, 63, 64, 66, 58, 65, 60, 61, 73, 82, 81, 92, 83, 86, 100, 99]);
const final = rows.map((row) => {
  const original = originalById.get(row.id)!;
  const override = manualById.get(row.id);
  const found = override?.result === "found" || (!override && Boolean((row.linkedListVerified && row.listUrl) || (row.districtListVerified && row.pageUrl)));
  const citedListUrl = override?.listUrl ?? row.listUrl;
  const citedListing = citedListUrl ? parsedListings.find((item) => item.id === row.id && item.listUrl === citedListUrl) : undefined;
  const vendorSource = citedListUrl ? citedListing?.vendors ?? [] : row.vendors ?? [];
  const vendorNames = vendorSource.map((name) => name.replace(/\s+Purpose\s*:.*/i, "").trim()).filter(Boolean);
  return {
    id: row.id,
    district: row.district,
    county: row.county,
    officialWebsite: row.website,
    result: override?.result ?? (found ? "found" : (row.result ?? row.status) === "couldn't read" ? "couldn't read" : "not found where I looked"),
    automatedResult: original.result ?? original.status ?? "couldn't read",
    pageUrl: found ? override?.pageUrl ?? row.pageUrl : null,
    dateRead: row.crawledAt?.slice(0, 10) ?? "2026-12-01",
    ...(found ? { ...((override?.listUrl ?? row.listUrl) ? { linkedListUrl: override?.listUrl ?? row.listUrl } : {}), vendors: vendorNames } : {}),
    ...(found && override?.vendorsComplete === false ? { vendorListComplete: false } : {}),
    ...(candidateIds.has(row.id) && !found && row.pageUrl ? { candidatePageUrl: row.pageUrl } : {}),
    placesLooked: [...new Set(row.placesLooked ?? [])],
  };
});
const seedFound = 20261203;
const seedNotFound = 20261202;
function shuffled<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let state = seed >>> 0;
  const random = () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 0x1_0000_0000; };
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const found = final.filter((row) => row.automatedResult === "found");
const notFound = final.filter((row) => row.automatedResult === "not found where I looked");
const sortedFound = found.sort((a, b) => a.id - b.id);
const sortedNotFound = notFound.sort((a, b) => a.id - b.id);
const root = "bench/soppa";
fs.writeFileSync(path.join(root, "results.json"), `${JSON.stringify({ date: "2026-12-02", methodology: "100 seeded public Illinois district sites; found requires a direct link to a readable district-specific agreement/product list", results: final }, null, 2)}\n`);
const handFound = shuffled(sortedFound, seedFound).slice(0, 10).map((row) => row.id);
const handNotFound = shuffled(sortedNotFound, seedNotFound).slice(0, 10).map((row) => row.id);
fs.writeFileSync(path.join(root, "handcheck-sample.json"), `${JSON.stringify({ basis: "automated outcomes before manual corrections", foundSeed: seedFound, notFoundSeed: seedNotFound, found: handFound, notFound: handNotFound }, null, 2)}\n`);
console.log(`report results=${final.length}; found=${final.filter((row) => row.result === "found").length}; not found where I looked=${final.filter((row) => row.result === "not found where I looked").length}; couldn't read=${final.filter((row) => row.result === "couldn't read").length}; original automated handcheck=${handFound.length}+${handNotFound.length}`);
