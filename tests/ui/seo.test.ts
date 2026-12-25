// Search engines and link previews: every page names one official address, robots.txt points to the sitemap, and the
// sitemap holds only real, public pages. The same tags on the built pages: tests/ui/e2e/seo.spec.ts.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/local", () => ({ default: ({ variable }: { variable: string }) => ({ variable }) }));

import { getRedirectUrl, unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import robots from "@/app/robots";
import { GET as getIndex } from "@/app/sitemap.xml/route";
import { generateStaticParams, GET as getPart } from "@/app/sitemaps/[part]/route";
import { shellMetadata } from "@/components/site-shell";
import nextConfig from "@/next.config";
import { loadDistrictSchools, loadRule, loadSchool, loadSchools } from "@/lib/ui/data";
import { findDistrict, isChamber, loadIlLegislative } from "@/lib/ui/il-legislative";
import { publishedFamilies } from "@/lib/ui/published-families";
import { MAX_PER_PART, publicPaths, sitemapPartXml, sitemapParts } from "@/lib/ui/sitemap";
import { loadStateDistrictSchools, loadStateSchools } from "@/lib/ui/state-data";
import { DISTRICT_ID, OTHER_STATES, SCHOOL_ID } from "@/lib/ui/states";

const LIVE = "https://getbythebook.vercel.app";
const paths = publicPaths();
const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const part = (name: string) => getPart(new Request(LIVE), { params: Promise.resolve({ part: name }) });

/** About ten of them, from the first to the last. */
const spread = (ids: string[]) => ids.filter((_, i) => i % Math.ceil(ids.length / 10) === 0);

/** "/data/codebook" for every page file without an id in its address. */
function fixedPages(dir: string, at = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return entry.name.startsWith("[") ? [] : fixedPages(path.join(dir, entry.name), `${at}/${entry.name}`);
    return entry.name === "page.tsx" ? [at || "/"] : [];
  });
}

describe("tags every page shares", () => {
  it.each(["en", "es"] as const)("%s: official address on the live site, title, description, share tags", (lang) => {
    const meta = shellMetadata(lang);
    expect(String(meta.alternates?.canonical)).toBe(`${LIVE}/`);
    expect(meta.title).toMatchObject({ default: "By the Book" });
    expect(meta.description).toBeTruthy();
    expect(meta.openGraph).toMatchObject({ type: "website", siteName: "By the Book", url: "./" });
  });

  it("no page replaces them by setting its own alternates or openGraph", () => {
    const files = readdirSync("app", { recursive: true, encoding: "utf8" }).filter((f) => /(page|not-found)\.tsx$/.test(f));
    expect(files.length).toBeGreaterThan(50);
    const own = files.filter((f) => /\b(alternates(?!: officialAddress\()|openGraph)\s*:/.test(readFileSync(path.join("app", f), "utf8")));
    expect(own).toEqual([]);
  });
});

describe("robots.txt", () => {
  it("names the sitemap and lists no path", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", allow: "/" }, sitemap: `${LIVE}/sitemap.xml` });
  });
});

