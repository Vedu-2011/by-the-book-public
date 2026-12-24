// Job 108: two NEW blind AI answer keys for the frozen MN and OK census sets (bench/census/<st>/to-label.csv).
// Blind: each prompt holds only the law and the passage rows (id, passage text, page). No engine level, no finding id,
// no hint which rows the engine flagged. The earlier census keys (bench/census/<st>/labels-*.csv) are never shown.
//   Key "opus":   claude-opus-5-5, system prompt = the census reading guide (bench/census/<st>/GUIDE.md), unchanged.
//   Key "sonnet": claude-sonnet-5-5, a different, shorter prompt written for this job: only the statute text quoted in
//                 the guide plus a two-line scope note; no worked examples, no "common cases" list; JSON answers.
// Writes bench/census-test/<st>/labels-<key>.csv (passageId,label,labeler,words,why) and a spend ledger.
// Resumable: a key whose labels file already exists is skipped. Spend cap via --cap (dollars, default 10).
//   npx tsx scripts/census-test-keys.ts [--cap 10]
import Anthropic from "@anthropic-ai/sdk";
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv } from "@/scripts/census-lib";

type Row = { id: string; text: string; page: string };
type Answer = { id: string; label: "conflict" | "not" | "unclear"; words: string; why: string };
type KeySpec = { id: string; model: string; labeler: string; price: { in: number; out: number } };

const KEYS: KeySpec[] = [
  { id: "opus", model: "claude-opus-5-5", labeler: "Claude Opus 5.5 (blind, census guide prompt)", price: { in: 4, out: 20 } },
  { id: "sonnet", model: "claude-sonnet-5-5", labeler: "Claude Sonnet 5.5 (blind, short statute-only prompt)", price: { in: 2, out: 10 } },
];
const STATES = ["mn", "ok"] as const;
const OUT_ROOT = join(process.cwd(), "bench", "census-test");
const LEDGER = join(OUT_ROOT, "spend.jsonl");

const SCOPE: Record<(typeof STATES)[number], string> = {
  mn: "Scope: Minnesota public school districts and charter schools, every grade, every school year in this set. Only the recess rules in paragraphs (a)-(d) matter here (not the parent notice, the yearly data or meals).",
  ok: "Scope: Oklahoma public elementary schools, full-day kindergarten to grade 5, from the 2026-27 school year (every passage here is from a 2026-27 or later handbook). Only the last sentence of subsection D matters here (recess as discipline), not the 40 minutes.",
};

export function readRows(st: string): Row[] {
  return parseCsv(readFileSync(join("bench", "census", st, "to-label.csv"), "utf8"))
    .map((r) => ({ id: r.id ?? "", text: r["passage text"] ?? "", page: r.page ?? "" }))
    .filter((r) => r.id);
}

/** The statute as quoted in the guide: every "> " line of the guide's law section. */
export function statuteText(guide: string): string {
  const start = guide.indexOf("## The law");
  const end = guide.indexOf("**conflict**", start);
  if (start < 0 || end < 0) throw new Error("Guide has no law section.");
  return guide.slice(start, end).split("\n").filter((l) => l.startsWith(">")).map((l) => l.replace(/^> ?/, "")).join("\n");
}

function opusPrompt(st: string, rows: Row[]) {
  const guide = readFileSync(join("bench", "census", st, "GUIDE.md"), "utf8");
  const csv = ["id,passage text,page", ...rows.map((r) => `${r.id},"${r.text.replace(/"/g, '""')}",${r.page}`)].join("\n");
  return {
    system: guide,
    user: `Here are the rows. Answer every row, following the guide exactly. Instead of CSV, return only a JSON array, one object per row: {"id": "...", "answer": "conflict" | "no conflict" | "cannot tell", "words": "...", "why": "..."}. No other text.\n\n${csv}`,
  };
}

function sonnetPrompt(st: (typeof STATES)[number], rows: Row[]) {
  const guide = readFileSync(join("bench", "census", st, "GUIDE.md"), "utf8");
  const items = rows.map((r) => ({ id: r.id, text: r.text }));
  return {
    system: "You read short excerpts from US school handbooks and decide, for each one, whether its words set out or allow what a given state statute forbids. Read each excerpt on its own and decide from its words alone. Answer \"unclear\" only when the answer turns on a fact the excerpt does not give.",
    user: `STATUTE\n${statuteText(guide)}\n\n${SCOPE[st]}\n\nEXCERPTS (JSON)\n${JSON.stringify(items, null, 1)}\n\nFor every excerpt return one object: {"id": same id, "label": "conflict" | "not" | "unclear", "words": the exact excerpt words your label rests on, or "" if none, "why": one short sentence}. Return only a JSON array with all ${rows.length} objects.`,
  };
}

