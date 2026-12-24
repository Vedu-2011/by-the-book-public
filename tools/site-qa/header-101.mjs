// Header check (job 101): the EN / ES switch and the nav links on pages built ahead of time AND pages rendered on
// first visit, at 375 and 1440, EN + ES. Checks status, console errors, the switch's two links point to this same page,
// the right nav link is marked current, and clicking the other language keeps your place. Screenshots to the out dir.
// Usage: node tools/site-qa/header-101.mjs <out dir> <base> <prebuilt school> <fresh school> <fresh district> [<fresh school 2>]
import { chromium } from "playwright";

const [out, base, built, fresh, freshDistrict, fresh2] = process.argv.slice(2);
const PAGES = [
  ["home", "/", "/"],
  ["check", "/check", "/check"],
  ["school-built", `/school/${built}`, "/"],
  ["school-fresh", `/school/${fresh}`, "/"],
  ["district-fresh", `/district/${freshDistrict}`, "/"],
];
const rows = [];
const b = await chromium.launch();
for (const lang of ["", "/es"]) {
  for (const [name, path, current] of PAGES) {
    for (const w of [375, 1440]) {
      const pagePath = lang ? (path === "/" ? "/es" : `/es${path}`) : path;
      const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
      const p = await ctx.newPage();
      const errors = [];
      p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 140)));
      p.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 140)}`));
      const res = await p.goto(base + pagePath, { waitUntil: "networkidle", timeout: 60000 }).catch((e) => ({ status: () => `ERR ${e.message.slice(0, 60)}` }));
      const status = res.status();
      const sw = await p.$$eval('header [role="group"] a', (as) => as.map((a) => a.getAttribute("href")));
      const enPath = pagePath.replace(/^\/es(?=\/|$)/, "") || "/";
      const esPath = enPath === "/" ? "/es" : `/es${enPath}`;
      const switchOk = sw.length === 2 && sw[0] === enPath && sw[1] === esPath;
      const cur = await p.$$eval('header nav a[aria-current="page"]', (as) => as.map((a) => a.getAttribute("href")));
      const wantCur = lang ? (current === "/" ? "/es" : `/es${current}`) : current;
      const navOk = cur.length === 1 && cur[0] === wantCur;
      await p.screenshot({ path: `${out}/${lang ? "es" : "en"}-${w}-${name}.png` });
      let clickOk = "-";
      if (name.endsWith("fresh") && w === 1440) {
        await p.click(`header [role="group"] a[hreflang="${lang ? "en" : "es"}"]`);
        await p.waitForLoadState("networkidle");
        const landed = new URL(p.url()).pathname;
        clickOk = landed === (lang ? enPath : esPath) ? "PASS" : `FAIL ${landed}`;
      }
      rows.push({ page: pagePath, w, status, switchOk, navOk, clickOk, errors: errors.join(" | ") || "-" });
      await ctx.close();
    }
  }
}
if (fresh2) {
  // A brand-new page opened straight in Spanish at 375 (nothing cached yet), then the made-up id.
  for (const path of [`/es/school/${fresh2}`, "/school/99999999999999", "/es/school/00000000000000"]) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 900 } });
    const p = await ctx.newPage();
    const res = await p.goto(base + path, { waitUntil: "networkidle", timeout: 60000 });
    const title = await p.title();
    rows.push({ page: path, w: 375, status: res.status(), switchOk: "-", navOk: "-", clickOk: "-", errors: title });
    await ctx.close();
  }
}
await b.close();
console.table(rows);
