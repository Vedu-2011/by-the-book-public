// No network: every page below is made up and served by a fake fetcher.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PoliteClient, isPrivateAddress, looksLikeBotCheck, type Fetcher } from "@/pipeline/lib/http";
import { isAllowed, parseRobots } from "@/pipeline/lib/robots";
import { siteKey } from "@/pipeline/lib/site";
import { crawlSite } from "@/pipeline/find/crawl";
import { buildTargets } from "@/pipeline/find/targets";
import { extractLinks, parseSitemap } from "@/pipeline/find/html";
import { canonicalUrl, currentSchoolStartYear, kindOf, scoreLink, yearsMentioned } from "@/pipeline/find/score";

const tmpDirs: string[] = [];
function tmpCache(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "btb-find-"));
  tmpDirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

type Page = { status?: number; type?: string; body?: string; location?: string };
function fakeSite(pages: Record<string, Page>): { fetcher: Fetcher; calls: string[] } {
  const calls: string[] = [];
  const fetcher: Fetcher = async (url) => {
    calls.push(url);
    const p = pages[url];
    if (!p) return new Response("not found", { status: 404, headers: { "content-type": "text/html" } });
    const headers: Record<string, string> = { "content-type": p.type ?? "text/html" };
    if (p.location) headers.location = p.location;
    return new Response(p.body ?? "", { status: p.status ?? 200, headers });
  };
  return { fetcher, calls };
}

describe("robots.txt", () => {
  const rules = parseRobots(
    ["User-agent: *", "Disallow: /private", "Allow: /private/public", "Disallow: /*.pdf$", "Sitemap: https://a.example.org/sm.xml"].join("\n"),
  );
  it("longest match wins, wildcards and $ work", () => {
    expect(isAllowed(rules, "/")).toBe(true);
    expect(isAllowed(rules, "/private/x")).toBe(false);
    expect(isAllowed(rules, "/private/public/y")).toBe(true);
    expect(isAllowed(rules, "/files/handbook.pdf")).toBe(false);
    expect(isAllowed(rules, "/files/handbook.pdf?x=1")).toBe(true);
    expect(rules.sitemaps).toEqual(["https://a.example.org/sm.xml"]);
  });
  it("a group naming our bot wins over *", () => {
    const r = parseRobots("User-agent: *\nDisallow: /\n\nUser-agent: ByTheBookBot\nDisallow: /nope\n");
    expect(isAllowed(r, "/handbook")).toBe(true);
    expect(isAllowed(r, "/nope")).toBe(false);
  });
});

describe("site keys", () => {
  it("groups subdomains, handles k12.ca.us", () => {
    expect(siteKey("brown.madeup-district.org")).toBe("madeup-district.org");
    expect(siteKey("www.madeup.k12.ca.us")).toBe("madeup.k12.ca.us");
    expect(siteKey("school.madeup.k12.ca.us")).toBe("madeup.k12.ca.us");
  });
});

describe("scoring", () => {
  const y = 2026;
  it("finds school years", () => {
    expect(yearsMentioned("2025-26 handbook")).toEqual([2025]);
    expect(yearsMentioned("2025–2026")).toEqual([2025]);
    expect(yearsMentioned("call 2025-1234")).toEqual([]);
    expect(yearsMentioned("parenthandbook2018-19.pdf")).toEqual([2018]);
    expect(yearsMentioned("familyhandbook26_27.pdf")).toEqual([2026]);
    expect(yearsMentioned("26.27 handbook")).toEqual([2026]);
    expect(yearsMentioned("grades 12-13 or 3-4")).toEqual([]);
  });
  it("ranks a current parent handbook PDF above a staff handbook", () => {
    const good = scoreLink("https://s.example.org/files/2026-27-Parent-Student-Handbook.pdf", "Parent Handbook", y);
    const staff = scoreLink("https://s.example.org/files/staff-handbook.pdf", "Staff Handbook", y);
    expect(good.score).toBeGreaterThanOrEqual(9);
    expect(good.reasons.join(" ")).toMatch(/handbook words/);
    expect(staff.score).toBeLessThan(good.score - 4);
  });
  it("Spanish handbook names count", () => {
    expect(scoreLink("https://s.example.org/manual.pdf", "Manual de padres", y).score).toBeGreaterThanOrEqual(5);
  });
  it("knows document kinds", () => {
    expect(kindOf("https://docs.google.com/document/d/abc/edit")).toBe("gdoc");
    expect(kindOf("https://drive.google.com/file/d/abc/view")).toBe("gdrive");
    expect(kindOf("https://s.example.org/a.PDF")).toBe("pdf");
    expect(kindOf("https://s.example.org/a.docx")).toBe("docx");
    expect(kindOf("https://s.example.org/page")).toBeNull();
  });
  it("one spelling per Google file", () => {
    const want = "https://drive.google.com/file/d/AbCdEfGhIjK123/view";
    expect(canonicalUrl("https://drive.google.com/file/d/AbCdEfGhIjK123/view?usp=sharing")).toBe(want);
    expect(canonicalUrl("https://drive.google.com/uc?export=download&id=AbCdEfGhIjK123")).toBe(want);
    expect(canonicalUrl("https://docs.google.com/document/d/AbCdEfGhIjK123/edit?tab=t.0")).toBe(
      "https://docs.google.com/document/d/AbCdEfGhIjK123/edit",
    );
  });
  it("school year flips in July", () => {
    expect(currentSchoolStartYear(new Date("2026-11-25"))).toBe(2026);
    expect(currentSchoolStartYear(new Date("2026-03-01"))).toBe(2025);
  });
});

