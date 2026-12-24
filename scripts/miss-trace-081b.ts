// Job 093: trace each key conflict By the Book missed in round 3 (job 081b) through the engine's stages.
// Read only and $0: it replays the SAVED reader answers (no model calls), never writes findings, and changes no engine code.
// Usage: npx tsx scripts/miss-trace-081b.ts > /tmp/btbx2-093/trace.json
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { DocSchema, type Doc, type Passage, type RuleCard, type School } from "@/lib/schema";
import { loadCard } from "@/engine/card-files";
import { pageLines, shortlistLines, matchTerm } from "@/engine/retrieve";
import { readPassageForCards } from "@/engine/reader";
import { decide } from "@/engine/decide";
import { validateReading } from "@/engine/validate";
import { passageIdFor } from "@/engine/bench";
import { isLikelyHandbook } from "@/engine/handbook";
import { readSchoolList } from "@/engine/schools";
import { sameSentence } from "@/engine/bench/whole-v2";
import { STATES, type StateCode } from "@/scripts/whole-v2-pick";
import { cardApplies } from "@/scripts/run-engine";

type Item = { quote: string; page: number; status: string };
type Flag = { quote: string; page: number; call: string };
type DetailDoc = { docId: string; state: StateCode; stratum: string; title: string; agreedRecess: Item[]; "by-the-book": Flag[]; "plain-ai": Flag[] };

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
const low = (s: string) => tidy(s).toLowerCase();

async function readJsonl<T>(path: string): Promise<T[]> {
  try { return (await readFile(path, "utf8")).split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l) as T); }
  catch { return []; }
}

async function pagesOf(textDir: string, docId: string): Promise<Passage[]> {
  const rows = await readJsonl<{ page: number; text: string }>(join(textDir, `${docId}.jsonl`));
  return rows.map((r) => ({ docId, page: r.page, text: r.text }));
}

/** Schools the published results tie to this handbook (public-data results files are per school). */
async function schoolsOf(state: StateCode, docId: string, all: School[]): Promise<School[]> {
  const { readdir } = await import("node:fs/promises");
  const dir = join(process.cwd(), STATES[state].results);
  const cds = new Set<string>();
  for (const name of (await readdir(dir)).filter((n) => n.endsWith(".json"))) {
    const r = JSON.parse(await readFile(join(dir, name), "utf8")) as { cds: string; docs: Array<{ id: string }> };
    if (r.docs.some((d) => d.id === docId)) cds.add(r.cds);
  }
  return all.filter((s) => cds.has(s.cds));
}

/** The longest run of the quote's words found on one tidy line, as a share of the quote (handles quotes split over lines). */
function linesHolding(lines: string[], quote: string): number[] {
  const q = low(quote);
  const hits: number[] = [];
  lines.forEach((line, i) => { const l = low(line); if (l.includes(q) || q.includes(l) && l.length > 12) hits.push(i); });
  if (hits.length) return hits;
  const head = q.slice(0, 30);
  lines.forEach((line, i) => { if (low(line).includes(head)) hits.push(i); });
  return hits;
}

