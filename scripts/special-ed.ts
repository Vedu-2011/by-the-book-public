// Special-ed upgrade (prompts/special-ed-claude.md): the label set for the DRAFT restraint-seclusion card. Code only, $0.
//   npx tsx scripts/special-ed.ts set [--data-dir <dir>]   → bench/special-ed/to-label.csv + counts.json
//   npx tsx scripts/special-ed.ts read2 [--live]           → reader two (claude-sonnet-5-5, one API call, saved answer reused)
//   npx tsx scripts/special-ed.ts wordings                 → bench/special-ed/wordings.json (the conflict wordings, counted)
// It reads handbooks already saved (no crawl) and never calls a model. The two blind readers label the CSV afterwards.
import { appendFile, readFile, writeFile, mkdir } from "node:fs/promises";
import { loadEnvConfig } from "@next/env";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DocSchema, type Doc, type RuleCard } from "@/lib/schema";
import { loadCard } from "@/engine/card-files";
import { candidatesFor } from "@/scripts/sample-targeted";
import { maskContacts, seededRandom, shuffled } from "@/scripts/census-lib";

export const CARD_ID = "restraint-seclusion";
export const SEED = 20261205;
export const SET_SIZE = 40;
/** At most this many rows come from passages with no limit or exclusion words near them (the likely conflicts). */
export const OPEN_SHARE = 25;
const OUT_DIR = "bench/special-ed";
const DEFAULT_DATA_DIR = "data";

