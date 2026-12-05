// Made-up schools for speed tests. Every name ends in "(sample)"; county code 99 is used by no real county.
import type { School } from "@/lib/schema";

const FIRST = ["Maple", "Juniper", "Cedar", "Willow", "Aspen", "Birch", "Hazel", "Laurel", "Sage", "Poppy", "Quail", "Heron", "Otter", "Fern", "Clover", "Meadow", "Harbor", "Summit", "Canyon", "Brook"];
const SECOND = ["Hollow", "Creek", "Ridge", "Grove", "Valley", "Hill", "Park", "Glen", "Point", "Springs", "Crossing", "Field", "Bend", "Landing", "Terrace"];
const KIND = ["Elementary", "Primary", "Academy", "Charter", "Learning Center", "K-8"];
const TOWNS = ["Fernvale", "Riverbend", "Oakmoor", "Pinecrest", "Sunhaven", "Larkspur Flats", "Mistral", "Copperton", "Bayview Hollow", "Stonebridge", "Elmwood Falls", "Tidewater"];

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function fakeSchools(n: number, seed = 42): School[] {
  const rand = rng(seed);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  return Array.from({ length: n }, (_, i) => {
    const district = 1 + (i % 900);
    const town = TOWNS[district % TOWNS.length];
    const districtCds = `99${String(district).padStart(5, "0")}`;
    return {
      cds: `${districtCds}${String(i).padStart(7, "0")}`,
      name: `${pick(FIRST)} ${pick(SECOND)} ${pick(KIND)} ${i} (sample)`,
      district: `${town} Unified ${district} (sample)`,
      districtCds,
      county: "Sample County",
      city: `${town} ${district % 37}`,
      gradeLow: "K",
      gradeHigh: "5",
      charter: rand() < 0.1,
      website: null,
      lat: null,
      lng: null,
    };
  });
}