describe("html helpers", () => {
  it("extracts links with text, skips mailto and scripts", () => {
    const html = `<script>var a='<a href="/x">x</a>'</script><a href="/h.pdf">Family <b>Handbook</b></a>
      <a href="mailto:x@example.org">mail</a><a href='doc.pdf' title="Code of Conduct"><img src=i.png></a>`;
    expect(extractLinks(html, "https://s.example.org/parents/")).toEqual([
      { url: "https://s.example.org/h.pdf", text: "Family Handbook" },
      { url: "https://s.example.org/parents/doc.pdf", text: "Code of Conduct" },
    ]);
  });
  it("reads sitemaps", () => {
    expect(parseSitemap("<urlset><url><loc>https://s.example.org/a</loc></url></urlset>")).toEqual({
      urls: ["https://s.example.org/a"],
      isIndex: false,
    });
  });
  it("spots bot-check pages", () => {
    expect(looksLikeBotCheck(403, "text/html", Buffer.from("<title>Just a moment...</title>"))).toBe(true);
    expect(looksLikeBotCheck(200, "text/html", Buffer.from("<p>recaptcha on our contact form</p>"))).toBe(false);
  });
});

describe("polite client", () => {
  it("caches: the second get makes no network request", async () => {
    const { fetcher, calls } = fakeSite({ "https://s.example.org/": { body: "<p>hi</p>" } });
    const dir = tmpCache();
    const a = new PoliteClient({ cacheDir: dir, fetcher, minIntervalMs: 0 });
    expect((await a.get("https://s.example.org/")).ok).toBe(true);
    const n = calls.length;
    const b = new PoliteClient({ cacheDir: dir, fetcher, minIntervalMs: 0 });
    expect((await b.get("https://s.example.org/")).ok).toBe(true);
    expect(calls.length).toBe(n);
  });
  it("obeys robots.txt and never fetches a disallowed page", async () => {
    const { fetcher, calls } = fakeSite({
      "https://s.example.org/robots.txt": { type: "text/plain", body: "User-agent: *\nDisallow: /secret" },
      "https://s.example.org/secret/h.pdf": { type: "application/pdf", body: "%PDF" },
    });
    const c = new PoliteClient({ cacheDir: tmpCache(), fetcher, minIntervalMs: 0 });
    const r = await c.get("https://s.example.org/secret/h.pdf");
    expect(r).toMatchObject({ ok: false, reason: "robots" });
    expect(calls).not.toContain("https://s.example.org/secret/h.pdf");
  });
  it("follows redirects and checks each hop", async () => {
    const { fetcher } = fakeSite({
      "https://s.example.org/old": { status: 301, location: "/new" },
      "https://s.example.org/new": { body: "<p>new</p>" },
    });
    const c = new PoliteClient({ cacheDir: tmpCache(), fetcher, minIntervalMs: 0 });
    expect(await c.get("https://s.example.org/old")).toMatchObject({ ok: true, url: "https://s.example.org/new" });
  });
  it("follows a robots.txt redirect and obeys the rules it lands on", async () => {
    const { fetcher, calls } = fakeSite({
      "http://s.example.org/robots.txt": { status: 301, location: "https://s.example.org/robots.txt" },
      "https://s.example.org/robots.txt": { type: "text/plain", body: "User-agent: *\nDisallow: /secret" },
    });
    const c = new PoliteClient({ cacheDir: tmpCache(), fetcher, minIntervalMs: 0 });
    expect(await c.get("http://s.example.org/secret/x.pdf")).toMatchObject({ ok: false, reason: "robots" });
    expect(calls).not.toContain("http://s.example.org/secret/x.pdf");
  });
  it("refuses redirects to this computer or a private network", async () => {
    const { fetcher, calls } = fakeSite({
      "https://s.example.org/go": { status: 302, location: "http://127.0.0.1:3010/" },
      "https://s.example.org/go2": { status: 302, location: "http://localhost/admin" },
    });
    const c = new PoliteClient({ cacheDir: tmpCache(), fetcher, minIntervalMs: 0 });
    expect(await c.get("https://s.example.org/go")).toMatchObject({ ok: false, reason: "bad_url" });
    expect(await c.get("https://s.example.org/go2")).toMatchObject({ ok: false, reason: "bad_url" });
    expect(calls.some((u) => u.includes("127.0.0.1") || u.includes("localhost"))).toBe(false);
    const r2 = fakeSite({ "https://t.example.net/robots.txt": { status: 301, location: "http://192.168.1.1/robots.txt" } });
    const c2 = new PoliteClient({ cacheDir: tmpCache(), fetcher: r2.fetcher, minIntervalMs: 0 });
    expect(await c2.get("https://t.example.net/page")).toMatchObject({ ok: false });
    expect(r2.calls.some((u) => u.includes("192.168"))).toBe(false);
    expect(isPrivateAddress("192.168.1.5")).toBe(true);
    expect(isPrivateAddress("::ffff:10.0.0.1")).toBe(true);
    expect(isPrivateAddress("93.184.216.34")).toBe(false);
  });
  it("marks 403 as blocked and a 5xx robots.txt as unreachable", async () => {
    const { fetcher } = fakeSite({
      "https://s.example.org/": { status: 403, body: "no" },
      "https://t.example.net/robots.txt": { status: 503 },
    });
    const c = new PoliteClient({ cacheDir: tmpCache(), fetcher, minIntervalMs: 0 });
    expect(await c.get("https://s.example.org/")).toMatchObject({ ok: false, reason: "blocked" });
    expect(await c.get("https://t.example.net/")).toMatchObject({ ok: false, reason: "network" });
  });
  it("waits between requests to the same site", async () => {
    const { fetcher } = fakeSite({});
    const c = new PoliteClient({ cacheDir: tmpCache(), fetcher, minIntervalMs: 60 });
    const t0 = Date.now();
    await c.get("https://s.example.org/a"); // robots + page = 2 requests
    await c.get("https://s.example.org/b"); // 1 more
    expect(Date.now() - t0).toBeGreaterThanOrEqual(110);
  });
});

