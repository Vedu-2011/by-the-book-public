// On the built site, for one page of every kind in both languages: one official address without the "?…" part, title,
// description and share tags; no axe problem at all; no link inside the site that leads nowhere.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { liveCases } from "./live-data";

const LIVE = "https://getbythebook.vercel.app";
const KINDS = [
  "/", "/ask", "/check", "/data", "/data/codebook", "/explore", "/fixed", "/how-we-check", "/il", "/judges", "/map",
  "/method", "/mn", "/ok", "/privacy", "/research", "/repealed", "/story", "/rule/recess-punishment",
  `/school/${liveCases.clear.school.cds}`, `/school/${liveCases.noHandbook.school.cds}`, `/district/${liveCases.district.code}`,
  "/il/legislative/house/1",
];
/** Kinds whose ids come from the sitemap: the first page of each. */
const LISTED = ["/family/", "/il/school/", "/il/district/", "/mn/school/", "/mn/district/", "/ok/school/", "/ok/district/"];
const inSpanish = (path: string) => (path === "/" ? "/es" : `/es${path}`);

let listed: Set<string>;
let pages: string[];
test.beforeAll(async ({ request }) => {
  const locs = async (path: string) =>
    [...(await (await request.get(path)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(LIVE, "") || "/");
  listed = new Set((await Promise.all((await locs("/sitemap.xml")).map(locs))).flat());
  const english = [...KINDS, ...LISTED.map((start) => [...listed].find((p) => p.startsWith(start))!)];
  pages = english.flatMap((p) => [p, inSpanish(p)]);
});

test("robots.txt names the sitemap", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain(`Sitemap: ${LIVE}/sitemap.xml`);
  expect(listed.size).toBeGreaterThan(20_000);
});

test("every kind of page has its own official address, title, description and share tags", async ({ request }) => {
  for (const path of pages) {
    const html = await (await request.get(`${path}?utm_source=x&example=1`)).text();
    const head = (pattern: RegExp) => [...html.matchAll(pattern)].map((m) => m[1]);
    const address = path === "/" ? LIVE : LIVE + path;
    expect(head(/<link rel="canonical" href="([^"]*)"/g), path).toEqual([address]);
    expect(head(/<meta property="og:url" content="([^"]*)"/g), path).toEqual([address]);
    expect(head(/<title>([^<]+)<\/title>/g), path).toHaveLength(1);
    for (const tag of [/<meta name="description" content="([^"]+)"/g, /<meta property="og:title" content="([^"]+)"/g, /<meta property="og:description" content="([^"]+)"/g, /<meta property="og:image" content="(https:[^"]+)"/g]) {
      expect(head(tag), `${path} ${tag}`).toHaveLength(1);
    }
  }
});

test("a second spelling of an address names the official one", async ({ request }) => {
  const code = liveCases.district.code;
  for (const [asked, official] of [["/il/legislative/house/01", "/il/legislative/house/1"], [`/district/${code}0000000`, `/district/${code}`]]) {
    for (const [from, to] of [[asked, official], [inSpanish(asked), inSpanish(official)]]) {
      expect(await (await request.get(from)).text(), from).toContain(`<link rel="canonical" href="${LIVE}${to}"`);
    }
  }
});

test("the 14-digit district address says where it moved, on every visit", async ({ request }) => {
  for (const base of ["/district", "/es/district"]) {
    for (let visit = 1; visit <= 3; visit++) {
      const answer = await request.get(`${base}/${liveCases.district.code}0000000`, { maxRedirects: 0 });
      expect([answer.status(), answer.headers().location], `visit ${visit}`).toEqual([308, `${base}/${liveCases.district.code}`]);
    }
  }
});

test("no link inside the site is broken", async ({ request }) => {
  const from = new Map<string, string>();
  for (const path of pages) {
    const html = await (await request.get(path)).text();
    for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="(\/[^"#]*)/g)) from.set(href.replace(/&amp;/g, "&"), path);
  }
  expect(from.size).toBeGreaterThan(100);
  const broken: string[] = [];
  // A page the sitemap lists is real (tests/ui/seo.test.ts checks every id), so only the rest are asked for.
  for (const [href, page] of from) {
    if (listed.has(href)) continue;
    const answer = await request.get(href);
    if (!answer.ok() || /<meta name="robots" content="noindex"/.test(await answer.text()) !== /\/story$/.test(href)) broken.push(`${href} (on ${page})`);
  }
  expect(broken).toEqual([]);
});

const PARTS = 6;
for (let part = 0; part < PARTS; part++) {
  test(`axe finds nothing on any kind of page (part ${part + 1})`, async ({ page }) => {
    test.setTimeout(120_000);
    const found: string[] = [];
    for (const path of pages.filter((_, i) => i % PARTS === part)) {
      await page.goto(path, { waitUntil: "load" });
      const { violations } = await new AxeBuilder({ page }).analyze();
      found.push(...violations.map((v) => `${path} ${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`));
    }
    expect(found).toEqual([]);
  });
}
