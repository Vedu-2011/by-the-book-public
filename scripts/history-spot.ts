// Hand check for the time machine (docs/HISTORY.md): for the first N handbooks that have saved copies, compare what
// scripts/history.ts recorded with the Archive's own pages, using different Archive URLs and a simpler text test.
//   1. The Archive's timemap list (web.archive.org/web/timemap/json) must list every copy we picked, by timestamp.
//   2. Each picked copy is fetched again through the Archive's display link ("if_", not the raw "id_" link we used),
//      and the quote's first 6 and last 6 words are looked for with a plain lowercase search.
// Prints a table and the disagreements. Writes $DATA_DIR/history/spot.json. Safe to re-run (answers are cached).
import fs from "node:fs";
import path from "node:path";
import { WAYBACK_HOST } from "@/engine/archive/cdx";
import { matchForm } from "@/engine/archive/match";
import type { HistoryCopy } from "@/lib/schema";
import { buildTargets } from "@/pipeline/history/targets";
import { dataDir, REPO_ROOT } from "@/pipeline/lib/paths";
import { ArchiveClient } from "./archive/fetch";
import { readCopy } from "./archive/read-copy";

type ChecksFile = { rows: Record<string, { copies: HistoryCopy[]; copiesSaved: number }> };
type CdxFile = { links: Record<string, { link: string; snapshots: { timestamp: string; original: string }[] }> };

const dir = path.join(dataDir(), "history");
const read = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as T;

async function main(): Promise<void> {
  const n = Number(process.argv[2] ?? 20);
  const client = new ArchiveClient(path.join(dataDir(), "archive", "cache"), (l) => process.stdout.write(`${l}\n`));
  const targets = buildTargets(REPO_ROOT);
  const checks = read<ChecksFile>("checks.json");
  const cdx = read<CdxFile>("cdx.json");
  const links = [...new Set(targets.map((t) => t.linkKey))].filter((k) => (cdx.links[k]?.snapshots.length ?? 0) > 0).slice(0, n);
  const out: unknown[] = [];
  let agree = 0;
  let disagree = 0;
  for (const k of links) {
    const { link, snapshots } = cdx.links[k];
    const tm = await client.get(`https://${WAYBACK_HOST}/web/timemap/json?url=${encodeURIComponent(link)}`);
    const listed = new Set<string>();
    if (tm.ok) for (const row of JSON.parse(tm.body.toString("utf8") || "[]") as string[][]) if (/^\d{14}$/.test(row[1] ?? "")) listed.add(row[1]);
    const rows = targets.filter((t) => t.linkKey === k);
    for (const t of rows) {
      for (const c of checks.rows[t.id]?.copies ?? []) {
        const original = snapshots.find((s) => s.timestamp === c.timestamp)?.original ?? link;
        const shown = await client.get(`https://${WAYBACK_HOST}/web/${c.timestamp}if_/${original}`);
        const text = shown.ok ? await readCopy(shown.body, shown.contentType) : null;
        const words = matchForm(t.quote).split(" ");
        const hay = text?.readable ? ` ${matchForm(text.pages.map((p) => p.text).join("\n"))} ` : null;
        const head = words.slice(0, 6).join(" ");
        const tail = words.slice(-6).join(" ");
        const simple = hay === null ? "could not read" : hay.includes(` ${head} `) && hay.includes(` ${tail} `) ? "present" : "not present";
        const inTimemap = tm.ok ? listed.has(c.timestamp) : null;
        // A "could not read" from the main run is not compared (it made no claim); a topic-less page is also unreadable there.
        const comparable = c.mark !== "could not read" && simple !== "could not read";
        const ok = inTimemap !== false && (!comparable || simple === c.mark);
        if (ok) agree += 1;
        else disagree += 1;
        out.push({ link, row: t.id, date: c.date, recorded: c.mark, simple, inTimemap, ok });
        process.stdout.write(`${ok ? "OK  " : "DIFF"} ${c.date} recorded=${c.mark.padEnd(14)} simple=${simple.padEnd(14)} timemap=${inTimemap} ${link.slice(0, 90)}\n`);
      }
    }
  }
  fs.writeFileSync(path.join(dir, "spot.json"), `${JSON.stringify({ handbooks: links.length, agree, disagree, rows: out }, null, 2)}\n`);
  process.stdout.write(`\nspot: ${links.length} handbooks, ${agree} copies agree, ${disagree} differ\n`);
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`);
  process.exitCode = 1;
});
