import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { decide } from "@/engine/decide";
import { findHits, CITATIONS } from "@/engine/deadlaw/scan";
import { loadCard } from "@/engine/card-files";
import { isLikelyHandbook, isStaffHandbook } from "@/engine/handbook";
import { DocSchema, PassageSchema, ReadingSchema, SchoolSchema } from "@/lib/schema";
import { findingsSourceVersion } from "@/scripts/findings-source";

type Trap = { id: string; stage: "decision" | "handbook" | "deadlaw"; expected: string | number; why: string; [key: string]: unknown };
type TrapResult = { id: string; stage: Trap["stage"]; expected: string | number; actual: string | number; passed: boolean; why: string };
type TrapReport = { generatedAt: string; sourceFindingsGeneratedAt: string; total: number; passed: number; failed: number; results: TrapResult[] };

export async function runTrapCases(): Promise<TrapReport> {
  const cases = JSON.parse(await readFile(join(process.cwd(), "bench/trap/cases.json"), "utf8")) as Trap[];
  const cards = new Map<string, Awaited<ReturnType<typeof loadCard>>>();
  const results: TrapResult[] = [];
  for (const test of cases) {
    let actual: string | number;
    if (test.stage === "decision") {
      const cardId = String(test.card);
      let card = cards.get(cardId);
      if (!card) { card = await loadCard(cardId); cards.set(cardId, card); }
      const docId = "0123456789abcdef";
      const text = String(test.text);
      const schoolYear = test.schoolYear === undefined ? "2025-26" : test.schoolYear as string | null;
      const doc = DocSchema.parse({ id: docId, cds: "00000000000001", districtCds: "0000000", scope: "school", url: "https://example.test/handbook.pdf", title: String(test.title), schoolYear, fetchedAt: "2026-01-01T00:00:00.000Z", kind: "pdf", pages: 30, textStatus: "ok", lang: "en" });
      const school = SchoolSchema.parse({ cds: "00000000000001", name: "Example School", district: "Example District", districtCds: "0000000", county: "Example", city: "Example", gradeLow: String(test.gradeLow ?? "K"), gradeHigh: String(test.gradeHigh ?? "5"), charter: false, website: null, lat: null, lng: null });
      const passage = PassageSchema.parse({ docId, page: 4, text });
      const reading = ReadingSchema.parse({ verdict: test.verdict ?? "conflict", quote: String(test.quote), isPunishment: test.isPunishment ?? true, gradesNamed: null, safetyExceptionOnly: false, why: "Fixed synthetic reader output for deterministic rule-engine test." });
      const finding = decide({ reading, passage, doc, school, card, documentText: String(test.documentText ?? text), now: "2026-01-01T00:00:00.000Z" });
      actual = finding?.level ?? "none";
    } else if (test.stage === "handbook") {
      const doc = { title: String(test.title), pages: Number(test.pages) };
      const page = PassageSchema.parse({ docId: "0123456789abcdef", page: 1, text: String(test.pageText) });
      actual = isLikelyHandbook(doc, [page]) && !isStaffHandbook(doc.title) ? "included" : "excluded";
    } else {
      const citation = CITATIONS.find((item) => item.id === test.citation);
      if (!citation) throw new Error(`Unknown citation in trap ${test.id}: ${String(test.citation)}`);
      actual = findHits(String(test.text), citation).length;
    }
    results.push({ id: test.id, stage: test.stage, expected: test.expected, actual, passed: actual === test.expected, why: test.why });
  }
  return { generatedAt: new Date().toISOString(), sourceFindingsGeneratedAt: findingsSourceVersion(), total: results.length, passed: results.filter((row) => row.passed).length, failed: results.filter((row) => !row.passed).length, results };
}

if (process.argv[1]?.endsWith("reproduce-traps.ts")) {
  runTrapCases().then(async (report) => {
    console.log(`${report.passed}/${report.total} trap cases passed; ${report.failed} failed.`);
    for (const row of report.results) console.log(`${row.passed ? "PASS" : "FAIL"} ${row.id}: expected ${row.expected}, got ${row.actual}`);
    if (process.argv.includes("--write")) await writeFile(join(process.cwd(), "public-data/live/trap.json"), `${JSON.stringify(report, null, 2)}\n`);
    if (report.failed) process.exitCode = 1;
  }).catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