const LABEL_FROM: Record<string, Answer["label"]> = { conflict: "conflict", "no conflict": "not", not: "not", "cannot tell": "unclear", unclear: "unclear" };

export function parseAnswers(text: string, rows: Row[]): Answer[] {
  const json = text.slice(text.indexOf("["), text.lastIndexOf("]") + 1);
  const raw = JSON.parse(json) as Array<Record<string, unknown>>;
  const byId = new Map<string, Answer>();
  for (const item of raw) {
    const id = String(item.id ?? "");
    const label = LABEL_FROM[String(item.answer ?? item.label ?? "").trim().toLowerCase()];
    if (!label) throw new Error(`Row ${id}: bad label ${JSON.stringify(item.answer ?? item.label)}`);
    byId.set(id, { id, label, words: String(item.words ?? ""), why: String(item.why ?? "") });
  }
  const missing = rows.filter((r) => !byId.has(r.id));
  if (missing.length) throw new Error(`${missing.length} row(s) missing from the answer (first ${missing[0].id}).`);
  return rows.map((r) => byId.get(r.id)!);
}

const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`;

function spentSoFar(): number {
  if (!existsSync(LEDGER)) return 0;
  return readFileSync(LEDGER, "utf8").split("\n").filter(Boolean).reduce((s, l) => s + (JSON.parse(l).usd as number), 0);
}

async function runKey(client: Anthropic, st: (typeof STATES)[number], key: KeySpec, cap: number) {
  const out = join(OUT_ROOT, st, `labels-${key.id}.csv`);
  if (existsSync(out)) { console.log(`${st} ${key.id}: already labelled, skipped`); return; }
  if (spentSoFar() >= cap - 1) throw new Error(`Spend cap: $${spentSoFar().toFixed(4)} of $${cap} used; stopping.`);
  const rows = readRows(st);
  const prompt = key.id === "opus" ? opusPrompt(st, rows) : sonnetPrompt(st, rows);
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const response = await client.messages.create({
      model: key.model, max_tokens: 16000, output_config: { effort: "high" },
      system: prompt.system, messages: [{ role: "user", content: prompt.user }],
    });
    const usd = (response.usage.input_tokens * key.price.in + response.usage.output_tokens * key.price.out) / 1e6;
    appendFileSync(LEDGER, `${JSON.stringify({ at: new Date().toISOString(), state: st, key: key.id, model: key.model, attempt, inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens, stop: response.stop_reason, usd })}\n`);
    if (response.stop_reason !== "end_turn") { console.log(`${st} ${key.id}: stop ${response.stop_reason}, retry`); continue; }
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    try {
      const answers = parseAnswers(text, rows);
      mkdirSync(join(OUT_ROOT, st), { recursive: true });
      writeFileSync(out, ["passageId,label,labeler,words,why", ...answers.map((a) => [a.id, a.label, csvCell(key.labeler), csvCell(a.words), csvCell(a.why)].join(","))].join("\n") + "\n");
      console.log(`${st} ${key.id}: ${answers.length} labels · $${usd.toFixed(4)}`);
      return;
    } catch (error) {
      console.log(`${st} ${key.id}: could not read the answer (${error instanceof Error ? error.message : error}), retry`);
    }
  }
  throw new Error(`${st} ${key.id}: no usable answer after 2 tries.`);
}

async function main() {
  const capIndex = process.argv.indexOf("--cap");
  const cap = capIndex >= 0 ? Number(process.argv[capIndex + 1]) : 10;
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set (load it from .env.local).");
  mkdirSync(OUT_ROOT, { recursive: true });
  const client = new Anthropic();
  for (const st of STATES) for (const key of KEYS) await runKey(client, st, key, cap);
  console.log(`Total spend so far: $${spentSoFar().toFixed(4)} (cap $${cap})`);
}

if (process.argv[1]?.endsWith("census-test-keys.ts")) {
  main().catch((error) => {
    if (error instanceof Anthropic.APIError) console.error(`API error ${error.status}: ${error.message}`);
    else console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
