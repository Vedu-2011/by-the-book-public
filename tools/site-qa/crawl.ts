// Site QA crawl: every top-level route, pages found by following links, and a seeded sample of school pages, on
// production and on `next`, in English and Spanish, at 1440px and 375px. One page at a time. $0 (no AI calls).
// Usage: npx tsx tools/site-qa/crawl.ts [--targets prod,next] [--fresh] [--skip-links]
//   `next` = a local `next start` of the next branch on port 3013 (SITE_QA_NEXT_BASE to change it).
// Results: tools/site-qa/out/<target>.visits.jsonl + links.jsonl (resumable), then docs/SITE-QA.md via report.ts.
import { appendFile, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { pageChecks, type PageCheckResult } from "./checks";
import { checkLinks, type LinkResult } from "./links";
import { writeReport } from "./report";
import {
  BANNED, LANGS, LEFTOVER, MAX_DISCOVERED_PAGES, MAX_SCREENSHOTS, NAV_TIMEOUT_MS, NOT_FOUND_ROUTE, SCHOOL_PATH,
  SCHOOLS_PER_STATE, SEED, SETTLE_MS, SKIP_PATH, TARGETS, TOP_ROUTES, VIEWPORTS, type Lang, type Target, type ViewportName,
} from "./config";

const ROOT = process.cwd();
export const OUT_DIR = join(ROOT, process.env.SITE_QA_OUT ?? "tools/site-qa/out");
export const SHOT_DIR = join(ROOT, process.env.SITE_QA_SHOTS ?? "docs/site-qa");

export type AxeIssue = { id: string; impact: string; help: string; nodes: number; example: string };
export type Visit = {
  target: Target["id"];
  lang: Lang;
  kind: "top" | "found" | "school";
  path: string;
  status: number | null;
  loadMs: number | null;
  consoleErrors: string[];
  failedRequests: string[];
  axe: Partial<Record<ViewportName, AxeIssue[]>>;
  checks: Partial<Record<ViewportName, Omit<PageCheckResult, "links">>>;
  links: string[];
  screenshots: string[];
  error: string | null;
};

/** mulberry32: the same seed always picks the same schools. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sample<T>(items: T[], count: number, seed: number): T[] {
  const random = seeded(seed);
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export const inLang = (lang: Lang, path: string): string => (lang === "en" ? path : path === "/" ? "/es" : `/es${path}`);

async function schoolPaths(): Promise<string[]> {
  const read = async (file: string) => JSON.parse(await readFile(join(ROOT, file), "utf8")) as { cds: string }[];
  const ca = sample(await read("public-data/live/schools.json"), SCHOOLS_PER_STATE, SEED).map((s) => `/school/${s.cds}`);
  const il = sample(await read("public-data/live/states/il/schools.json"), SCHOOLS_PER_STATE, SEED).map((s) => `/il/school/${s.cds}`);
  const more = await Promise.all(["mn", "ok"].map(async (state) => {
    const rows = await read(`public-data/live/states/${state}/schools.json`).catch(() => [] as { cds: string }[]);
    return sample(rows, SCHOOLS_PER_STATE, SEED).map((s) => `/${state}/school/${s.cds}`);
  }));
  return [...ca, ...il, ...more.flat()];
}

async function rulePaths(): Promise<string[]> {
  const dir = join(ROOT, "engine/cards");
  const names = (await readdir(dir)).filter((name) => name.endsWith(".json"));
  const cards = await Promise.all(names.map(async (name) => JSON.parse(await readFile(join(dir, name), "utf8")) as { id: string; status: string }));
  return cards.filter((card) => card.status === "on").map((card) => `/rule/${card.id}`).sort();
}

async function readJsonl<T>(path: string): Promise<T[]> {
  try { return (await readFile(path, "utf8")).split("\n").filter(Boolean).map((line) => JSON.parse(line) as T); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
}

const hasLayoutProblem = (c: Omit<PageCheckResult, "links"> | undefined) =>
  Boolean(c && (c.sideways || c.overlaps.length || c.clipped.length || c.banned.some((b) => !b.quoted)));

let shots = 0;
async function visit(page: Page, target: Target, lang: Lang, kind: Visit["kind"], path: string): Promise<Visit> {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  // The made-up address's own 404 is expected; the browser logs it as "Failed to load resource … 404".
  const expected404 = (text: string) => path.endsWith(NOT_FOUND_ROUTE) && /status of 404/.test(text);
  const onConsole = (msg: { type(): string; text(): string }) => { if (msg.type() === "error" && !expected404(msg.text())) consoleErrors.push(msg.text().slice(0, 200)); };
  const onPageError = (error: Error) => consoleErrors.push(`page error: ${error.message.slice(0, 200)}`);
  const onFailed = (req: { url(): string; failure(): { errorText: string } | null }) => {
    const text = req.failure()?.errorText ?? "failed";
    if (!/ERR_ABORTED/.test(text)) failedRequests.push(`${text} ${req.url().slice(0, 160)}`);
  };
  const onResponse = (res: { status(): number; url(): string; request(): { isNavigationRequest(): boolean } }) => {
    if (res.status() >= 400 && !(res.request().isNavigationRequest() && path.endsWith(NOT_FOUND_ROUTE))) failedRequests.push(`${res.status()} ${res.url().slice(0, 160)}`);
  };
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("requestfailed", onFailed);
  page.on("response", onResponse);
  const result: Visit = { target: target.id, lang, kind, path, status: null, loadMs: null, consoleErrors, failedRequests, axe: {}, checks: {}, links: [], screenshots: [], error: null };
  try {
    await page.setViewportSize({ width: VIEWPORTS[0].width, height: VIEWPORTS[0].height });
    const started = Date.now();
    const response = await page.goto(`${target.base}${path}`, { waitUntil: "load", timeout: NAV_TIMEOUT_MS });
    result.loadMs = Date.now() - started;
    result.status = response?.status() ?? null;
    await page.waitForLoadState("networkidle", { timeout: SETTLE_MS }).catch(() => undefined);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.waitForTimeout(400);
      const { links, ...checks } = await page.evaluate(pageChecks, { banned: BANNED.source, leftover: LEFTOVER.source, spanish: lang === "es" });
      if (viewport.name === "desktop") result.links = links;
      result.checks[viewport.name] = checks;
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      result.axe[viewport.name] = axe.violations.map((v) => ({ id: v.id, impact: v.impact ?? "unknown", help: v.help, nodes: v.nodes.length, example: (v.nodes[0]?.target ?? []).join(" ").slice(0, 120) }));
      if (shots < MAX_SCREENSHOTS && (hasLayoutProblem(checks) || (result.status ?? 0) >= 500)) {
        const file = `${target.id}-${lang}-${viewport.name}-${path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"}.jpg`;
        await page.screenshot({ path: join(SHOT_DIR, file), type: "jpeg", quality: 55 });
        result.screenshots.push(file);
        shots += 1;
      }
    }
  } catch (error) {
    result.error = (error instanceof Error ? error.message : String(error)).split("\n")[0].slice(0, 200);
  } finally {
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
    page.off("requestfailed", onFailed);
    page.off("response", onResponse);
  }
  return result;
}

/** Same-site page paths among a page's links, in the order found. */
function internalPaths(links: string[], base: string): string[] {
  const origin = new URL(base).origin;
  return links.flatMap((href) => {
    try {
      const url = new URL(href);
      return url.origin === origin && !SKIP_PATH.test(url.pathname) ? [url.pathname.replace(/\/$/, "") || "/"] : [];
    } catch { return []; }
  });
}

async function crawlTarget(target: Target, schools: string[], rules: string[]): Promise<void> {
  const file = join(OUT_DIR, `${target.id}.visits.jsonl`);
  const done = new Set((await readJsonl<Visit>(file)).map((v) => `${v.lang}|${v.path}`));
  const browser = await chromium.launch();
  // tsx keeps function names with a __name() helper that does not exist inside the page.
  const context = await browser.newContext();
  await context.addInitScript({ content: "window.__name = (f) => f;" });
  const page = await context.newPage();
  try {
    for (const lang of LANGS) {
      const queue: { kind: Visit["kind"]; path: string }[] = [...TOP_ROUTES, ...rules].map((p) => ({ kind: "top" as const, path: inLang(lang, p) }));
      const queued = new Set(queue.map((q) => q.path));
      let found = 0;
      for (let i = 0; i < queue.length; i += 1) {
        const { kind, path } = queue[i];
        let links: string[] = [];
        if (!done.has(`${lang}|${path}`)) {
          const result = await visit(page, target, lang, kind, path);
          await appendFile(file, `${JSON.stringify(result)}\n`);
          links = result.links;
          process.stdout.write(`[${target.id} ${lang}] ${result.status ?? "ERR"} ${result.loadMs ?? "-"}ms ${path}\n`);
        } else {
          links = (await readJsonl<Visit>(file)).find((v) => v.lang === lang && v.path === path)?.links ?? [];
        }
        // Follow links to pages we have not queued: same language, not school pages (those are sampled), up to a cap.
        for (const next of internalPaths(links, target.base)) {
          const sameLang = lang === "es" ? next === "/es" || next.startsWith("/es/") : !(next === "/es" || next.startsWith("/es/"));
          if (!sameLang || queued.has(next) || SCHOOL_PATH.test(next) || found >= MAX_DISCOVERED_PAGES) continue;
          queued.add(next);
          queue.push({ kind: "found", path: next });
          found += 1;
        }
      }
      for (const school of schools) {
        const path = inLang(lang, school);
        if (done.has(`${lang}|${path}`)) continue;
        const result = await visit(page, target, lang, "school", path);
        await appendFile(file, `${JSON.stringify(result)}\n`);
        process.stdout.write(`[${target.id} ${lang}] ${result.status ?? "ERR"} ${result.loadMs ?? "-"}ms ${path}\n`);
      }
    }
  } finally {
    await browser.close();
  }
}

/** Every unique link seen on any page, once. Links to our own pages are checked against the target that showed them. */
async function crawlLinks(targets: Target[]): Promise<void> {
  const file = join(OUT_DIR, "links.jsonl");
  const done = new Set((await readJsonl<LinkResult>(file)).map((r) => r.url));
  const urls = new Set<string>();
  for (const target of targets) {
    for (const v of await readJsonl<Visit>(join(OUT_DIR, `${target.id}.visits.jsonl`))) {
      for (const href of v.links) if (/^https?:/.test(href) && !done.has(href.split("#")[0])) urls.add(href.split("#")[0]);
    }
  }
  process.stdout.write(`checking ${urls.size} links…\n`);
  await checkLinks([...urls], async (result) => { await appendFile(file, `${JSON.stringify(result)}\n`); });
}

async function main(): Promise<void> {
  const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
  const ids = (arg("--targets") ?? "prod,next").split(",") as Target["id"][];
  const targets = ids.map((id) => { const t = TARGETS[id]; if (!t) throw new Error(`Unknown target ${id}`); return t; });
  if (process.argv.includes("--fresh")) {
    // Only the crawl's own result files by name, never the folder or other .jsonl (SITE_QA_OUT could point anywhere).
    for (const name of ["links.jsonl", ...Object.keys(TARGETS).map((id) => `${id}.visits.jsonl`)]) await rm(join(OUT_DIR, name), { force: true });
    for (const name of (await readdir(SHOT_DIR).catch(() => [] as string[]))) if (/^(prod|next)-.*\.jpg$/.test(name)) await rm(join(SHOT_DIR, name));
  }
  await mkdir(OUT_DIR, { recursive: true });
  await mkdir(SHOT_DIR, { recursive: true });
  const [schools, rules] = await Promise.all([schoolPaths(), rulePaths()]);
  for (const target of targets) await crawlTarget(target, schools, rules);
  if (!process.argv.includes("--skip-links")) await crawlLinks(targets);
  await writeFile(join(OUT_DIR, "run.json"), `${JSON.stringify({ finishedAt: new Date().toISOString(), targets: ids, schoolsPerState: SCHOOLS_PER_STATE, seed: SEED }, null, 2)}\n`);
  await writeReport();
}

if (process.argv[1]?.endsWith("crawl.ts")) {
  main().catch((error) => { process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`); process.exitCode = 1; });
}
