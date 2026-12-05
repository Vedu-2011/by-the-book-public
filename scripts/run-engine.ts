import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadEnvConfig } from "@next/env";
import { DocSchema, PassageSchema, type Doc, type Finding, type Passage, type RuleCard, type School } from "@/lib/schema";
import { shortlistLines } from "@/engine/retrieve";
import { loadAllCards } from "@/engine/card-files";
import { readPassageForCards, type ReaderOptions } from "@/engine/reader";
import { decide, dedupeFindings } from "@/engine/decide";
import { passageIdFor, type BenchPrediction } from "@/engine/bench";
import { isLikelyHandbook } from "@/engine/handbook";
import { readCurrentDocIds, readCurrentDocLinks } from "@/engine/current-picks";
import { booksOfOtherSchools, linkedSchools, sameWebsite, schoolsForDistrictDoc, schoolsForSchoolDoc } from "@/engine/doc-schools";
import { readSchoolList, schoolJurisdiction } from "@/engine/schools";

loadEnvConfig(process.cwd());

const require = createRequire(import.meta.url);
const DEFAULT_DATA_DIR = "data";
const CARDS_DIR = join(process.cwd(), "engine/cards");

export type RunEngineOptions = { dataDir?: string; mode?: "live" | "replay"; client?: ReaderOptions["client"]; recordingsDir?: string; maxDocs?: number; docIds?: string[]; cardIds?: string[]; passageIds?: string[] };

