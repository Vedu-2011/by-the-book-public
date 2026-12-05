import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { changedHistoryReport } from "@/pipeline/alarm/watch";
import type { CitationSection, HandbookDetail } from "@/pipeline/alarm/build";

async function main() {
  const root = process.cwd();
  const citations = JSON.parse(await readFile(join(root, "public-data/live/citations.json"), "utf8")) as { sections: CitationSection[] };
  const dir = join(root, "public-data/live/citations");
  const entries = await readdir(dir);
  const details: Record<string, HandbookDetail[]> = {};
  for (const file of entries.filter((name) => name.endsWith(".json"))) {
    const row = JSON.parse(await readFile(join(dir, file), "utf8")) as { citationId: string; handbooks: HandbookDetail[] };
    details[row.citationId] = row.handbooks;
  }
  const fixture = process.argv.includes("--fixture");
  const input = fixture
    ? await readFile(join(root, "tests/pipeline/alarm/fixtures/49056-old-history.tsv"), "utf8")
    : await readFile(process.env.CA_LAW_SECTION_TBL ?? "/tmp/LAW_SECTION_TBL.dat", "utf8");
  const report = changedHistoryReport({ sections: citations.sections, details, table: input });
  if (fixture && !report.includes("EDC 49056")) throw new Error("Fixture did not report the expected Education Code 49056 history change.");
  if (fixture) {
    process.stdout.write(report);
  } else {
    const out = join(root, "docs/law-watch/latest.md");
    await writeFile(out, report || "No cited California history lines changed.\n");
    console.log(report ? `Wrote history changes to ${out}` : "No cited California history lines changed.");
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
