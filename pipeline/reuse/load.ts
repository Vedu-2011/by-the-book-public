import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isLikelyHandbook } from "@/engine/handbook";
import { readCurrentDocLinks } from "@/engine/current-picks";
import { type ReuseDocumentMeta, type ReusePage, type ReuseSchool, type ReuseSource } from "@/pipeline/reuse/sentences";
import { normalizedWords } from "@/pipeline/reuse/text";

type RawDoc = { id: string; title?: string; schoolYear?: string | null; districtCds?: string; cds?: string | null; scope?: string; pages?: number; textStatus?: string; url?: string };
type TextFile = { docId: string; path: string };

function jsonl(path: string): unknown[] {
  return readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean).map((line, index) => {
    try { return JSON.parse(line) as unknown; }
    catch { throw new Error(`Invalid JSON on line ${index + 1} of ${path}`); }
  });
}

function findFiles(root: string, wanted: string, maxDepth = 5): string[] {
  const out: string[] = [];
  const visit = (dir: string, depth: number) => {
    if (depth > maxDepth) return;
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); }
    catch { return; }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isFile() && entry.name === wanted) out.push(path);
      else if (entry.isDirectory() && !["archive", "cache", "raw", "recordings", "practice", "recheck", "baseline"].includes(entry.name)) visit(path, depth + 1);
    }
  };
  visit(root, 0);
  return out.sort();
}

function textFiles(dataDir: string): TextFile[] {
  const out: TextFile[] = [];
  const visit = (dir: string, depth: number) => {
    if (depth > 5) return;
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); }
    catch { return; }
    if (dir.split(/[\\/]/).at(-1) === "text") {
      for (const entry of entries) {
        const path = join(dir, entry.name);
        if (entry.isFile() && /^(?:[0-9a-f]{16})\.jsonl?$/.test(entry.name)) out.push({ docId: entry.name.slice(0, 16), path });
      }
      return;
    }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory() && !["archive", "cache", "raw", "recordings", "practice", "recheck", "baseline"].includes(entry.name)) visit(path, depth + 1);
    }
  };
  visit(dataDir, 0);
  return out.sort((a, b) => a.docId.localeCompare(b.docId) || a.path.localeCompare(b.path));
}

function readTextPages(file: TextFile): ReusePage[] {
  let raw: unknown[];
  const source = readFileSync(file.path, "utf8");
  if (file.path.endsWith(".jsonl")) raw = source.split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line) as unknown);
  else {
    const value = JSON.parse(source) as unknown;
    raw = Array.isArray(value) ? value : value && typeof value === "object" && "pages" in value && Array.isArray(value.pages) ? value.pages : [];
  }
  return raw.flatMap((item, index) => {
    if (typeof item === "string") return [{ docId: file.docId, page: index + 1, text: item }];
    if (!item || typeof item !== "object") return [];
    const row = item as { page?: unknown; text?: unknown };
    if (typeof row.text !== "string") return [];
    return [{ docId: file.docId, page: typeof row.page === "number" ? row.page : index + 1, text: row.text }];
  });
}

function loadSchoolRows(repoRoot: string): Map<string, ReuseSchool> {
  const out = new Map<string, ReuseSchool>();
  for (const path of [join(repoRoot, "public-data/live/schools.json"), join(repoRoot, "public-data/live/states/il/schools.json")]) {
    try {
      const rows = JSON.parse(readFileSync(path, "utf8")) as Array<Record<string, unknown>>;
      for (const row of rows) {
        if (typeof row.cds !== "string" || typeof row.name !== "string") continue;
        out.set(row.cds, {
          cds: row.cds,
          name: row.name,
          districtCds: typeof row.districtCds === "string" ? row.districtCds : "",
          district: typeof row.district === "string" ? row.district : "",
        });
      }
    } catch { /* Illinois was optional in older checkouts. */ }
  }
  return out;
}

