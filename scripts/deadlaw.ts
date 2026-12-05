// Repealed-law finder: which handbooks the live site uses still print a law that is gone (or an old section number).
// $0: no AI calls. Reads the already-extracted handbook text and the live site's own handbook picks.
// Usage: npx tsx scripts/deadlaw.ts [--data-dir <DATA_DIR>] [--out public-data/live/deadlaw.json]
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DocSchema, PassageSchema, SchoolResultSchema, type Doc } from "@/lib/schema";
import { hasNewerUnreadHandbook } from "@/engine/handbook";
import { CITATIONS, findHits, yearAfterChange, type Hit } from "@/engine/deadlaw/scan";
import { DeadlawOutputSchema, type Citation, type DeadlawOutput, type DeadlawRow } from "@/engine/deadlaw/schema";

const DEFAULT_DATA_DIR = "data";
const DEFAULT_OUT = join(process.cwd(), "public-data/live/deadlaw.json");

/** Where each state's live results and handbook text live (the same folders the live site is built from). */
const STATES: Record<Citation["state"], { results: string; data: (dataDir: string) => string }> = {
  CA: { results: "public-data/live/results", data: (dataDir) => dataDir },
  IL: { results: "public-data/live/states/il/results", data: (dataDir) => join(dataDir, "states/il") },
};

type Handbook = { doc: Doc; schools: Set<string> };

