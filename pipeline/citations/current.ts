import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Doc, Passage } from "@/lib/schema";
import { DocSchema } from "@/lib/schema";
import { handbookFamilyKey, handbookYearRank, isLikelyHandbook } from "@/engine/handbook";
import { readCurrentDocLinks } from "@/engine/current-picks";
import type { CitationJurisdiction } from "@/pipeline/citations/scan";

export type CurrentHandbookDocument = {
  jurisdiction: CitationJurisdiction;
  familyKey: string;
  familyId: string;
  doc: Doc;
  schoolCds: string[];
  pages: Passage[];
};

async function readJsonl<T>(file: string): Promise<T[]> {
  let source: string;
  try { source = await readFile(file, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  return source.split(/\r?\n/).filter(Boolean).map((line, index) => {
    try { return JSON.parse(line) as T; }
    catch { throw new Error(`Invalid JSON on line ${index + 1} of ${file}`); }
  });
}

function familySchoolCds(links: Awaited<ReturnType<typeof readCurrentDocLinks>>, docId: string): string[] {
  return [...new Set((links ?? []).filter((link) => link.docId === docId).flatMap((link) => link.cds))].sort();
}

/** Current, readable, counted handbook editions, grouped with the same family key as the public data builder. */
export async function readCurrentHandbooks(dataRoot: string, publicDataRoot: string): Promise<CurrentHandbookDocument[]> {
  const all: CurrentHandbookDocument[] = [];
  for (const jurisdiction of ["CA", "IL"] as const) {
    const dataDir = jurisdiction === "CA" ? dataRoot : join(dataRoot, "states/il");
    const publicDir = jurisdiction === "CA" ? publicDataRoot : join(publicDataRoot, "states/il");
    const docsRows = [
      ...await readJsonl<unknown>(join(dataDir, "documents.jsonl")),
      ...await readJsonl<unknown>(join(dataDir, "manual/documents.jsonl")),
    ];
    const docsById = new Map<string, Doc>();
    for (const raw of docsRows) {
      const doc = DocSchema.parse(raw);
      docsById.set(doc.id, doc);
    }
    const links = await readCurrentDocLinks(dataDir);
    if (!links) throw new Error(`Missing current document picks for ${jurisdiction}.`);
    const manualIds = new Set((await readJsonl<{ id: string }>(join(dataDir, "manual/documents.jsonl"))).map((doc) => doc.id));
    const activeIds = new Set([...links.map((link) => link.docId), ...manualIds]);
    const candidates: Array<{ doc: Doc; pages: Passage[]; owner: string; schoolCds: string[] }> = [];
    for (const id of activeIds) {
      const doc = docsById.get(id);
      if (!doc || doc.textStatus !== "ok") continue;
      let text: string;
      try { text = await readFile(join(dataDir, "text", `${id}.jsonl`), "utf8"); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
        throw error;
      }
      const pages = text.split(/\r?\n/).filter(Boolean).map((line, index) => {
        try { return JSON.parse(line) as Passage; }
        catch { throw new Error(`Invalid text JSON on line ${index + 1} for ${id}`); }
      });
      if (!isLikelyHandbook(doc, pages)) continue;
      const docLinks = links.filter((link) => link.docId === id);
      const owner = docLinks.map((link) => `${link.scope}:${link.districtCds}:${[...link.cds].sort().join(",")}`).sort().join("+")
        || `${doc.scope}:${doc.districtCds}:${doc.cds ?? ""}`;
      candidates.push({ doc, pages, owner, schoolCds: familySchoolCds(links, id) });
    }
    const latestYearByFamily = new Map<string, number>();
    for (const { doc, owner } of candidates) {
      const family = handbookFamilyKey(doc.title, doc.url, owner);
      latestYearByFamily.set(family, Math.max(latestYearByFamily.get(family) ?? -1, handbookYearRank(doc.schoolYear, doc.title, doc.url)));
    }
    const current = candidates.filter(({ doc, owner }) => {
      const family = handbookFamilyKey(doc.title, doc.url, owner);
      return handbookYearRank(doc.schoolYear, doc.title, doc.url) === latestYearByFamily.get(family);
    });
    const index = JSON.parse(await readFile(join(publicDir, "index.json"), "utf8")) as { counts?: { handbooksRead?: number } };
    const familyCount = latestYearByFamily.size;
    if (familyCount !== index.counts?.handbooksRead) {
      throw new Error(`${jurisdiction} current handbook selection mismatch: selected ${familyCount} families, public index says ${index.counts?.handbooksRead}.`);
    }
    for (const item of current) {
      const familyKey = handbookFamilyKey(item.doc.title, item.doc.url, item.owner);
      const familyId = `${jurisdiction}-${familyKey}`;
      all.push({ jurisdiction, familyKey, familyId, doc: item.doc, schoolCds: item.schoolCds, pages: item.pages });
    }
  }
  return all;
}
