import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildAlarm, type CitationSection, type HandbookDetail } from "@/pipeline/alarm/build";

const live = join(process.cwd(), "public-data/live");

async function main() {
  const citations = JSON.parse(await readFile(join(live, "citations.json"), "utf8")) as { sections: CitationSection[] };
  const detailDir = join(live, "citations");
  const details: Record<string, HandbookDetail[]> = {};
  for (const file of await readdir(detailDir)) {
    if (!file.endsWith(".json")) continue;
    const section = JSON.parse(await readFile(join(detailDir, file), "utf8")) as { citationId: string; handbooks: HandbookDetail[] };
    details[section.citationId] = section.handbooks;
  }
  const result = buildAlarm(citations.sections, details);
  const alarmDir = join(live, "alarm");
  await mkdir(alarmDir, { recursive: true });
  const detailFiles = new Set<string>();
  for (const [citationId, handbooks] of Object.entries(result.sectionDetails)) {
    const file = `${citationId}.json`;
    detailFiles.add(file);
    await writeFile(join(alarmDir, file), JSON.stringify({ citationId, handbooks }) + "\n");
  }
  for (const file of await readdir(alarmDir)) {
    if (file.endsWith(".json") && !detailFiles.has(file)) await unlink(join(alarmDir, file));
  }
  const summary = {
    generatedAt: result.generatedAt,
    notice: result.notice,
    totals: result.totals,
    sections: result.sections,
  };
  const summaryText = JSON.stringify(summary) + "\n";
  await writeFile(join(live, "alarm.json"), summaryText);
  const sizes = { summaryBytes: Buffer.byteLength(summaryText), detailFiles: detailFiles.size };
  console.log(JSON.stringify({ totals: result.totals, sections: result.sections.length, ...sizes }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
