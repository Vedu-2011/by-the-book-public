// Practice-set report: npx tsx scripts/bench-dev.ts <bench folder> [data dir]. Safe to run as often as you like.
// DEV ONLY: reads bench/<dir>/labels-dev-codex.csv and the dev ids. Never opens the hidden keys.
import { readFileSync } from "node:fs";
import { disagreements, parseKeyCsv, parseLabels, readLevels, scoreKey } from "@/scripts/bench";
const dir = process.argv[2]; const data = process.argv[3] ?? process.env.DATA_DIR ?? "data"; // same fallback as bench.ts
const rows = parseLabels(readFileSync(`bench/${dir}/to-label.csv`, "utf8"));
const split = JSON.parse(readFileSync(`bench/${dir}/split.json`, "utf8")) as { dev: string[] };
const dev = new Set(split.dev);
const key = parseKeyCsv(readFileSync(`bench/${dir}/labels-dev-codex.csv`, "utf8"));
const ids = new Set(rows.map((r) => r.passageId));
const levels = new Map([...readLevels(readFileSync(`${data}/bench-predictions.jsonl`, "utf8"))].filter(([id]) => ids.has(id)));
const s = scoreKey([...dev], key, levels);
console.log(`${dir} DEV: decided ${s.decided} · clear precision ${s.clear.precision} (${s.clear.truePositive}/${s.clear.predicted}) recall ${s.clear.recall} · clear|possible precision ${s.clearOrPossible.precision} recall ${s.clearOrPossible.recall}`);
for (const d of disagreements(rows.filter((r) => dev.has(r.passageId)), key, levels)) console.log(`--- ${d.level} vs ${d.label} ${d.passageId} p${d.page}\n${d.text.slice(0, 700)}`);
