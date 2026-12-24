import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import { liveClient } from "@/scripts/baseline-ai";
import { pickHeldOut } from "@/scripts/whole-v2-pick";
import { estimate, runKeys, runPlain } from "@/scripts/whole-v2-run";
import { docs } from "@/scripts/whole-v2-docs";
import { pool } from "@/scripts/whole-v2-pool";
import { score } from "@/scripts/whole-v2-score";

// Whole-handbook test, round 3 (job 081b; data/bench/whole-handbook-v2/README.md).
//   npx tsx scripts/whole-v2.ts pick            $0: the 100 held-out handbooks (picked.json)
//   npx tsx scripts/whole-v2.ts estimate        $0: prompt sizes and cost estimate
//   npx tsx scripts/whole-v2.ts plain [--live]  plain AI (round 2 question + law text) on every whole handbook
//   npx tsx scripts/whole-v2.ts keys [--live]   the two blind answer keys (needs plain AI's saved answers)
//   npx tsx scripts/whole-v2.ts score           $0: results.json, details.json, disagreements.csv
//   npx tsx scripts/whole-v2.ts pool            $0: the handbook catch rate weighted back to the pool (pool-rate.json)
//   npx tsx scripts/whole-v2.ts docs            $0: the Devpost paragraph and result line

loadEnvConfig(process.cwd());

export const OUT = join(process.cwd(), "data/bench/whole-handbook-v2");
const writeJson = (path: string, value: unknown) => writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");

async function pick() {
  const picked = await pickHeldOut();
  await mkdir(OUT, { recursive: true });
  await writeJson(join(OUT, "picked.json"), picked);
  console.log(`excluded ids from bench/: ${picked.excludedIds}`);
  for (const [s, p] of Object.entries(picked.pools)) console.log(`${s}: in scope ${p.inScope} · known pool ${p.known} · clean pool ${p.clean} · skipped ${p.skipped} · no text ${p.noText}`);
  console.log(`allocation known ${JSON.stringify(picked.allocation.known)} clean ${JSON.stringify(picked.allocation.clean)} · picked ${picked.docs.length}`);
}

const live = () => (process.argv.includes("--live") ? liveClient() : null);
const commands: Record<string, () => Promise<void>> = { pick, estimate, plain: () => runPlain(live()), keys: () => runKeys(live()), score, pool, docs };
const cmd = process.argv[2] ?? "";
if (!commands[cmd]) { console.error(`usage: npx tsx scripts/whole-v2.ts ${Object.keys(commands).join("|")}`); process.exit(1); }
commands[cmd]().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
