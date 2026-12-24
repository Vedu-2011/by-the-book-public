// Turns tools/site-qa/out/*.jsonl into docs/SITE-QA.md: counts on top, then one table, worst first.
// Hand-written judge notes live in tools/site-qa/judge-notes.md and are copied in on every run.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { LANES, NOT_FOUND_ROUTE, SLOW_MS, TARGETS, type ViewportName } from "./config";
import type { LinkResult } from "./links";
import type { Visit } from "./crawl";

const ROOT = process.cwd();
const OUT = join(ROOT, process.env.SITE_QA_OUT ?? "tools/site-qa/out");
const REPORT = join(ROOT, process.env.SITE_QA_REPORT ?? "docs/SITE-QA.md");
const JUDGE_NOTES = join(ROOT, "tools/site-qa/judge-notes.md");
const BROKEN_LINKS = join(ROOT, process.env.SITE_QA_BROKEN ?? "docs/site-qa/broken-links.md");
/** This run's crawl screenshots (SITE_QA_SHOTS); hand-found rows keep theirs in docs/site-qa. */
const SHOT_DIRS = [join(ROOT, process.env.SITE_QA_SHOTS ?? "docs/site-qa"), join(ROOT, "docs/site-qa")];
const shotLink = (file: string) => relative(dirname(REPORT), join(SHOT_DIRS.find((d) => existsSync(join(d, file))) ?? SHOT_DIRS[1], file));

/** 0 = worst. */
const SEVERITY = ["MUST FIX (banned words)", "broken page", "broken link / error", "high", "medium", "low", "minor"];

type Row = { severity: number; problem: string; fix: string; lane: string; pages: Map<string, string>; screenshot: string | null };
type Rows = Map<string, Row>;

async function readJsonl<T>(path: string): Promise<T[]> {
  try { return (await readFile(path, "utf8")).split("\n").filter(Boolean).map((line) => JSON.parse(line) as T); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
}

const where = (v: Visit, viewport?: ViewportName) => `${v.target} ${v.lang}${viewport ? ` ${viewport === "phone" ? "375" : "1440"}` : ""} ${v.path}`;
const isSchoolPage = (path: string) => /\/school\//.test(path);
const isDistrictPage = (path: string) => /\/district\//.test(path);
/** Make console messages and URLs group together: drop ids, numbers and query strings. */
const shape = (text: string) => text.replace(/https?:\/\/[^\s)]+/g, (url) => url.replace(/\?.*$/, "").replace(/\/\d{6,}/g, "/<id>")).replace(/\b\d{3,}\b/g, "<n>").slice(0, 140);

function add(rows: Rows, key: string, init: Omit<Row, "pages" | "screenshot">, page: string, screenshot: string | null = null): void {
  const row = rows.get(key) ?? { ...init, pages: new Map<string, string>(), screenshot: null };
  if (!row.pages.has(page)) row.pages.set(page, page);
  if (!row.screenshot && screenshot) row.screenshot = screenshot;
  rows.set(key, row);
}

