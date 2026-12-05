// Law fix, Illinois: which shortlisted play-time passages of handbooks from before 2025-26 have no saved answer yet.
// Those are the passages a live read must cover now that the card starts in 2021-22 (P.A. 102-357). Reads only.
//   npx tsx docs/law-audit/il-unread.ts            → counts
//   npx tsx docs/law-audit/il-unread.ts --doc-ids  → the doc ids to pass to run-engine --doc-ids
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PassageSchema, RuleCardSchema, type Doc } from "@/lib/schema";
import { passagePlan } from "@/scripts/run-engine";
import { passageIdFor } from "@/engine/bench";
import { isLikelyHandbook } from "@/engine/handbook";
import { dataDir } from "@/pipeline/lib/paths";

const IL = join(dataDir(), "states", "il");
const card = RuleCardSchema.parse(JSON.parse(readFileSync(join(process.cwd(), "engine/cards/il-recess.json"), "utf8")));
const docs = readFileSync(join(IL, "documents.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Doc);

let oldDocs = 0;
let passages = 0;
let unread = 0;
const unreadDocs = new Set<string>();
for (const doc of docs) {
  if (doc.textStatus !== "ok" || !doc.schoolYear || doc.schoolYear >= "2025-26" || doc.schoolYear < card.appliesFrom) continue;
  const path = join(IL, "text", `${doc.id}.jsonl`);
  if (!existsSync(path)) continue;
  const pages = readFileSync(path, "utf8").split("\n").filter(Boolean).map((l) => PassageSchema.parse({ docId: doc.id, ...JSON.parse(l) }));
  if (!isLikelyHandbook(doc, pages)) continue;
  oldDocs += 1;
  for (const page of pages) {
    for (const { passage } of passagePlan(page, [card])) {
      passages += 1;
      const key = `${doc.id}:${passage.page}:${card.id}:${passageIdFor(passage, card.id)}`;
      if (!existsSync(join(IL, "recordings", `${encodeURIComponent(key)}.json`))) {
        unread += 1;
        unreadDocs.add(doc.id);
      }
    }
  }
}
if (process.argv.includes("--doc-ids")) process.stdout.write(`${[...unreadDocs].join(",")}\n`);
else process.stdout.write(`${JSON.stringify({ handbooksFrom2021To2025: oldDocs, shortlistedPassages: passages, withoutSavedAnswer: unread, handbooksWithUnread: unreadDocs.size })}\n`);