describe("crawlSite on a made-up school site", () => {
  const S = "https://maple.example.org";
  const pages: Record<string, Page> = {
    [`${S}/robots.txt`]: { type: "text/plain", body: "User-agent: *\nDisallow: /admin\n" },
    [`${S}/`]: {
      body: `<title>Maple Test Elementary</title><nav><a href="/parents">Parents</a> <a href="/sports">Sports</a>
        <a href="/admin/handbook.pdf">Handbook (admin)</a> <a href="/staff/staff-handbook.pdf">Staff Handbook</a></nav>`,
    },
    [`${S}/sitemap.xml`]: {
      type: "application/xml",
      body: `<urlset><url><loc>${S}/files/2026-27-family-handbook.pdf</loc></url><url><loc>${S}/news/1</loc></url></urlset>`,
    },
    [`${S}/parents`]: {
      body: `<a href="/files/2026-27-family-handbook.pdf">2026-27 Family Handbook</a>
        <a href="https://docs.google.com/document/d/FAKEID/edit">Código de conducta / Code of Conduct</a>
        <a href="/rules">Rights and Responsibilities</a> <a href="/rules?l=es">Rights and Responsibilities (es)</a>
        <a href="https://drive.google.com/file/d/FAKEDRIVE123/view?usp=sharing">Code of Conduct</a>
        <a href="https://drive.google.com/file/d/FAKEDRIVE123/view">Code of Conduct</a> <a href="/lunch-menu.pdf">Lunch menu</a>`,
    },
    [`${S}/rules?l=es`]: { body: `<title>Rights and Responsibilities</title><main>${"Sea seguro. ".repeat(500)}</main>` },
    [`${S}/rules`]: { body: `<title>Rights and Responsibilities</title><main>${"Students will be safe. ".repeat(300)}</main>` },
  };

  it("finds the handbook, the Google Doc and the long rules page; skips staff, menus and robots-blocked files", async () => {
    const { fetcher, calls } = fakeSite(pages);
    const c = new PoliteClient({ cacheDir: tmpCache(), fetcher, minIntervalMs: 0 });
    const r = await crawlSite(`${S}/`, c, new Date("2026-11-25T12:00:00Z"), 2026);
    expect(r.status).toBe("ok");
    const urls = r.candidates.map((x) => x.url);
    expect(urls[0]).toBe(`${S}/files/2026-27-family-handbook.pdf`);
    expect(urls).toContain("https://docs.google.com/document/d/FAKEID/edit");
    expect(urls).toContain(`${S}/rules`);
    expect(urls.filter((u) => u.includes("/rules"))).toHaveLength(1); // query variant is the same page
    expect(urls.filter((u) => u.includes("FAKEDRIVE123"))).toEqual(["https://drive.google.com/file/d/FAKEDRIVE123/view"]);
    expect(calls).not.toContain(`${S}/rules?l=es`); // same page, not visited twice
    expect(urls).not.toContain(`${S}/staff/staff-handbook.pdf`);
    expect(urls).not.toContain(`${S}/lunch-menu.pdf`);
    for (const x of r.candidates) expect(x.reasons.length).toBeGreaterThan(0);
    expect(calls).not.toContain(`${S}/sports`); // not handbook- or parent-looking
    expect(calls.some((u) => u.includes("docs.google.com"))).toBe(false); // off-site: recorded, not crawled
  });

  it("reports a blocked site", async () => {
    const { fetcher } = fakeSite({ [`${S}/`]: { status: 403, body: "<title>Attention Required</title> captcha" } });
    const c = new PoliteClient({ cacheDir: tmpCache(), fetcher, minIntervalMs: 0 });
    const r = await crawlSite(`${S}/`, c, new Date(), 2026);
    expect(r).toMatchObject({ status: "blocked", candidates: [], pagesVisited: 0 });
  });
});

