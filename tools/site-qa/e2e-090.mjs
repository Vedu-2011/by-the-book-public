// Judge-path QA (job 090): every page a judge opens, at 375 and 1440, on a local `next start`.
// Checks: HTTP status, console errors, sideways scroll, axe color-contrast, a visible keyboard focus ring,
// every download link on /data and /research, the extension zip. Screenshots go to the out dir.
// Usage: node tools/site-qa/e2e-090.mjs <out dir> [base, default http://localhost:3013]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

const out = process.argv[2];
const base = process.argv[3] ?? "http://localhost:3013";
const PAGES = ["/", "/check", "/judges", "/data", "/data/codebook", "/research", "/no-such-page-qa"];
const WIDTHS = [375, 1440];
const TAB_PRESSES = 4;
const rows = [];
const downloads = new Map();

const b = await chromium.launch();
for (const lang of ["", "/es"]) {
  for (const path of PAGES) {
    const url = `${base}${lang}${path === "/" && lang ? "" : path}`;
    for (const w of WIDTHS) {
      const pc = await b.newContext({ viewport: { width: w, height: 900 } });
      const p = await pc.newPage();
      const errors = [];
      // On the made-up route the page itself answers 404 on purpose; the browser logs that one line.
      p.on("console", (m) => { if (m.type() === "error" && !(path.includes("no-such-page") && m.text().includes("status of 404"))) errors.push(m.text().slice(0, 160)); });
      p.on("pageerror", (e) => errors.push(`pageerror: ${e.message.slice(0, 160)}`));
      const res = await p.goto(url, { waitUntil: "networkidle", timeout: 45000 }).catch((e) => ({ status: () => `ERR ${e.message.slice(0, 60)}` }));
      await p.waitForTimeout(800);
      const status = res.status();
      const sideways = await p.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        return document.documentElement.scrollWidth > vw + 1 ? `${document.documentElement.scrollWidth}>${vw}` : null;
      });
      const axe = await new AxeBuilder({ page: p }).withRules(["color-contrast"]).analyze().catch((e) => ({ violations: [{ id: "axe-error", nodes: [{ target: [e.message.slice(0, 80)] }] }] }));
      const contrast = axe.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(" ")} ${n.any?.[0]?.message?.slice(0, 90) ?? ""}`));
      // Keyboard: Tab a few times; every focused element must show an outline or a ring.
      const focus = [];
      for (let i = 0; i < TAB_PRESSES; i++) {
        await p.keyboard.press("Tab");
        focus.push(await p.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return "body";
          const s = getComputedStyle(el);
          const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
          return `${el.tagName.toLowerCase()}:${ring ? "ring" : "NO-RING"}`;
        }));
      }
      if (w === 1440 && /\/(data|research)$/.test(path)) {
        for (const href of await p.$$eval("a[href]", (as) => as.map((a) => a.href))) {
          if (/\/(data|research)\/files\/|\.(csv|zip|parquet|json|md|cff|txt)$/i.test(new URL(href).pathname) && href.startsWith(base)) downloads.set(href, null);
        }
      }
      if (w === 1440) for (const href of await p.$$eval("a[href*='extension']", (as) => as.map((a) => a.href))) if (/\.zip$/.test(href)) downloads.set(href, null);
      const name = `${(lang || "/en").slice(1)}${path === "/" ? "-home" : path.replaceAll("/", "-")}-${w}`;
      await p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 55, fullPage: false });
      rows.push({ url: url.replace(base, ""), w, status, errors, sideways, contrast, focus });
      await pc.close();
    }
  }
}
// Downloads: each must answer 200 with a body.
const ctx = await b.newContext();
for (const href of downloads.keys()) {
  const r = await ctx.request.get(href, { timeout: 60000 });
  const body = await r.body();
  let first = "";
  if (/\.csv$/.test(href)) first = body.subarray(0, 400).toString().split("\n").slice(0, 2).join(" ⏎ ");
  downloads.set(href, { status: r.status(), bytes: body.length, type: r.headers()["content-type"], first });
}
await b.close();
writeFileSync(`${out}/e2e-090.json`, JSON.stringify({ rows, downloads: Object.fromEntries(downloads) }, null, 1));
let bad = 0;
for (const r of rows) {
  const expected = r.url.includes("no-such-page") ? 404 : 200;
  const ok = r.status === expected && !r.errors.length && !r.sideways && !r.contrast.length && !r.focus.some((f) => f.includes("NO-RING"));
  if (!ok) bad++;
  console.log(ok ? "PASS" : "FAIL", r.url, r.w, r.status, r.errors.length ? `console:${r.errors.length} ${r.errors[0]}` : "", r.sideways ? `sideways:${r.sideways}` : "", r.contrast.length ? `contrast:${r.contrast.length} ${r.contrast[0]}` : "", r.focus.join(","));
}
for (const [href, d] of downloads) {
  const ok = d.status === 200 && d.bytes > 0;
  if (!ok) bad++;
  console.log(ok ? "PASS" : "FAIL", "download", href.replace(base, ""), d.status, d.bytes, d.first ? `| ${d.first.slice(0, 160)}` : "");
}
process.exit(bad ? 1 : 0);