function visitRows(rows: Rows, v: Visit): void {
  const lane = (spanish: boolean) => (spanish ? LANES.spanish : LANES.ui);
  if (v.error) add(rows, `error:${shape(v.error)}`, { severity: 1, problem: `Page did not load: ${shape(v.error)}`, fix: "Find why the page times out or crashes; add a friendly error page.", lane: LANES.ui }, where(v));
  const expect404 = v.path.endsWith(NOT_FOUND_ROUTE);
  if (v.status !== null && expect404 && v.status !== 404) add(rows, "404-status", { severity: 2, problem: `Unknown address answers ${v.status}, not 404`, fix: "Return a 404 status from the not-found page.", lane: LANES.ui }, where(v));
  if (v.status !== null && !expect404 && v.status >= 400) {
    const data = isSchoolPage(v.path) || isDistrictPage(v.path);
    add(rows, `status:${v.status}:${data ? "data" : "ui"}`, { severity: 1, problem: `Page answers ${v.status}${data ? " (school or district page)" : ""}`, fix: data ? "A listed school/district has no page: rebuild its result or drop it from the list." : "Fix the route.", lane: data ? LANES.data : LANES.ui }, where(v));
  }
  for (const message of v.consoleErrors) add(rows, `console:${shape(message)}`, { severity: 2, problem: `Console error: ${shape(message)}`, fix: "Fix the script error (judges with DevTools open see it).", lane: LANES.ui }, where(v));
  for (const failed of v.failedRequests) add(rows, `failed:${shape(failed)}`, { severity: 2, problem: `Request failed: ${shape(failed)}`, fix: "Serve the file or stop requesting it.", lane: LANES.ui }, where(v));
  if (v.loadMs !== null && v.loadMs > SLOW_MS) {
    const kind = isSchoolPage(v.path) ? "school pages" : isDistrictPage(v.path) ? "district pages" : "other pages";
    add(rows, `slow:${v.target}:${kind}`, { severity: 5, problem: `Slower than ${SLOW_MS / 1000} s to load (${TARGETS[v.target].label}, ${kind})`, fix: "Check the slowest pages below; cache or trim the data they load.", lane: LANES.ui }, `${where(v)} (${(v.loadMs / 1000).toFixed(1)} s)`);
  }
  for (const viewport of ["phone", "desktop"] as ViewportName[]) {
    const c = v.checks[viewport];
    const shot = v.screenshots.find((s) => s.includes(`-${viewport}-`)) ?? null;
    const at = where(v, viewport);
    if (c) {
      for (const b of c.banned) {
        if (b.quoted) add(rows, "banned-quoted", { severity: 6, problem: "Banned word inside a handbook's own quoted text (OK: it is their words, shown as a quote)", fix: "None needed; listed so it is not mistaken for our words.", lane: LANES.ui }, `${at}: “${b.text}”`);
        else add(rows, `banned:${b.text}`, { severity: 0, problem: `Banned word in OUR words: “${b.text}”`, fix: "Reword to “appears to conflict with …”.", lane: lane(v.lang === "es") }, at, shot);
      }
      if (c.sideways) add(rows, `sideways:${viewport}:${c.sideways.culprits[0] ?? ""}`, { severity: 3, problem: `Sideways scrolling at ${viewport === "phone" ? "375" : "1440"}px (page ${c.sideways.scrollWidth}px wide in a ${c.sideways.clientWidth}px window); widest: ${c.sideways.culprits.slice(0, 2).join(", ")}`, fix: "Let the element wrap (min-w-0, break-words) or scroll inside its own box.", lane: LANES.ui }, at, shot);
      for (const o of c.overlaps) add(rows, `overlap:${viewport}:${shape(o.a)}|${shape(o.b)}`, { severity: 4, problem: `Text overlaps at ${viewport === "phone" ? "375" : "1440"}px: ${o.a} over ${o.b}`, fix: "Give the two items their own space (gap, wrap, or stack on phones).", lane: LANES.ui }, at, shot);
      for (const k of c.clipped) add(rows, `clipped:${viewport}:${shape(k.where)}`, { severity: 4, problem: `Text cut off at ${viewport === "phone" ? "375" : "1440"}px: ${k.where}`, fix: "Let the box grow or wrap; or add an ellipsis and a title on purpose.", lane: LANES.ui }, at, shot);
      for (const text of c.englishOnSpanish) add(rows, `english:${v.path}`, { severity: 4, problem: `English sentences on a Spanish page (${v.path.replace(/\/(?:il\/)?(school|district)\/[^/]+$/, "/$1/…")}), e.g. “${text}”`, fix: "Add the Spanish strings (or mark lang=\"en\" if it is a name or a quote).", lane: LANES.spanish }, `${at}: “${text}”`);
      for (const text of c.englishNames ?? []) add(rows, "names", { severity: 6, problem: "English school names and handbook titles on Spanish pages are not marked lang=\"en\" (screen readers read them with Spanish sounds)", fix: "Wrap school names, district names and handbook titles in lang=\"en\".", lane: LANES.spanish }, `${at}: “${text}”`);
      for (const src of c.imgNoAlt) add(rows, `alt:${shape(src)}`, { severity: 5, problem: `Image without alt text: ${shape(src)}`, fix: "Add alt (or alt=\"\" if decorative).", lane: LANES.ui }, at);
      for (const text of c.leftover) add(rows, `leftover:${text}`, { severity: 3, problem: `Leftover / unfinished text: “${text}”`, fix: "Replace with the real words.", lane: v.lang === "es" ? LANES.spanish : LANES.ui }, at);
    }
    for (const a of v.axe[viewport] ?? []) {
      const severity = a.impact === "critical" || a.impact === "serious" ? 3 : 6;
      add(rows, `axe:${a.id}:${a.impact}`, { severity, problem: `Accessibility (axe ${a.impact}): ${a.id} — ${a.help} (e.g. ${a.example})`, fix: "Fix per the axe rule help.", lane: LANES.ui }, at);
    }
  }
}