async function readJsonl(path: string): Promise<unknown[]> {
  let source: string;
  try { source = await readFile(path, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  return source.split(/\r?\n/).filter(Boolean).map((line, index) => {
    try { return JSON.parse(line) as unknown; }
    catch { throw new Error(`Invalid JSON on line ${index + 1} of ${path}`); }
  });
}

/**
 * The handbooks the live site shows, and the schools it shows each one at. The published results were built by
 * scripts/build-public-data.ts with engine/doc-schools.ts, so these are exactly the site's picks.
 */
export async function readLiveHandbooks(resultsDir: string): Promise<Map<string, Handbook>> {
  const files = (await readdir(resultsDir)).filter((name) => name.endsWith(".json"));
  const handbooks = new Map<string, Handbook>();
  for (const name of files) {
    const result = SchoolResultSchema.parse(JSON.parse(await readFile(join(resultsDir, name), "utf8")));
    for (const doc of result.docs) {
      if (doc.textStatus !== "ok") continue;
      const entry = handbooks.get(doc.id) ?? { doc, schools: new Set<string>() };
      entry.schools.add(result.cds);
      handbooks.set(doc.id, entry);
    }
  }
  return handbooks;
}

/** Every document record (last line per id wins, as in the pipeline), for the "newer version we could not read" flag. */
async function readAllDocs(dataDir: string): Promise<Doc[]> {
  const rows = [...await readJsonl(join(dataDir, "documents.jsonl")), ...await readJsonl(join(dataDir, "manual/documents.jsonl"))];
  return [...new Map(rows.map((raw) => { const doc = DocSchema.parse(raw); return [doc.id, doc] as const; })).values()];
}

async function readPages(dataDir: string, docId: string): Promise<{ page: number; text: string }[]> {
  for (const path of [join(dataDir, "text", `${docId}.jsonl`), join(dataDir, "manual/text", `${docId}.jsonl`)]) {
    const rows = await readJsonl(path);
    if (rows.length > 0) return rows.map((row) => PassageSchema.parse({ docId, ...(row as object) }));
  }
  return [];
}

/** A web handbook's page number → that web page's address (raw/<id>.pages.json); a PDF cites its own link. */
async function pageUrl(dataDir: string, doc: Doc, page: number): Promise<string> {
  if (doc.kind !== "html") return doc.url;
  try {
    const pages = JSON.parse(await readFile(join(dataDir, "raw", `${doc.id}.pages.json`), "utf8")) as { page: number; url: string }[];
    return pages.find((row) => row.page === page)?.url ?? doc.url;
  } catch { return doc.url; }
}

/** The best hit in a handbook: one that states the rule first, then one with the old rule's words, then the earliest page. */
function bestHit(hits: { page: number; hit: Hit }[]): { page: number; hit: Hit } | null {
  return [...hits].sort((a, b) => Number(b.hit.printsRule) - Number(a.hit.printsRule)
    || Number(b.hit.phrase) - Number(a.hit.phrase) || a.page - b.page)[0] ?? null;
}

export type DeadlawOptions = { dataDir?: string; root?: string; now?: string };

export async function runDeadlaw(options: DeadlawOptions = {}): Promise<DeadlawOutput> {
  const dataDir = options.dataDir ?? process.env.DATA_DIR ?? DEFAULT_DATA_DIR;
  const root = options.root ?? process.cwd();
  const rows: DeadlawRow[] = [];
  const totals: DeadlawOutput["totals"] = [];
  for (const citation of CITATIONS) {
    const state = STATES[citation.state];
    const stateData = state.data(dataDir);
    const handbooks = await readLiveHandbooks(join(root, state.results));
    const allDocs = await readAllDocs(stateData);
    const readIds = new Set(handbooks.keys());
    const found: DeadlawRow[] = [];
    // One school can use several of these handbooks (an English and a Spanish copy, or two school years): count it once.
    const distinctSchools = (list: DeadlawRow[]) => new Set(list.flatMap((row) => [...handbooks.get(row.handbookId)!.schools])).size;
    for (const { doc, schools } of handbooks.values()) {
      const pages = await readPages(stateData, doc.id);
      const best = bestHit(pages.flatMap(({ page, text }) => findHits(text, citation).map((hit) => ({ page, hit }))));
      if (!best) continue;
      found.push({
        citationId: citation.id,
        state: citation.state,
        kind: citation.kind,
        handbookId: doc.id,
        title: doc.title,
        schools: schools.size,
        page: best.page,
        quote: best.hit.quote,
        printsRule: best.hit.printsRule,
        sourceUrl: await pageUrl(stateData, doc, best.page),
        dateRead: doc.fetchedAt.slice(0, 10),
        handbookYear: doc.schoolYear,
        yearAfterChange: yearAfterChange(doc.schoolYear, citation.effectiveDate),
        newerVersionUnread: hasNewerUnreadHandbook(doc, allDocs, readIds),
      });
    }
    const after = found.filter((row) => row.yearAfterChange === true);
    const rule = found.filter((row) => row.printsRule);
    totals.push({
      citationId: citation.id,
      oldSection: citation.oldSection,
      kind: citation.kind,
      replacedBy: citation.replacedBy,
      effectiveDate: citation.effectiveDate,
      lawUrl: citation.sourceUrl,
      handbooksScanned: handbooks.size,
      handbooks: found.length,
      schools: distinctSchools(found),
      handbooksPrintingRule: rule.length,
      schoolsPrintingRule: distinctSchools(rule),
      handbooksYearAfterChange: after.length,
      schoolsYearAfterChange: distinctSchools(after),
    });
    rows.push(...found);
  }
  rows.sort((a, b) => b.schools - a.schools || a.handbookId.localeCompare(b.handbookId));
  return DeadlawOutputSchema.parse({ generatedAt: options.now ?? new Date().toISOString(), totals, rows });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const readArg = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : undefined; };
  runDeadlaw({ dataDir: readArg("--data-dir") })
    .then(async (output) => {
      await writeFile(readArg("--out") ?? DEFAULT_OUT, `${JSON.stringify(output, null, 2)}\n`, "utf8");
      for (const total of output.totals) {
        process.stdout.write(`${total.oldSection} (${total.kind}): ${total.handbooks} of ${total.handbooksScanned} handbooks, used by ${total.schools} schools`
          + ` · state the rule itself: ${total.handbooksPrintingRule} handbooks / ${total.schoolsPrintingRule} schools`
          + ` · school year after the change: ${total.handbooksYearAfterChange} handbooks / ${total.schoolsYearAfterChange} schools\n`);
      }
    })
    .catch((error) => { process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`); process.exitCode = 1; });
}
