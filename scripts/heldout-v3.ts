// Job 093 step 3: a FRESH frozen held-out set for the next recess score (CA + IL, 100 handbooks). $0, no model calls.
// It reads no system's answers: the pool is decided by scope, saved text and the word "recess" only, so it is not
// tilted toward what By the Book (or anything else) flags. Nobody scores it in this job.
// Usage: npx tsx scripts/heldout-v3.ts            (writes bench/heldout-v3/manifest.json + manifest.sha256)
//        npx tsx scripts/heldout-v3.ts --check    (re-hashes the manifest and every handbook's saved text; exit 1 on change)
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { hasWord, seededPick } from "@/engine/bench/baseline";
import { allocate, gradesOverlap, hexIds } from "@/engine/bench/whole-v2";
import { loadCard } from "@/engine/card-files";
import { readPages } from "@/scripts/baseline-data";
import { skippedDocReasons } from "@/scripts/bench";
import { STATES, type StateCode } from "@/scripts/whole-v2-pick";

export const SEED = "heldout-v3-2026-12-23";
export const TOTAL = 100;
export const OUT_DIR = join(process.cwd(), "bench/heldout-v3");
/** Every place a handbook id can show it was already used in a test: all of bench/ (no exceptions) and data/bench/. */
const USED_ROOTS = ["bench", "data/bench"];

type ResultFile = { cds: string; docs?: Array<{ id: string; title: string; url: string; schoolYear?: string | null }> };
type School = { cds: string; gradeLow: string | null; gradeHigh: string | null };
export type HeldOutDoc = { docId: string; state: StateCode; ruleId: string; title: string; url: string; schoolYear: string | null; pages: number; textSha256: string };

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** Every 16-hex id in every file under the used roots, skipping this set's own folder. */
export async function usedIds(roots = USED_ROOTS): Promise<Set<string>> {
  const ids = new Set<string>();
  const walk = async (dir: string): Promise<void> => {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (path === OUT_DIR) continue;
      if (entry.isDirectory()) await walk(path);
      else for (const id of hexIds(await readFile(path, "utf8"))) ids.add(id);
    }
  };
  for (const root of roots) await walk(join(process.cwd(), root));
  return ids;
}

const textPath = (state: StateCode, docId: string) => join(STATES[state].text, `${docId}.jsonl`);

async function statePool(code: StateCode, used: Set<string>) {
  const s = STATES[code];
  const card = await loadCard(s.ruleId);
  const schools = new Map((JSON.parse(await readFile(join(process.cwd(), s.schools), "utf8")) as School[]).map((x) => [x.cds, x] as const));
  const docs = new Map<string, { title: string; url: string; schoolYear: string | null; inScope: boolean }>();
  for (const name of (await readdir(join(process.cwd(), s.results))).filter((n) => n.endsWith(".json")).sort()) {
    const r = JSON.parse(await readFile(join(process.cwd(), s.results, name), "utf8")) as ResultFile;
    const school = schools.get(r.cds);
    const inScope = Boolean(school && gradesOverlap(school.gradeLow, school.gradeHigh, card.scope.gradeLow, card.scope.gradeHigh));
    for (const d of r.docs ?? []) {
      const row = docs.get(d.id) ?? { title: d.title, url: d.url, schoolYear: d.schoolYear ?? null, inScope: false };
      docs.set(d.id, { ...row, inScope: row.inScope || inScope });
    }
  }
  const skipped = await skippedDocReasons(s.dataDir, card.appliesFrom);
  const stats = { published: docs.size, inScope: 0, used: 0, skipped: 0, noText: 0, noRecessWord: 0, pool: 0 };
  const pool: HeldOutDoc[] = [];
  for (const [id, d] of [...docs].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!d.inScope) continue;
    stats.inScope += 1;
    if (used.has(id)) { stats.used += 1; continue; }
    if (skipped.has(id)) { stats.skipped += 1; continue; }
    const pages = await readPages(s.text, id);
    if (!pages || pages.length === 0) { stats.noText += 1; continue; }
    if (!pages.some((p) => hasWord(p.text, "recess"))) { stats.noRecessWord += 1; continue; }
    pool.push({ docId: id, state: code, ruleId: s.ruleId, title: d.title, url: d.url, schoolYear: d.schoolYear, pages: pages.length,
      textSha256: sha256(await readFile(textPath(code, id), "utf8")) });
  }
  stats.pool = pool.length;
  return { code, pool, stats };
}

export async function pickV3() {
  const used = await usedIds();
  const pools = await Promise.all((Object.keys(STATES) as StateCode[]).map((c) => statePool(c, used)));
  const alloc = allocate(TOTAL, Object.fromEntries(pools.map((p) => [p.code, p.pool.length])));
  const docs = pools.flatMap((p) => seededPick(p.pool, (d) => d.docId, `${SEED}:${p.code}`, alloc[p.code]));
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  return {
    seed: SEED, frozenAt: new Date().toISOString(), madeFromCommit: commit, total: docs.length, usedIdsExcluded: used.size,
    pools: Object.fromEntries(pools.map((p) => [p.code, p.stats])), allocation: alloc,
    rules: [
      "Published handbook linked to at least one school whose grades touch the law's grades (CA TK-6, IL K-5).",
      "Not skipped on purpose (scripts/bench.ts skippedDocReasons), saved text exists, and the text uses the word 'recess'.",
      "Never used: its id appears in no file under bench/ or data/bench/ (all answer keys, label sets, splits, rounds 1-3, logic runs).",
      "No strata and no system's answers: a plain seeded draw (sha256 order of `<seed>:<state>\\0<docId>`), split CA/IL by pool size.",
    ],
    docs,
  };
}

async function check() {
  const raw = await readFile(join(OUT_DIR, "manifest.json"), "utf8");
  const want = (await readFile(join(OUT_DIR, "manifest.sha256"), "utf8")).trim().split(/\s+/)[0];
  const problems: string[] = [];
  if (sha256(raw) !== want) problems.push(`manifest.json hash ${sha256(raw)} != ${want}`);
  const m = JSON.parse(raw) as { docs: HeldOutDoc[] };
  for (const d of m.docs) {
    let text = "";
    try { text = await readFile(textPath(d.state, d.docId), "utf8"); } catch { problems.push(`${d.docId}: saved text missing`); continue; }
    if (sha256(text) !== d.textSha256) problems.push(`${d.docId}: saved text changed since the freeze`);
  }
  if (problems.length) { console.error(problems.join("\n")); process.exitCode = 1; }
  else console.log(`OK: manifest hash and all ${m.docs.length} handbook texts match the freeze.`);
}

async function main() {
  if (process.argv.includes("--check")) return check();
  const m = await pickV3();
  await mkdir(OUT_DIR, { recursive: true });
  const body = `${JSON.stringify(m, null, 2)}\n`;
  await writeFile(join(OUT_DIR, "manifest.json"), body, "utf8");
  await writeFile(join(OUT_DIR, "manifest.sha256"), `${sha256(body)}  manifest.json\n`, "utf8");
  console.log(JSON.stringify({ total: m.total, allocation: m.allocation, pools: m.pools, usedIdsExcluded: m.usedIdsExcluded }, null, 2));
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
