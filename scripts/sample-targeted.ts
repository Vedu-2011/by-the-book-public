import { appendFile, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { DocSchema, PassageSchema, ReadingSchema, type Doc, type Passage, type RuleCard, type School } from "@/lib/schema";
import { shortlist } from "@/engine/retrieve";
import { passageIdFor, type BenchPrediction } from "@/engine/bench";
import { isLikelyHandbook } from "@/engine/handbook";
import { readCurrentDocIds } from "@/engine/current-picks";
import { loadAllCards } from "@/engine/card-files";
import { cardApplies, runEngine } from "@/scripts/run-engine";
import { readSchoolList } from "@/engine/schools";

const DEFAULT_DATA_DIR = "data";
export const RULES = {
  "defiance-suspension": {
    dir: "defiance2",
    seed: 20261127,
    consequence: /\b(?:defiance|disrupt\w*|suspend\w*)\b/i,
  },
  "pupil-fees": {
    dir: "pupil2",
    seed: 20261128,
    consequence: /\bmust\s+pay\b|\brequired\s+fees?\b|\bwill\s+not\s+be\s+allowed\b|\bwithheld\b/i,
  },
  // Oklahoma (70 O.S. § 11-103.9(D)): passages that keep a K–5 student out of recess as discipline.
  "ok-recess": {
    dir: "ok",
    seed: 20261130,
    consequence: /\b(?:los[es]|loss\s+of|miss(?:es|ed)?|kept\s+in|withh(?:old|eld)|denied|sit\s+out)\b[^.]{0,40}\brecess\b|\brecess\s+(?:detention|restriction)\b/i,
  },
  // Minnesota (Minn. Stat. §121A.611): passages that take recess away as a consequence.
  "mn-recess": {
    dir: "mn2",
    seed: 20261129,
    consequence: /\brecess\s+detention\b|\b(?:los[es]|loss\s+of|miss(?:es|ed)?|kept\s+in|withh(?:old|eld))\b[^.]{0,40}\brecess\b|\brecess\b[^.]{0,40}\b(?:incomplete|unfinished|missing)\s+(?:work|assignments?|homework)\b/i,
  },
} as const;
const PERSONAL_CONTACT = /[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?\d[\d ().-]{7,}\d)/;

type Candidate = { passageId: string; docId: string; page: number; text: string };
export type TargetedOptions = {
  dataDir?: string;
  benchRoot?: string;
  ruleIds?: Array<keyof typeof RULES>;
  count?: number;
  devCount?: number;
  seeds?: Partial<Record<keyof typeof RULES, number>>;
  replay?: boolean;
};

async function readJsonl(path: string): Promise<unknown[]> {
  let source: string;
  try { source = await readFile(path, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  return source.split(/\r?\n/).filter(Boolean).map((line, i) => {
    try { return JSON.parse(line); } catch { throw new Error(`Invalid JSON on line ${i + 1} of ${path}`); }
  });
}

async function readPages(dataDir: string, docId: string): Promise<Passage[]> {
  for (const path of [join(dataDir, `text/${docId}.jsonl`), join(dataDir, `text/${docId}.json`), join(dataDir, `manual/text/${docId}.jsonl`), join(dataDir, `manual/text/${docId}.json`)]) {
    try {
      const source = await readFile(path, "utf8");
      const rows: unknown[] = path.endsWith(".jsonl")
        ? source.split(/\r?\n/).filter(Boolean).map((line, i) => {
          try { return JSON.parse(line); } catch { throw new Error(`Invalid page JSONL row ${i + 1} in ${path}`); }
        })
        : (() => {
          const raw: unknown = JSON.parse(source);
          return Array.isArray(raw) ? raw : raw && typeof raw === "object" && "pages" in raw && Array.isArray(raw.pages) ? raw.pages : [];
        })();
      return rows.map((row, i) => PassageSchema.parse(typeof row === "string"
        ? { docId, page: i + 1, text: row }
        : row && typeof row === "object" ? { docId, ...row } : row));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw error;
    }
  }
  return [];
}

function shuffle<T>(rows: T[], seed: number): T[] {
  let state = seed >>> 0;
  const random = () => { state = (1664525 * state + 1013904223) >>> 0; return state / 0x100000000; };
  for (let i = rows.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return rows;
}

function csv(value: string) { return `"${value.replaceAll('"', '""')}"`; }

async function hasSavedAnswer(recordingsDir: string, row: Candidate, ruleId: string): Promise<boolean> {
  const key = `${row.docId}:${row.page}:${ruleId}:${row.passageId}`;
  try {
    const saved = JSON.parse(await readFile(join(recordingsDir, `${encodeURIComponent(key)}.json`), "utf8")) as { reading?: unknown };
    ReadingSchema.parse(saved.reading ?? saved);
    return true;
  } catch { return false; }
}

async function linkReplayInputs(sourceDir: string, replayDir: string) {
  for (const name of ["documents.jsonl", "schools.json", "schools.jsonl", "text", "manual", "raw", "recheck"]) {
    const source = join(sourceDir, name);
    try {
      const info = await stat(source);
      await symlink(source, join(replayDir, name), info.isDirectory() ? "dir" : "file");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
}

async function replayForRule(dataDir: string, ruleId: string, rows: Candidate[]) {
  const recordingsDir = join(dataDir, "recordings");
  const withAnswers: Candidate[] = [];
  for (const row of rows) if (await hasSavedAnswer(recordingsDir, row, ruleId)) withAnswers.push(row);
  if (withAnswers.length === 0) return { savedAnswers: 0, skippedNoAnswer: rows.length, predictionsSaved: 0 };

  const replayDir = await mkdtemp(join(tmpdir(), "btb-targeted-replay-"));
  try {
    await linkReplayInputs(dataDir, replayDir);
    await runEngine({
      dataDir: replayDir,
      recordingsDir,
      mode: "replay",
      cardIds: [ruleId],
      passageIds: withAnswers.map((row) => row.passageId),
    });
    const predictions = (await readJsonl(join(replayDir, "bench-predictions.jsonl"))) as BenchPrediction[];
    const byId = new Map(predictions.filter((row) => withAnswers.some((item) => item.passageId === row.passageId)).map((row) => [row.passageId, row] as const));
    const path = join(dataDir, "bench-predictions.jsonl");
    const newRows = [...byId.values()];
    if (newRows.length) await appendFile(path, `${newRows.map((row) => JSON.stringify(row)).join("\n")}\n`, "utf8");
    return { savedAnswers: withAnswers.length, skippedNoAnswer: rows.length - withAnswers.length, predictionsSaved: newRows.length };
  } finally {
    await rm(replayDir, { recursive: true, force: true });
  }
}

export async function candidatesFor(dataDir: string, card: RuleCard): Promise<Candidate[]> {
  const manualRows = await readJsonl(join(dataDir, "manual/documents.jsonl"));
  const manualIds = new Set(manualRows.map((row) => DocSchema.parse(row).id));
  const currentIds = await readCurrentDocIds(dataDir);
  const docsById = new Map<string, Doc>();
  for (const row of [...await readJsonl(join(dataDir, "documents.jsonl")), ...manualRows]) {
    const doc = DocSchema.parse(row);
    docsById.set(doc.id, doc);
  }
  const docs = [...docsById.values()].filter((doc) => doc.textStatus === "ok"
    && (!currentIds || currentIds.has(doc.id) || manualIds.has(doc.id))
    && doc.schoolYear !== null
    && Number(doc.schoolYear.slice(0, 4)) >= Number(card.appliesFrom.slice(0, 4)));
  const schools = await readSchoolList(dataDir);
  if (!schools) throw new Error(`No school directory found in ${dataDir}.`);
  const schoolsByCds = new Map(schools.map((school) => [school.cds, school] as const));
  const candidates = new Map<string, Candidate>();
  for (const doc of docs) {
    const applicableSchools: School[] = doc.scope === "school"
      ? (doc.cds && schoolsByCds.has(doc.cds) ? [schoolsByCds.get(doc.cds)!] : [])
      : schools.filter((school) => school.districtCds === doc.districtCds);
    if (!applicableSchools.some((school) => cardApplies(school, card))) continue;
    const pages = await readPages(dataDir, doc.id);
    if (!isLikelyHandbook(doc, pages)) continue;
    for (const page of pages) {
      for (const passage of shortlist(page, card)) {
        if (PERSONAL_CONTACT.test(passage.text)) continue;
        const passageId = passageIdFor(passage, card.id);
        candidates.set(passageId, { passageId, docId: doc.id, page: passage.page, text: passage.text });
      }
    }
  }
  return [...candidates.values()];
}

async function sampleRule(card: RuleCard, ruleId: keyof typeof RULES, options: TargetedOptions) {
  const count = options.count ?? 160;
  const devCount = options.devCount ?? 60;
  if (!Number.isInteger(count) || count < 2 || count % 2 !== 0) throw new Error("Sample count must be a positive even number.");
  if (!Number.isInteger(devCount) || devCount < 0 || devCount > count) throw new Error("Dev count must be between 0 and the sample count.");
  const spec = RULES[ruleId];
  const all = await candidatesFor(options.dataDir!, card);
  const weighted = all.filter((row) => spec.consequence.test(row.text));
  const half = count / 2;
  if (all.length < count) throw new Error(`${ruleId}: need ${count} unique passages; found ${all.length}.`);
  const seed = options.seeds?.[ruleId] ?? spec.seed;
  const selectedWeighted = shuffle([...weighted], seed).slice(0, half);
  const targetIds = new Set(selectedWeighted.map((row) => row.passageId));
  const topUpPool = all.filter((row) => !targetIds.has(row.passageId));
  const topUp = shuffle([...topUpPool], seed ^ 0x85ebca6b).slice(0, half - selectedWeighted.length);
  const selectedIds = new Set([...selectedWeighted, ...topUp].map((row) => row.passageId));
  const randomPool = all.filter((row) => !selectedIds.has(row.passageId));
  const chosen = [
    ...selectedWeighted,
    ...topUp,
    ...shuffle([...randomPool], seed ^ 0x9e3779b9).slice(0, half),
  ];
  const split = {
    dev: chosen.slice(0, devCount).map((row) => row.passageId),
    frozen: chosen.slice(devCount).map((row) => row.passageId),
  };
  const dir = join(options.benchRoot ?? join(process.cwd(), "bench"), spec.dir);
  await mkdir(dir, { recursive: true });
  const csvRows = ["passageId,docId,page,text,label,labeler,date", ...chosen.map((row) => [row.passageId, row.docId, String(row.page), row.text, "", "", ""].map(csv).join(","))];
  await writeFile(join(dir, "to-label.csv"), `${csvRows.join("\n")}\n`, "utf8");
  await writeFile(join(dir, "split.json"), `${JSON.stringify(split, null, 2)}\n`, "utf8");
  return { ruleId, selected: chosen.length, consequenceMatches: selectedWeighted.length, targetedGroup: half, random: half, dev: split.dev.length, frozen: split.frozen.length, candidates: all.length, outputDir: dir, passageIds: chosen.map((row) => row.passageId), rows: chosen };
}

export async function sampleTargeted(options: TargetedOptions = {}) {
  const dataDir = options.dataDir ?? process.env.DATA_DIR ?? DEFAULT_DATA_DIR;
  const ruleIds = options.ruleIds ?? ["defiance-suspension", "pupil-fees"];
  const cards = await loadAllCards(join(process.cwd(), "engine/cards"));
  const results = [];
  for (const ruleId of ruleIds) {
    const card = cards.find((item) => item.id === ruleId);
    if (!card) throw new Error(`No rule card found: ${ruleId}.`);
    const sample = await sampleRule(card, ruleId, { ...options, dataDir });
    const replay = options.replay === false ? null : await replayForRule(dataDir, ruleId, sample.rows);
    results.push({
      ruleId: sample.ruleId,
      selected: sample.selected,
      consequenceMatches: sample.consequenceMatches,
      targetedGroup: sample.targetedGroup,
      random: sample.random,
      dev: sample.dev,
      frozen: sample.frozen,
      candidates: sample.candidates,
      outputDir: sample.outputDir,
      passageIds: sample.passageIds,
      replay,
    });
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
  // npx tsx scripts/sample-targeted.ts [--data-dir <dir>] [--rule mn-recess] [--count 160] [--dev 60]
  const rule = arg("--rule");
  if (rule && !(rule in RULES)) throw new Error(`No targeted sample for ${rule}; known: ${Object.keys(RULES).join(", ")}.`);
  sampleTargeted({
    dataDir: arg("--data-dir"),
    ruleIds: rule ? [rule as keyof typeof RULES] : undefined,
    count: arg("--count") ? Number(arg("--count")) : undefined,
    devCount: arg("--dev") ? Number(arg("--dev")) : undefined,
  })
    .then((results) => results.forEach(({ ruleId, selected, consequenceMatches, targetedGroup, random, dev, frozen, candidates, outputDir, replay }) => {
      console.log(`${ruleId}: ${selected} selected (${targetedGroup} targeted, ${consequenceMatches} consequence matches; ${random} random), ${dev} dev/${frozen} frozen from ${candidates} candidates → ${outputDir}`);
      if (replay) console.log(`${ruleId}: saved predictions for ${replay.predictionsSaved}/${selected}; skipped ${replay.skippedNoAnswer} with no saved answer (REPLAY only).`);
    }))
    .catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