async function readJsonl<T>(path: string): Promise<T[]> {
  let source: string;
  try { source = await readFile(path, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  return source.split(/\r?\n/).filter(Boolean).map((line, i) => {
    try { return JSON.parse(line) as T; }
    catch { throw new Error(`Invalid JSON on line ${i + 1} of ${path}`); }
  });
}

async function readPages(dataDir: string, doc: Doc): Promise<Passage[]> {
  const paths = [
    join(dataDir, "text", `${doc.id}.jsonl`), join(dataDir, "text", `${doc.id}.json`),
    join(dataDir, "manual", "text", `${doc.id}.jsonl`), join(dataDir, "manual", "text", `${doc.id}.json`),
  ];
  for (const path of paths) {
    try {
      const source = await readFile(path, "utf8");
      const pages: unknown[] = path.endsWith(".jsonl")
        ? source.split(/\r?\n/).filter(Boolean).map((line, index) => {
          try { return JSON.parse(line); } catch { throw new Error(`Invalid page JSONL row ${index + 1}.`); }
        })
        : (() => {
          const raw: unknown = JSON.parse(source);
          return Array.isArray(raw) ? raw : raw && typeof raw === "object" && "pages" in raw && Array.isArray(raw.pages) ? raw.pages : [];
        })();
      return pages.map((item, index) => PassageSchema.parse(typeof item === "string"
        ? { docId: doc.id, page: index + 1, text: item }
        : item && typeof item === "object" ? { docId: doc.id, ...item } : item));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw new Error(`Could not parse page text for document ${doc.id}: ${(error as Error).message}`);
    }
  }
  return [];
}

async function loadSchools(dataDir: string): Promise<School[]> {
  const schools = await readSchoolList(dataDir);
  if (!schools) throw new Error("No school directory found (expected DATA_DIR/schools.jsonl, DATA_DIR/schools.json or public-data/live/schools.json).");
  return schools;
}

/** Cards in engine/cards and engine/cards/drafts; without --card-ids only status "on" cards run. */
async function loadCards(): Promise<RuleCard[]> {
  return loadAllCards(CARDS_DIR);
}

export async function runEngine(options: RunEngineOptions = {}): Promise<Finding[]> {
  const dataDir = options.dataDir ?? process.env.DATA_DIR ?? DEFAULT_DATA_DIR;
  const mode = options.mode ?? (process.env.AI_MODE === "live" ? "live" : "replay");
  const docLines = [
    ...(await readJsonl<unknown>(join(dataDir, "documents.jsonl"))),
    ...(await readJsonl<unknown>(join(dataDir, "manual/documents.jsonl"))),
  ];
  const currentDocIds = await readCurrentDocIds(dataDir);
  const manualDocIds = new Set((await readJsonl<unknown>(join(dataDir, "manual/documents.jsonl"))).map((raw) => DocSchema.parse(raw).id));
  const latestDocs = new Map<string, Doc>();
  for (const item of docLines) {
    const doc = DocSchema.parse(item);
    latestDocs.set(doc.id, doc);
  }
  const allDocs = [...latestDocs.values()];
  const currentDocs = allDocs.filter((doc) => !currentDocIds || currentDocIds.has(doc.id) || manualDocIds.has(doc.id));
  const requestedIds = options.docIds ? [...new Set(options.docIds)] : null;
  const selectedDocs = requestedIds ? currentDocs.filter((doc) => requestedIds.includes(doc.id)) : currentDocs;
  if (requestedIds && requestedIds.length !== selectedDocs.length) {
    const found = new Set(selectedDocs.map((doc) => doc.id));
    throw new Error(`Requested document IDs not found: ${requestedIds.filter((id) => !found.has(id)).join(", ")}`);
  }
  const docs = selectedDocs.slice(0, options.maxDocs ?? Infinity);
  const schools = await loadSchools(dataDir);
  const schoolsByCds = new Map(schools.map((school) => [school.cds, school] as const));
  const linksByDocId = new Map<string, NonNullable<Awaited<ReturnType<typeof readCurrentDocLinks>>>>();
  for (const link of (await readCurrentDocLinks(dataDir)) ?? []) {
    linksByDocId.set(link.docId, [...(linksByDocId.get(link.docId) ?? []), link]);
  }
  // A school file belongs to the schools the crawler linked it to, narrowed by name inside a charter network.
  const otherSchoolsBooks = booksOfOtherSchools(docs, [...linksByDocId.values()].flat(), schoolsByCds);
  const schoolsForDoc = (doc: Doc, documentText: string): School[] => {
    if (doc.scope !== "school") {
      return schoolsForDistrictDoc(documentText, schools.filter((school) => school.districtCds === doc.districtCds), linksByDocId.get(doc.id) ?? [], doc);
    }
    const linked = linkedSchools(linksByDocId.get(doc.id) ?? [], schoolsByCds);
    if (linked.length === 0) return schools.filter((school) => doc.cds === school.cds);
    if (otherSchoolsBooks.has(doc.id)) return [];
    const district = schools.filter((school) => linked.some((own) => own.districtCds === school.districtCds));
    return schoolsForSchoolDoc(doc, linked, sameWebsite(linked, schools), district);
  };
  const allCards = await loadCards();
  const cards = options.cardIds
    ? allCards.filter((card) => options.cardIds!.includes(card.id))
    : allCards.filter((card) => card.status === "on");
  if (options.cardIds) {
    const found = new Set(cards.map((card) => card.id));
    const missing = [...new Set(options.cardIds)].filter((id) => !found.has(id));
    if (missing.length) throw new Error(`Requested card IDs not found: ${missing.join(", ")}`);
  }
  const client = options.client ?? (mode === "live" ? (() => {
    if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is required for live mode.");
    let imported: { default?: new (options?: { apiKey?: string }) => ReaderOptions["client"] } | (new (options?: { apiKey?: string }) => ReaderOptions["client"]);
    try { imported = require("@anthropic-ai/sdk"); }
    catch { throw new Error("@anthropic-ai/sdk is not installed in this lane yet; live mode cannot start."); }
    const Anthropic = typeof imported === "function" ? imported : imported.default;
    if (!Anthropic) throw new Error("Could not load the Anthropic SDK constructor.");
    return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) as ReaderOptions["client"];
  })() : undefined);
  const onlyPassages = options.passageIds ? new Set(options.passageIds) : null;
  const out: Finding[] = [];
  const predictions = new Map<string, BenchPrediction>();
  const processedDocIds = new Set<string>();
  let networkCalls = 0;
  const readerOptions: ReaderOptions = {
    mode, client, dataDir, recordingsDir: options.recordingsDir ?? join(dataDir, "recordings"),
    budgetUsd: process.env.AI_BUDGET_USD ? Number(process.env.AI_BUDGET_USD) : undefined,
    onNetworkCall: () => { networkCalls += 1; },
  };
  for (const doc of docs) {
    if (doc.textStatus !== "ok") continue;
    const pages = await readPages(dataDir, doc);
    if (pages.length === 0) continue;
    if (!isLikelyHandbook(doc, pages)) continue;
    processedDocIds.add(doc.id);
    const documentText = pages.map((page) => page.text).join("\n");
    const applicableSchools = schoolsForDoc(doc, documentText);
    // Only cards that apply to at least one of this file's schools are read.
    // ...and only cards of the school's own state: CA cards never read IL files, and the reverse.
    const docCards = cards.filter((card) => applicableSchools.some((school) => cardApplies(school, card)));
    for (const page of pages) {
      // The code prefilter picks passages per card; cards that picked the same passage share ONE reader call.
      for (const { passage, cards: matched } of passagePlan(page, docCards)) {
        // --passage-ids (a bench sample): read only those passages, so a new card's bench costs cents, not dollars.
        if (onlyPassages && !matched.some((card) => onlyPassages.has(passageIdFor(passage, card.id)))) continue;
        const keys = new Map(matched.map((card) => [card.id, `${doc.id}:${passage.page}:${card.id}:${passageIdFor(passage, card.id)}`] as const));
        const readings = await readPassageForCards(matched, keys, passage.text, readerOptions);
        for (const card of matched) {
          const reading = readings.get(card.id)!;
          const passageId = passageIdFor(passage, card.id);
          for (const school of applicableSchools) {
            if (!cardApplies(school, card)) continue;
            const finding = decide({ reading, passage, doc, school, card, documentText });
            if (finding) out.push(finding);
            const prediction = finding?.level ?? "none";
            if (!predictions.has(passageId) || prediction === "clear") {
              predictions.set(passageId, { passageId, docId: doc.id, page: passage.page, ruleId: card.id, prediction });
            }
          }
        }
      }
    }
  }
  if (mode === "live") console.log(`Reader calls this run: ${networkCalls} (documents read: ${processedDocIds.size}).`);
  const existingFindings = await readJsonl<Finding>(join(dataDir, "findings.jsonl"));
  const existingPredictions = await readJsonl<BenchPrediction>(join(dataDir, "bench-predictions.jsonl"));
  const uniqueOut = dedupeFindings(out);
  // Documents this run read get fresh results for the cards that ran; other cards keep theirs. Findings of documents that
  // fail the handbook filter stay on file (the public build drops them), as before.
  const ranCards = new Set(cards.map((card) => card.id));
  // A passage-only run replaces just those passages' predictions and adds its findings beside the others.
  const replaced = (docId: string, ruleId: string) => !onlyPassages && processedDocIds.has(docId) && ranCards.has(ruleId);
  const savedFindings = dedupeFindings([...existingFindings.filter((finding) => !replaced(finding.docId, finding.ruleId)), ...uniqueOut]);
  const savedPredictions = [...existingPredictions.filter((prediction) => !replaced(prediction.docId, prediction.ruleId) && !predictions.has(prediction.passageId)), ...predictions.values()];
  const outPath = join(dataDir, "findings.jsonl");
  await mkdir(dataDir, { recursive: true });
  await writeFile(outPath, savedFindings.map((finding) => JSON.stringify(finding)).join("\n") + (savedFindings.length ? "\n" : ""), "utf8");
  await writeFile(join(dataDir, "bench-predictions.jsonl"), savedPredictions.map((row) => JSON.stringify(row)).join("\n") + (savedPredictions.length ? "\n" : ""), "utf8");
  return uniqueOut;
}

function gradeValue(value: string) {
  const g = value.trim().toUpperCase();
  if (g === "PK" || g === "EC") return -1; // pre-K (Illinois PK, Minnesota EC): below kindergarten
  if (g === "TK" || g === "K" || g === "P") return 0;
  const n = Number(g);
  return Number.isFinite(n) ? n : null;
}

/**
 * Passages on one page, each with every card that reads it. Cards are planned in order ("on" cards first): a card's
 * passage whose trigger line is already inside a planned passage rides along on that passage's read instead of
 * getting its own; otherwise it gets its own passage. The first card's passages are exactly what it picks alone.
 */
export function passagePlan(page: Passage, cards: RuleCard[]): { passage: Passage; cards: RuleCard[] }[] {
  const ordered = [...cards].sort((a, b) => Number(b.status === "on") - Number(a.status === "on"));
  const planned: { passage: Passage; cards: RuleCard[]; start: number; end: number }[] = [];
  for (const card of ordered) {
    for (const pick of shortlistLines(page, card)) {
      // Ride along only on ANOTHER card's passage; a card's own picks stay exactly as it makes them alone.
      const sameText = planned.find((entry) => entry.passage.text === pick.passage.text);
      const host = sameText ?? planned.find((entry) => !entry.cards.includes(card) && entry.start <= pick.trigger && pick.trigger <= entry.end);
      if (host) {
        if (!host.cards.includes(card)) host.cards.push(card);
      } else {
        planned.push({ passage: pick.passage, cards: [card], start: pick.start, end: pick.end });
      }
    }
  }
  return planned.map(({ passage, cards: readers }) => ({ passage, cards: readers }));
}

/** A card runs for a school when it is the same state's law and the grades overlap. */
export function cardApplies(school: School, card: RuleCard): boolean {
  return schoolJurisdiction(school) === card.jurisdiction && gradeOverlapsScope(school, card);
}

function gradeOverlapsScope(school: School, card: RuleCard) {
  const schoolLow = gradeValue(school.gradeLow);
  const schoolHigh = gradeValue(school.gradeHigh);
  const cardLow = gradeValue(card.scope.gradeLow);
  const cardHigh = gradeValue(card.scope.gradeHigh);
  return schoolLow !== null && schoolHigh !== null && cardLow !== null && cardHigh !== null
    && schoolLow <= cardHigh && schoolHigh >= cardLow;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const readArg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
  runEngine({ dataDir: readArg("--data-dir"), recordingsDir: readArg("--recordings-dir"), mode: readArg("--mode") as "live" | "replay" | undefined, maxDocs: Number(readArg("--max-docs") ?? Infinity), docIds: readArg("--doc-ids")?.split(",").filter(Boolean), cardIds: readArg("--card-ids")?.split(",").filter(Boolean), passageIds: readArg("--passage-ids-file") ? readFileSync(readArg("--passage-ids-file")!, "utf8").split(/\s+/).filter(Boolean) : undefined })
    .then((findings) => console.log(`Wrote ${findings.length} findings to DATA_DIR/findings.jsonl.`))
    .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
