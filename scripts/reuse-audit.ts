import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import { loadReuseCorpus } from "@/pipeline/reuse/load";
import { normalizedWords } from "@/pipeline/reuse/text";
import type { ReuseData } from "@/lib/schema/reuse";

loadEnvConfig(process.cwd());
async function main() {
  const root = process.cwd();
  const dataDir = process.env.DATA_DIR ?? "data";
  const corpus = await loadReuseCorpus(dataDir, root);
  const data = JSON.parse(readFileSync(join(root, "public-data/live/reuse.json"), "utf8")) as ReuseData;
  const selected = data.sentenceFamilies.slice(0, 20);
  const errors: Array<{ familyId: string; docId: string; page: number; wording: string; issue: string }> = [];
  let membersChecked = 0;
  for (const family of selected) for (const member of family.members) {
    membersChecked += 1;
    const page = corpus.readPagesForDoc(member.docId).find((row) => row.page === member.page);
    if (!page) { errors.push({ familyId: family.id, docId: member.docId, page: member.page, wording: member.text, issue: "saved handbook page missing" }); continue; }
    if (!normalizedWords(page.text).includes(member.normalized)) errors.push({ familyId: family.id, docId: member.docId, page: member.page, wording: member.text, issue: "member sentence not found on cited saved page" });
  }
  const result = { selectedFamilies: selected.length, membersChecked, membersMatched: membersChecked - errors.length, familyScore: `${selected.length - new Set(errors.map((e) => e.familyId)).size}/${selected.length}`, errors };
  writeFileSync(join(dataDir, "reuse-work/hand-check.json"), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