function loadPublishedEvidence(repoRoot: string, schoolRows: Map<string, ReuseSchool>) {
  const sources = new Map<string, ReuseSource>();
  const docSchools = new Map<string, Map<string, ReuseSchool>>();
  const publishedDocs = new Map<string, RawDoc>();
  const resultDirs = [join(repoRoot, "public-data/live/results"), join(repoRoot, "public-data/live/states/il/results")];
  for (const dir of resultDirs) {
    let files: string[];
    try { files = readdirSync(dir).filter((name) => name.endsWith(".json")).sort(); }
    catch { continue; }
    for (const name of files) {
      const result = JSON.parse(readFileSync(join(dir, name), "utf8")) as { cds?: string; docs?: Array<RawDoc>; findings?: Array<Record<string, unknown>> };
      const schoolCds = result.cds;
      const school = schoolCds ? schoolRows.get(schoolCds) : undefined;
      if (schoolCds && school) {
        for (const doc of result.docs ?? []) {
          if (!doc.id) continue;
          if (!publishedDocs.has(doc.id)) publishedDocs.set(doc.id, doc);
          const entries = docSchools.get(doc.id) ?? new Map<string, ReuseSchool>();
          entries.set(school.cds, school);
          docSchools.set(doc.id, entries);
        }
      }
      for (const row of result.findings ?? []) {
        const id = String(row.id ?? "");
        if (!id || typeof row.docId !== "string" || typeof row.quote !== "string" || typeof row.ruleId !== "string" || typeof row.page !== "number") continue;
        const level = row.level === "clear" || row.level === "possible" ? row.level : null;
        sources.set(`finding:${id}`, {
          id: `finding:${id}`, kind: "finding", docId: row.docId, page: row.page, ruleId: row.ruleId,
          level, schoolYear: typeof row.schoolYear === "string" ? row.schoolYear : null, quote: row.quote,
        });
        if (Array.isArray(row.alsoOnPage)) {
          for (let index = 0; index < row.alsoOnPage.length; index += 1) {
            const extra = row.alsoOnPage[index] as Record<string, unknown>;
            if (typeof extra.quote !== "string") continue;
            const extraLevel = extra.level === "clear" || extra.level === "possible" ? extra.level : level;
            const sourceId = `finding:${id}:also:${index}`;
            sources.set(sourceId, {
              id: sourceId, kind: "finding", docId: row.docId, page: row.page, ruleId: row.ruleId,
              level: extraLevel, schoolYear: typeof row.schoolYear === "string" ? row.schoolYear : null, quote: extra.quote,
            });
          }
        }
      }
    }
  }

  const deadlawPath = join(repoRoot, "public-data/live/deadlaw.json");
  try {
    const deadlaw = JSON.parse(readFileSync(deadlawPath, "utf8")) as { rows?: Array<Record<string, unknown>> };
    for (const [index, row] of (deadlaw.rows ?? []).entries()) {
      if (typeof row.handbookId !== "string" || typeof row.quote !== "string" || typeof row.page !== "number" || typeof row.citationId !== "string") continue;
      const id = `deadlaw:${row.citationId}:${row.handbookId}:${row.page}:${index}`;
      sources.set(id, {
        id, kind: "deadlaw", docId: row.handbookId, page: row.page, ruleId: `deadlaw:${row.citationId}`,
        level: null, schoolYear: typeof row.handbookYear === "string" ? row.handbookYear : null, quote: row.quote,
      });
    }
  } catch { /* A missing deadlaw snapshot leaves finding families available. */ }
  return { sources: [...sources.values()], docSchools, publishedDocs };
}

export async function loadReuseCorpus(dataDir: string, repoRoot: string) {
  const rawDocs = new Map<string, RawDoc>();
  for (const path of findFiles(dataDir, "documents.jsonl")) {
    for (const raw of jsonl(path)) {
      if (!raw || typeof raw !== "object") continue;
      const doc = raw as RawDoc;
      if (typeof doc.id === "string") rawDocs.set(doc.id, doc);
    }
  }

  const schoolRows = loadSchoolRows(repoRoot);
  const { sources, docSchools, publishedDocs } = loadPublishedEvidence(repoRoot, schoolRows);
  for (const [docId, doc] of publishedDocs) if (!rawDocs.has(docId)) rawDocs.set(docId, doc);
  for (const link of (await readCurrentDocLinks(dataDir)) ?? []) {
    const entries = docSchools.get(link.docId) ?? new Map<string, ReuseSchool>();
    for (const cds of link.cds) {
      const school = schoolRows.get(cds);
      if (school) entries.set(school.cds, school);
    }
    docSchools.set(link.docId, entries);
  }
  const filesById = new Map<string, TextFile>();
  for (const file of textFiles(dataDir)) if (!filesById.has(file.docId)) filesById.set(file.docId, file);
  const files = [...filesById.values()].sort((a, b) => a.docId.localeCompare(b.docId));
  const documents = new Map<string, ReuseDocumentMeta>();
  const includedFiles: TextFile[] = [];
  const stats = { textFiles: files.length, handbookFiles: 0, excludedFiles: 0, pageCount: 0, missingManifest: 0, includedWithoutManifest: 0 };
  for (const file of files) {
    let doc = rawDocs.get(file.docId);
    const hasManifest = Boolean(doc);
    if (!doc) {
      stats.missingManifest += 1;
      doc = { id: file.docId, title: "", pages: 0, textStatus: "ok" };
    }
    const pages = readTextPages(file);
    if (!isLikelyHandbook({ pages: typeof doc.pages === "number" && doc.pages > 0 ? doc.pages : pages.length, title: doc.title ?? "" }, pages.map((page) => ({ ...page, docId: page.docId }))) || pages.length === 0) {
      stats.excludedFiles += 1;
      continue;
    }
    const schools = [...(docSchools.get(file.docId)?.values() ?? [])].sort((a, b) => a.cds.localeCompare(b.cds));
    const fallbackSchool = doc.cds ? schoolRows.get(doc.cds) : undefined;
    if (schools.length === 0 && fallbackSchool) schools.push(fallbackSchool);
    const districtCds = doc.districtCds ?? schools[0]?.districtCds ?? null;
    const district = schools.find((school) => school.districtCds === districtCds)?.district ?? null;
    documents.set(file.docId, {
      docId: file.docId,
      title: doc.title ?? "",
      schoolYear: typeof doc.schoolYear === "string" ? doc.schoolYear : null,
      districtCds,
      district,
      schools,
    });
    includedFiles.push(file);
    stats.handbookFiles += 1;
    stats.pageCount += pages.length;
    if (!hasManifest) stats.includedWithoutManifest += 1;
  }

  function* pageRecords(): Generator<ReusePage> {
    for (const docId of documents.keys()) yield* readPagesForDoc(docId);
  }

  function readPagesForDoc(docId: string): ReusePage[] {
    const file = filesById.get(docId);
    if (!file) return [];
    const unique = new Map<string, ReusePage>();
    for (const page of readTextPages(file)) unique.set(`${page.page}\0${normalizedWords(page.text)}`, page);
    return [...unique.values()].sort((a, b) => a.page - b.page);
  }

  return { sources, documents, pageRecords, readPagesForDoc, files: includedFiles, allTextFiles: files, stats };
}