describe("sitemap", () => {
  it("has every fixed page in both languages, and none that only sends people on or asks not to be indexed", () => {
    const skipped = ["/ca", "/story"];
    const want = fixedPages("app/(en)").filter((p) => !skipped.includes(p));
    expect(want).toContain("/privacy");
    for (const p of want) expect(paths).toEqual(expect.arrayContaining([p, p === "/" ? "/es" : `/es${p}`]));
    for (const p of [...skipped, "/accuracy"]) expect(paths).not.toContain(p);
  });

  it("lists only schools, districts, laws and sentence families that have a page, each once", () => {
    expect(new Set(paths).size).toBe(paths.length);
    const ids = (pattern: RegExp) => paths.flatMap((p) => pattern.exec(p)?.[1] ?? []).map(decodeURIComponent);
    const schools = ids(/^\/school\/(.+)$/);
    expect(schools.length).toBeGreaterThan(1000);
    // The page's own loader reads the whole school list for each id, so it answers for a few; the list itself, for all.
    const listed = loadSchools();
    const real = new Set(listed.map((s) => s.cds));
    expect(schools.filter((id) => !real.has(id))).toEqual([]);
    expect(spread(schools).filter((id) => !loadSchool(id))).toEqual([]);
    expect(ids(/^\/rule\/(.+)$/).filter((id) => !loadRule(id))).toEqual([]);
    const districts = ids(/^\/district\/(.+)$/);
    const codes = new Set(listed.map((s) => s.districtCds.slice(0, 7)));
    expect(districts.filter((id) => !codes.has(id))).toEqual([]);
    expect(spread(districts).filter((id) => loadDistrictSchools(id).length === 0)).toEqual([]);
    const families = ids(/^\/family\/(.+)$/);
    expect(families.length).toBeGreaterThan(0);
    const published = publishedFamilies();
    expect(families.filter((id) => !published.has(id))).toEqual([]);
    const legislative = paths.flatMap((p) => /^\/il\/legislative\/([^/]+)\/(.+)$/.exec(p)?.slice(1) ?? []);
    const file = loadIlLegislative();
    expect(legislative.length).toBe(2 * (118 + 59));
    for (let i = 0; i < legislative.length; i += 2) {
      const [chamber, district] = legislative.slice(i, i + 2);
      expect(file && isChamber(chamber) && findDistrict(file, chamber, district)).toBeTruthy();
    }
    for (const code of OTHER_STATES) {
      const at = `^/${code.toLowerCase()}`;
      const realSchools = new Set(loadStateSchools(code).map((s) => s.cds));
      const realDistricts = new Set(loadStateSchools(code).map((s) => s.districtCds));
      const stateDistricts = ids(new RegExp(`${at}/district/(.+)$`));
      expect(ids(new RegExp(`${at}/school/(.+)$`)).filter((id) => !SCHOOL_ID[code].test(id) || !realSchools.has(id))).toEqual([]);
      expect(stateDistricts.filter((id) => !DISTRICT_ID[code].test(id) || !realDistricts.has(id))).toEqual([]);
      expect(spread(stateDistricts).filter((id) => loadStateDistrictSchools(code, id).length === 0)).toEqual([]);
    }
  }, 30_000);

  it("splits into parts of at most 45,000 that the list names, and the parts hold every page", async () => {
    expect(MAX_PER_PART).toBeLessThanOrEqual(45_000);
    expect(sitemapParts(["a", "b", "c"], 2)).toEqual([["a", "b"], ["c"]]);
    const names = generateStaticParams().map((p) => p.part);
    expect(locs(await getIndex().text())).toEqual(names.map((name) => `${LIVE}/sitemaps/${name}`));
    const pages = (await Promise.all(names.map(async (name) => locs(await (await part(name)).text())))).flat();
    expect(pages.length).toBe(paths.length);
    expect(pages.every((url) => url.startsWith(`${LIVE}/`) && !url.includes("?"))).toBe(true);
  });

  it("builds the list once, so made-up part numbers can't keep the server busy", () => {
    expect(publicPaths()).toBe(paths);
  });

  it("answers 404 for a part that doesn't exist, and escapes odd characters", async () => {
    for (const name of ["0.xml", "9999.xml", "1", "x.xml"]) expect((await part(name)).status).toBe(404);
    expect(sitemapPartXml(["/a&b"])).toContain("/a&amp;b</loc>");
  });
});

describe("the 14-digit form of a district address", () => {
  const ask = (from: string) => unstable_getResponseFromNextConfig({ url: LIVE + from, nextConfig });
  it.each([["/district/04614990000000", "/district/0461499"], ["/es/district/04614990000000", "/es/district/0461499"]])("%s moves for good to %s", async (from, to) => {
    const answer = await ask(from);
    expect(answer.status).toBe(308);
    expect(getRedirectUrl(answer)).toBe(LIVE + to);
  });
  it.each(["/district/0461499", "/district/04614990000001", "/school/04614990000000", "/il/district/04614990000000"])("%s stays where it is", async (from) => {
    expect(getRedirectUrl(await ask(from))).toBeNull();
  });
});