export type Row = { passageId: string; docId: string; page: number; text: string };
export type Kind = "open" | "guarded";

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** One row per wording: the same boilerplate in many district files counts once (the first one kept). */
export function distinctByText<T extends Pick<Row, "text">>(rows: readonly T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = squash(row.text);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** "guarded" = the passage holds a limit (override), an exclusion or a maybe word, so the code alone can never make it clear. */
export function kindOf(text: string, card: Pick<RuleCard, "overrides" | "ignore" | "maybeWhen">): Kind {
  const t = squash(text);
  const has = (term: string) => t.includes(squash(term));
  const guarded = card.overrides.some(has) || card.ignore.some(has) || card.maybeWhen.some((rule) => rule.phrases.some(has));
  return guarded ? "guarded" : "open";
}

/** Seeded pick: up to `openShare` open rows, the rest guarded (and open again if guarded runs out). */
export function pickSet<T extends Pick<Row, "text">>(rows: readonly T[], card: Pick<RuleCard, "overrides" | "ignore" | "maybeWhen">,
  size = SET_SIZE, openShare = OPEN_SHARE, seed = SEED): T[] {
  const random = seededRandom(seed);
  const open = shuffled(rows.filter((row) => kindOf(row.text, card) === "open"), random);
  const guarded = shuffled(rows.filter((row) => kindOf(row.text, card) === "guarded"), random);
  const fromOpen = open.slice(0, openShare);
  const fromGuarded = guarded.slice(0, size - fromOpen.length);
  const topUp = open.slice(fromOpen.length, fromOpen.length + size - fromOpen.length - fromGuarded.length);
  return shuffled([...fromOpen, ...fromGuarded, ...topUp], random);
}

const csv = (value: string) => `"${value.replaceAll('"', '""')}"`;

export function toLabelCsv(rows: readonly (Row & { url: string; schoolYear: string })[]): string {
  const header = "row,passageId,docId,page,schoolYear,url,text,label,labeler,date";
  const lines = rows.map((row, i) => [String(i + 1), row.passageId, row.docId, String(row.page), row.schoolYear, row.url, maskContacts(row.text), "", "", ""].map(csv).join(","));
  return `${[header, ...lines].join("\n")}\n`;
}

async function docsById(dataDir: string): Promise<Map<string, Doc>> {
  const out = new Map<string, Doc>();
  for (const file of ["documents.jsonl", "manual/documents.jsonl"]) {
    const text = await readFile(join(dataDir, file), "utf8").catch(() => "");
    for (const line of text.split("\n")) if (line.trim()) { const doc = DocSchema.parse(JSON.parse(line)); out.set(doc.id, doc); }
  }
  return out;
}

export async function buildSet(dataDir = DEFAULT_DATA_DIR) {
  const card = await loadCard(CARD_ID, join(process.cwd(), "engine/cards/drafts"));
  const all = await candidatesFor(dataDir, card);
  const distinct = distinctByText(all);
  const docs = await docsById(dataDir);
  const chosen = pickSet(distinct, card).map((row) => ({ ...row, url: docs.get(row.docId)?.url ?? "", schoolYear: docs.get(row.docId)?.schoolYear ?? "" }));
  const counts = {
    card: CARD_ID,
    seed: SEED,
    shortlistedPassages: all.length,
    handbooks: new Set(all.map((row) => row.docId)).size,
    distinctWordings: distinct.length,
    open: distinct.filter((row) => kindOf(row.text, card) === "open").length,
    guarded: distinct.filter((row) => kindOf(row.text, card) === "guarded").length,
    openHandbooks: new Set(all.filter((row) => kindOf(row.text, card) === "open").map((row) => row.docId)).size,
    inSet: chosen.length,
    inSetOpen: chosen.filter((row) => kindOf(row.text, card) === "open").length,
  };
  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(join(OUT_DIR, "to-label.csv"), toLabelCsv(chosen), "utf8");
  await writeFile(join(OUT_DIR, "counts.json"), `${JSON.stringify(counts, null, 2)}\n`, "utf8");
  return counts;
}

export const READER_TWO_MODEL = "claude-sonnet-5-5";
const PRICE = { in: 2, out: 10 }; // USD per million tokens (same table as scripts/compile.ts)
const ANSWER_FILE = join(OUT_DIR, "reader2-answer.json");

/** Reader two sees exactly what reader one saw: the guide and the CSV, nothing else. */
export function readerPrompt(guide: string, setCsv: string): string {
  return [
    "You are a blind label reader. Below are a label guide and a CSV of 40 handbook passages. Follow the guide exactly.",
    "Reply with ONLY the CSV file labels-sonnet.csv: header row,passageId,label,why then exactly 40 lines in row order,",
    "every field in double quotes, label exactly one of: conflict, no conflict, cannot tell.",
    "", "=== GUIDE.md ===", guide, "", "=== to-label.csv ===", setCsv,
  ].join("\n");
}

/** Strips a ``` fence if the model wrapped the CSV in one. */
export function csvFromAnswer(text: string): string {
  return `${text.trim().replace(/^```[a-z]*\n/i, "").replace(/\n```$/, "").trim()}\n`;
}

type Client = { messages: { create(i: { model: string; max_tokens: number; messages: Array<{ role: "user"; content: string }> }): Promise<{ content: Array<{ type: string; text?: string }>; usage: { input_tokens: number; output_tokens: number } }> } };

/** Wordings both blind readers called conflict, counted over every shortlisted passage (docs/SPECIAL-ED.md). */
export const WORDINGS: Record<string, RegExp> = {
  proneTreatedAsAllowed: /if a prone restraint (?:technique )?is used/i,
  violentPersonSelfOthersProperty: /reasonable restraint of a violent person/i,
  necessaryToProtectOthers: /necessary to protect others, physical restraint may be used/i,
};

export function countWordings(rows: readonly Row[]) {
  return Object.fromEntries(Object.entries(WORDINGS).map(([name, re]) => {
    const hit = rows.filter((row) => re.test(row.text));
    return [name, { passages: hit.length, handbooks: new Set(hit.map((row) => row.docId)).size }];
  }));
}

export async function writeWordings(dataDir = DEFAULT_DATA_DIR) {
  const card = await loadCard(CARD_ID, join(process.cwd(), "engine/cards/drafts"));
  const rows = await candidatesFor(dataDir, card);
  const out = { card: CARD_ID, shortlistedPassages: rows.length, wordings: countWordings(rows) };
  await writeFile(join(OUT_DIR, "wordings.json"), `${JSON.stringify(out, null, 2)}\n`, "utf8");
  return out;
}

export async function readerTwo(live: boolean, dataDir = DEFAULT_DATA_DIR) {
  const saved = await readFile(ANSWER_FILE, "utf8").then((t) => JSON.parse(t) as { text: string; costUsd: number }).catch(() => null);
  if (saved) return { ...saved, reused: true };
  if (!live) throw new Error("No saved reader-two answer; run with --live (paid, takes the PAID-API LOCK).");
  loadEnvConfig(process.cwd());
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is required for --live.");
  const prompt = readerPrompt(await readFile(join(OUT_DIR, "GUIDE.md"), "utf8"), await readFile(join(OUT_DIR, "to-label.csv"), "utf8"));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const imported = require("@anthropic-ai/sdk") as { default?: new (o: { apiKey: string }) => Client };
  const Anthropic = (imported.default ?? imported) as unknown as new (o: { apiKey: string }) => Client;
  const res = await new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }).messages.create({ model: READER_TWO_MODEL, max_tokens: 8000, messages: [{ role: "user", content: prompt }] });
  const costUsd = (res.usage.input_tokens * PRICE.in + res.usage.output_tokens * PRICE.out) / 1e6;
  const text = res.content.map((part) => part.text ?? "").join("");
  const out = { model: READER_TWO_MODEL, at: new Date().toISOString(), inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens, costUsd, text };
  await writeFile(ANSWER_FILE, `${JSON.stringify(out, null, 2)}\n`, "utf8");
  await writeFile(join(OUT_DIR, "labels-sonnet.csv"), csvFromAnswer(text), "utf8");
  await mkdir(dataDir, { recursive: true });
  await appendFile(join(dataDir, "ai-ledger.jsonl"), `${JSON.stringify({ at: out.at, name: "special-ed reader two", model: READER_TWO_MODEL, inputTokens: out.inputTokens, outputTokens: out.outputTokens, costUsd })}\n`);
  return { ...out, reused: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
  if (process.argv[2] === "read2") {
    readerTwo(process.argv.includes("--live"), arg("--data-dir")).then((r) => console.log(`reader two: ${r.reused ? "saved answer" : "live"} · $${r.costUsd.toFixed(4)}`)).catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
  } else if (process.argv[2] === "wordings") {
    writeWordings(arg("--data-dir")).then((out) => console.log(JSON.stringify(out))).catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
  } else if (process.argv[2] !== "set") throw new Error("Usage: npx tsx scripts/special-ed.ts set | read2 [--live] | wordings [--data-dir <dir>]");
  else buildSet(arg("--data-dir")).then((counts) => console.log(JSON.stringify(counts))).catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
}