async function trace(doc: DetailDoc, item: Item, card: RuleCard, docRecord: Doc | undefined, schools: School[]) {
  const s = STATES[doc.state];
  const pages = await pagesOf(s.text, doc.docId);
  const page = pages.find((p) => p.page === item.page);
  const out: Record<string, unknown> = { docId: doc.docId, state: doc.state, stratum: doc.stratum, title: doc.title, page: item.page, quote: item.quote };
  // Stage 1: text extraction.
  const inText = !!page && low(page.text).includes(low(item.quote));
  const lines = page ? pageLines(page) : [];
  const lineIdx = linesHolding(lines, item.quote);
  out.extraction = { pageSaved: !!page, quoteInPageText: inText, quoteLines: lineIdx.map((i) => lines[i]) };
  out.handbookFilter = docRecord ? isLikelyHandbook(docRecord, pages) : "no doc record";
  out.schools = schools.map((sc) => ({ cds: sc.cds, grades: `${sc.gradeLow}-${sc.gradeHigh}`, cardApplies: cardApplies(sc, card) }));
  if (!page) return out;
  // Stage 2: passage finder (code prefilter).
  const picks = shortlistLines(page, card);
  const covering = picks.filter((p) => lineIdx.some((i) => p.start <= i && i <= p.end) || low(p.passage.text).includes(low(item.quote)));
  const mode = card.find.match ?? "substring";
  out.finder = {
    picksOnPage: picks.length,
    picksCoveringQuote: covering.length,
    quoteLineHasMust: lineIdx.map((i) => card.find.must.every((t) => matchTerm(lines[i], t, mode, true))
      && (!card.find.mustAny || card.find.mustAny.some((t) => matchTerm(lines[i], t, mode, true)))),
    nearWithin2Lines: lineIdx.map((i) => card.find.near.filter((t) => matchTerm(lines.slice(Math.max(0, i - 2), i + 3).join(" "), t, mode, false))),
    quoteHasMust: card.find.must.every((t) => matchTerm(item.quote, t, mode, true))
      && (!card.find.mustAny || card.find.mustAny.some((t) => matchTerm(item.quote, t, mode, true))),
    quoteNearTerms: card.find.near.filter((t) => matchTerm(item.quote, t, mode, false)),
  };
  // Stages 3–5: reader (saved answer), card scope / exclusions (validate), code rule (decide).
  const school = schools.find((sc) => cardApplies(sc, card)) ?? schools[0];
  const reads = [];
  for (const pick of covering) {
    const key = `${doc.docId}:${pick.passage.page}:${card.id}:${passageIdFor(pick.passage, card.id)}`;
    const reading = (await readPassageForCards([card], new Map([[card.id, key]]), pick.passage.text, { mode: "replay", recordingsDir: join(s.dataDir, "recordings") })).get(card.id)!;
    const v = docRecord && school ? validateReading(reading, pick.passage, docRecord, school, card, pages.map((p) => p.text).join("\n")) : null;
    const finding = docRecord && school ? decide({ reading, passage: pick.passage, doc: docRecord, school, card, documentText: pages.map((p) => p.text).join("\n") }) : null;
    reads.push({
      passage: pick.passage.text,
      reading: { verdict: reading.verdict, isPunishment: reading.isPunishment, safetyExceptionOnly: reading.safetyExceptionOnly, quote: reading.quote, why: (reading as { reason?: string; why?: string }).reason ?? (reading as { why?: string }).why },
      readerQuoteIsThisSentence: sameSentence(reading.quote, item.quote),
      validation: v && { checks: v.checks, ignored: v.ignored, reasons: v.reasons, unknownScope: v.unknownScope },
      decided: finding ? { level: finding.level, quote: finding.quote } : null,
    });
  }
  out.reads = reads;
  return out;
}

async function main() {
  const details = JSON.parse(await readFile("data/bench/whole-handbook-v2/details.json", "utf8")) as DetailDoc[];
  const results: unknown[] = [];
  for (const state of Object.keys(STATES) as StateCode[]) {
    const s = STATES[state];
    const card = await loadCard(s.ruleId);
    const docs = new Map((await readJsonl<unknown>(join(s.dataDir, "documents.jsonl"))).map((raw) => { const d = DocSchema.parse(raw); return [d.id, d] as const; }));
    const allSchools = (await readSchoolList(s.dataDir)) ?? [];
    for (const doc of details.filter((d) => d.state === state)) {
      const caught = doc["by-the-book"].filter((f) => f.call === "right");
      for (const item of doc.agreedRecess.filter((i) => i.status === "conflict")) {
        if (caught.some((f) => sameSentence(f.quote, item.quote))) continue;
        const schools = await schoolsOf(state, doc.docId, allSchools);
        const t = await trace(doc, item, card, docs.get(doc.docId), schools);
        t.plainAiCaught = doc["plain-ai"].some((f) => f.call === "right" && sameSentence(f.quote, item.quote));
        t.btbOtherFlagsInDoc = doc["by-the-book"].map((f) => ({ page: f.page, call: f.call, quote: f.quote.slice(0, 120) }));
        results.push(t);
      }
    }
  }
  console.log(JSON.stringify(results, null, 2));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