function linkRows(rows: Rows, links: LinkResult[], visits: Visit[]): void {
  const shownOn = new Map<string, string>();
  for (const v of visits) for (const href of v.links) if (!shownOn.has(href.split("#")[0])) shownOn.set(href.split("#")[0], where(v));
  const own = new Set(Object.values(TARGETS).map((t) => new URL(t.base).origin));
  // The made-up 404 address is linked from its own page (the language switch); that 404 is expected.
  for (const link of links.filter((l) => l.verdict === "broken" && !new URL(l.url).pathname.endsWith(NOT_FOUND_ROUTE))) {
    const internal = own.has(new URL(link.url).origin);
    const on = shownOn.get(link.url) ?? "?";
    add(rows, internal ? `link-in:${shape(link.url)}` : "link-out", internal
      ? { severity: 2, problem: `Broken link inside the site: ${shape(link.url)} (${link.status ?? link.note})`, fix: "Point the link at a page that exists.", lane: LANES.ui }
      : { severity: 5, problem: "Outside links that are broken now (school handbook files, law pages …) — full list in docs/site-qa/broken-links.md", fix: "Re-check the handbook (scripts/recheck.ts) and mark moved files; fix law links.", lane: LANES.data }, internal ? on : `${link.url} (${link.status ?? link.note}) — on ${on}`);
  }
}

function table(rows: Row[]): string {
  const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const lines = ["| # | Severity | Page (count · examples) | Problem | Screenshot | Suggested fix | Lane |", "|---|---|---|---|---|---|---|"];
  rows.forEach((row, i) => {
    const pages = [...row.pages.keys()];
    const examples = pages.slice(0, 3).map((p) => `\`${cell(p)}\``).join("<br>");
    lines.push(`| ${i + 1} | ${SEVERITY[row.severity]} | ${pages.length} · ${examples} | ${cell(row.problem)} | ${row.screenshot ? `[jpg](${shotLink(row.screenshot)})` : "—"} | ${cell(row.fix)} | ${row.lane} |`);
  });
  return lines.join("\n");
}

// Handbook titles that are not student-conduct handbooks (volunteer, staff, device, bus, pre-K, yearbook, committee).
const OFF_TOPIC = /\b(?:volunteer|admin(?:istrat\w*)?|staff|employee|advisory|chromebook|ipad|technology|transportation|jostens|athlet\w*|violence prevention|pre-?k|preschool)\b/i;

/** Files the live site lists as a school's handbook whose title says they are something else. */
async function offTopicRows(rows: Rows): Promise<void> {
  const counts = new Map<string, { title: string; schools: number; example: string }>();
  for (const [dir, prefix] of [["public-data/live/results", "/school/"], ["public-data/live/states/il/results", "/il/school/"]] as const) {
    for (const file of await readdir(join(ROOT, dir))) {
      const result = JSON.parse(await readFile(join(ROOT, dir, file), "utf8")) as { cds: string; docs: { id: string; title: string; textStatus: string }[] };
      for (const doc of result.docs) {
        if (doc.textStatus !== "ok" || !OFF_TOPIC.test(doc.title)) continue;
        const entry = counts.get(doc.id) ?? { title: doc.title, schools: 0, example: `${prefix}${result.cds}` };
        entry.schools += 1;
        counts.set(doc.id, entry);
      }
    }
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1].schools - a[1].schools);
  const schools = sorted.reduce((n, [, e]) => n + e.schools, 0);
  for (const [id, entry] of sorted) {
    add(rows, "off-topic", { severity: 3, problem: `${counts.size} files shown as a school's handbook (and counted in "handbooks read") are not student handbooks by their title — volunteer, staff, Chromebook/iPad, bus, pre-K, yearbook, committee — on ${schools} school pages in all. Read across ALL live data, not only the sample.`, fix: "Drop these titles in the pick step (engine/handbook.ts isStaffHandbook / a title deny-list) and rebuild; recount handbooks read.", lane: LANES.data }, `${entry.schools} schools · ${id} “${entry.title.slice(0, 70)}” (e.g. ${entry.example})`, "offtopic-example.jpg");
  }
}

/** Problems found by hand (the judge pass): tools/site-qa/manual-rows.json, same columns as the crawl rows. */
async function manualRows(rows: Rows): Promise<void> {
  const raw = await readFile(join(ROOT, "tools/site-qa/manual-rows.json"), "utf8").catch(() => "[]");
  const list = JSON.parse(raw) as { severity: number; page: string; problem: string; screenshot: string | null; fix: string; lane: string }[];
  list.forEach((row, i) => add(rows, `manual:${i}`, { severity: row.severity, problem: `${row.problem} (found by hand)`, fix: row.fix, lane: row.lane }, row.page, row.screenshot));
}