describe("crawl targets", () => {
  const base = {
    district: "Madeup Unified", districtCds: "99000010000000", county: "Madeup", city: "Faketown",
    gradeLow: "K", gradeHigh: "5", lat: null, lng: null,
  };
  const districts = [{ cds: "99000010000000", name: "Madeup Unified", county: "Madeup", website: "https://d.example.org/" }];
  it("one district crawl; own targets for schools with their own site and for charters sharing the district site", () => {
    const targets = buildTargets(
      [
        { ...base, cds: "99000010000001", name: "A", charter: false, website: "https://d.example.org" },
        { ...base, cds: "99000010000002", name: "B", charter: true, website: "https://d.example.org/" },
        { ...base, cds: "99000010000003", name: "C", charter: false, website: "https://c.example.org/" },
      ],
      districts,
    );
    expect(targets.map((t) => [t.scope, t.url, t.cds])).toEqual([
      ["school", "https://c.example.org/", ["99000010000003"]],
      ["district", "https://d.example.org/", []],
      ["school", "https://d.example.org/", ["99000010000002"]],
    ]);
  });
});

describe("two districts with the same website", () => {
  it("each keeps its own district target", () => {
    const base = { name: "X", district: "D", county: "Madeup", city: "Faketown", gradeLow: "K", gradeHigh: "5",
      charter: false, website: null, lat: null, lng: null };
    const targets = buildTargets(
      [
        { ...base, cds: "99000010000001", districtCds: "99000010000000" },
        { ...base, cds: "99000020000001", districtCds: "99000020000000" },
      ],
      [
        { cds: "99000010000000", name: "County office", county: "Madeup", website: "https://shared.example.org/" },
        { cds: "99000020000000", name: "City district", county: "Madeup", website: "https://shared.example.org/" },
      ],
    );
    expect(targets.map((t) => t.districtCds)).toEqual(["99000010000000", "99000020000000"]);
  });
});
