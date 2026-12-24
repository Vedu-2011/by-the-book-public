// Shared by the build-time search file (app/search-index.json) and the browser search box,
// so both always use the same MiniSearch options.
import MiniSearch, { type Options, type SearchOptions } from "minisearch";
import type { StateCode } from "@/lib/ui/states";

export interface SearchSchool {
  cds: string;
  name: string;
  district: string;
  city: string;
  /** "CA" or "IL". Older index files have none: those schools are California's. */
  state?: StateCode;
}

export const SEARCH_INDEX_URL = "/search-index.json";

// Parents type "OHara" or "O Hara" for O'Hara, and "Canada" for Cañada: index the joined and the split spelling,
// and fold accents on both sides (the search box and the index use the same options).
const APOSTROPHES = /['\u2019\u2018`]/g;
const MARK = "\u0001";
const SPACE_OR_PUNCTUATION = /[\n\r\p{Z}\p{P}]+/u;
const foldAccents = (term: string) => term.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const tokenizeWithApostrophes = (text: string): string[] =>
  text
    .replace(APOSTROPHES, MARK)
    .split(SPACE_OR_PUNCTUATION)
    .filter(Boolean)
    .flatMap((word) => {
      const parts = word.split(MARK).filter(Boolean);
      return parts.length > 1 ? [parts.join(""), ...parts] : parts;
    });

export const SEARCH_OPTIONS: Options<SearchSchool> = {
  tokenize: tokenizeWithApostrophes,
  processTerm: foldAccents,
  idField: "cds",
  fields: ["name", "district", "city"],
  storeFields: ["cds", "name", "district", "city", "state"],
};

export const QUERY_OPTIONS: SearchOptions = {
  prefix: true,
  fuzzy: 0.2,
  boost: { name: 3 },
  combineWith: "AND",
};

export function buildSearchIndex(schools: readonly SearchSchool[]): MiniSearch<SearchSchool> {
  const search = new MiniSearch<SearchSchool>(SEARCH_OPTIONS);
  search.addAll(
    schools.map(({ cds, name, district, city, state }) => ({ cds, name, district, city, state: state ?? "CA" })),
  );
  return search;
}

export function loadSearchIndex(json: string): MiniSearch<SearchSchool> {
  return MiniSearch.loadJSON<SearchSchool>(json, SEARCH_OPTIONS);
}

export function searchSchools(index: MiniSearch<SearchSchool>, query: string, limit: number): SearchSchool[] {
  const q = query.trim();
  if (!q) return [];
  return index
    .search(q)
    .slice(0, limit)
    .map((r) => ({
      cds: r.cds as string,
      name: r.name as string,
      district: r.district as string,
      city: r.city as string,
      state: (r.state as StateCode | undefined) ?? "CA",
    }));
}