export async function writeReport(): Promise<void> {
  const visits = [...await readJsonl<Visit>(join(OUT, "prod.visits.jsonl")), ...await readJsonl<Visit>(join(OUT, "next.visits.jsonl"))];
  const links = await readJsonl<LinkResult>(join(OUT, "links.jsonl"));
  const rows: Rows = new Map();
  for (const v of visits) visitRows(rows, v);
  linkRows(rows, links, visits);
  await offTopicRows(rows);
  await manualRows(rows);
  const sorted = [...rows.values()].sort((a, b) => a.severity - b.severity || b.pages.size - a.pages.size);
  const count = (fn: (v: Visit) => boolean) => visits.filter(fn).length;
  const bannedOurs = sorted.filter((r) => r.severity === 0).reduce((n, r) => n + r.pages.size, 0);
  const broken = links.filter((l) => l.verdict === "broken" && !new URL(l.url).pathname.endsWith(NOT_FOUND_ROUTE));
  const slow = visits.filter((v) => (v.loadMs ?? 0) > SLOW_MS).sort((a, b) => (b.loadMs ?? 0) - (a.loadMs ?? 0)).slice(0, 10);
  const run = JSON.parse(await readFile(join(OUT, "run.json"), "utf8").catch(() => "{}")) as { finishedAt?: string; schoolsPerState?: number; seed?: number };
  const notes = await readFile(JUDGE_NOTES, "utf8").catch(() => "_No judge notes yet (tools/site-qa/judge-notes.md)._\n");
  const perTarget = Object.values(TARGETS).map((t) => `${t.label}: ${count((v) => v.target === t.id)} pages (${count((v) => v.target === t.id && v.lang === "en")} English, ${count((v) => v.target === t.id && v.lang === "es")} Spanish)`).join(" · ");
  const md = `# Site QA — every rough edge a judge could hit

Generated by \`npx tsx tools/site-qa/crawl.ts\` (rerun the same command; \`--fresh\` starts over). Finished ${run.finishedAt ?? "?"}.
Each page is loaded once at 1440px, then checked again at 375px: axe (WCAG 2.2 AA tags), layout, language and words.
School pages: a seeded random ${run.schoolsPerState ?? "?"} per state (seed ${run.seed ?? "?"}), the same set on both sites.
\`next\` = the next branch served by a local \`next start\` (same code and committed data as its Vercel preview, which needs a login).

## Counts
- Pages checked: ${visits.length} — ${perTarget}
- Banned words in our own words ("illegal", "violation", "broke the law", Spanish too): **${bannedOurs}** (must be 0)
- Pages that did not load or answered an error: ${count((v) => Boolean(v.error) || ((v.status ?? 0) >= 400 && !v.path.endsWith(NOT_FOUND_ROUTE)))}
- Pages with console errors: ${count((v) => v.consoleErrors.length > 0)} · with failed requests: ${count((v) => v.failedRequests.length > 0)}
- Pages with serious/critical axe problems: ${count((v) => Object.values(v.axe).some((list) => (list ?? []).some((a) => a.impact === "serious" || a.impact === "critical")))}
- Pages that scroll sideways at 375px: ${count((v) => Boolean(v.checks.phone?.sideways))} · with overlapping text: ${count((v) => Object.values(v.checks).some((c) => (c?.overlaps.length ?? 0) > 0))} · with cut-off text: ${count((v) => Object.values(v.checks).some((c) => (c?.clipped.length ?? 0) > 0))}
- Spanish pages with English left on them: ${count((v) => v.lang === "es" && Object.values(v.checks).some((c) => (c?.englishOnSpanish.length ?? 0) > 0))}
- Pages slower than ${SLOW_MS / 1000} s: ${count((v) => (v.loadMs ?? 0) > SLOW_MS)}
- Links checked: ${links.length} — ok ${links.filter((l) => l.verdict === "ok").length}, broken ${broken.length}, refused robots (not counted broken) ${links.filter((l) => l.verdict === "blocked").length}
- Problem rows below: ${sorted.length} (${SEVERITY.map((name, i) => `${sorted.filter((r) => r.severity === i).length} ${name}`).join(", ")})

## Problems, worst first
${table(sorted)}

## Slowest pages
${slow.map((v) => `- ${(v.loadMs! / 1000).toFixed(1)} s · ${where(v)}`).join("\n") || "- none over the limit"}

${notes}`;
  await writeFile(REPORT, md);
  const brokenMd = `# Broken links (generated by tools/site-qa/crawl.ts)\n\n${broken.map((l) => `- ${l.status ?? "no answer"} · ${l.url}${l.note ? ` · ${l.note}` : ""}`).join("\n") || "- none"}\n`;
  await writeFile(BROKEN_LINKS, brokenMd);
  process.stdout.write(`Wrote ${REPORT} (${sorted.length} rows) and ${BROKEN_LINKS}\n`);
}

if (process.argv[1]?.endsWith("report.ts")) {
  writeReport().catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
}
