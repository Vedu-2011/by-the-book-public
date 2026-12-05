// Search over 10,000 made-up schools: the static file round-trips, finds by school, district and city, and is fast.
import { describe, expect, it } from "vitest";
import { SchoolSchema } from "@/lib/schema";
import { buildSearchIndex, loadSearchIndex, searchSchools } from "@/lib/ui/search";
import { fakeSchools } from "./fixtures/fake-schools";

const schools = fakeSchools(10_000);
const json = JSON.stringify(buildSearchIndex(schools));
const index = loadSearchIndex(json);

describe("school search with 10,000 schools", () => {
  it("uses schools that match the School contract", () => {
    expect(SchoolSchema.array().parse(schools)).toHaveLength(10_000);
    expect(new Set(schools.map((s) => s.cds)).size).toBe(10_000);
  });

  it("finds a school by its name, even half-typed", () => {
    const target = schools[4321];
    const words = target.name.split(" ");
    const hits = searchSchools(index, `${words[0]} ${words[1].slice(0, 3)} 4321`, 8);
    expect(hits[0]?.cds).toBe(target.cds);
  });

  it("finds schools by district and by city", () => {
    const target = schools[77];
    expect(searchSchools(index, target.district.replace(" (sample)", ""), 8).every((h) => h.district === target.district)).toBe(true);
    expect(searchSchools(index, target.city, 50).some((h) => h.city === target.city)).toBe(true);
  });

  it("returns nothing for an empty box", () => {
    expect(searchSchools(index, "   ", 8)).toEqual([]);
  });

  it("answers a query in a few milliseconds (median of 50)", () => {
    const queries = ["maple", "cedar gro", "fernvale", "juniper creek", "unified 12", "heron landing aca"];
    const times: number[] = [];
    for (let i = 0; i < 50; i++) {
      const t0 = performance.now();
      searchSchools(index, queries[i % queries.length], 8);
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    expect(times[25]).toBeLessThan(20);
  });

  it("keeps the search file small enough for a phone", () => {
    // Uncompressed bytes; Vercel serves it compressed (about a fifth of this).
    expect(json.length).toBeLessThan(4_000_000);
    console.info(`search file for 10,000 schools: ${(json.length / 1e6).toFixed(2)} MB uncompressed`);
  });
});
