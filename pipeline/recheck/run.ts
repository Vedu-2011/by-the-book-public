import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { PoliteClient } from "@/pipeline/lib/http";
import { downloadUrlOf, sniffKind } from "@/pipeline/fetch/run";
import { extractDocx, extractHtml, extractPdf, type Extracted } from "@/pipeline/text/extract";
import { downloadStatus, quoteStatus, type RecheckStatus } from "@/pipeline/recheck/status";

type Finding = { id: string; docId: string; quote: string; status?: string; level?: string };
type Doc = { id: string; url: string; kind: "pdf" | "html" | "docx" | "gdoc"; title?: string };
type ResultFile = { findings?: Finding[]; docs?: Doc[] };
type Row = { findingId: string; handbookId: string; url: string; checkedOn: string; status: RecheckStatus };

async function jsonFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await jsonFiles(path));
    else if (entry.name.endsWith(".json")) out.push(path);
  }
  return out;
}

export async function runNightlyRecheck(now = new Date()): Promise<Row[]> {
  const checkedOn = now.toISOString().slice(0, 10);
  const files = [...await jsonFiles(join(process.cwd(), "public-data/live/results")),
    ...await jsonFiles(join(process.cwd(), "public-data/live/states/il/results"))];
  const targets = new Map<string, { doc: Doc; findings: Map<string, Finding> }>();
  for (const file of files) {
    let result: ResultFile;
    try { result = JSON.parse(await readFile(file, "utf8")) as ResultFile; } catch { continue; }
    const findings = (result.findings ?? []).filter((finding) => finding.status !== "hidden" && finding.status !== "fixed");
    for (const doc of result.docs ?? []) {
      if (!findings.length) continue;
      const current = targets.get(doc.url) ?? { doc, findings: new Map<string, Finding>() };
      for (const finding of findings) if (finding.docId === doc.id) current.findings.set(finding.id, finding);
      targets.set(doc.url, current);
    }
  }
  const client = new PoliteClient({ cacheDir: join(tmpdir(), "by-the-book-recheck", checkedOn, randomUUID()), minIntervalMs: 1000 });
  const items = [...targets.values()].sort((a, b) => a.doc.url.localeCompare(b.doc.url));
  const rowsByItem: Row[][] = Array.from({ length: items.length }, () => []);
  let next = 0;
  async function checkItem(index: number): Promise<void> {
    const { doc, findings } = items[index]!;
    // Share one client so its per-host lanes enforce the crawl gap across workers.
    const download = await client.get(downloadUrlOf(doc.url, doc.kind));
    let status: RecheckStatus = "could not read";
    if (!download.ok) {
      status = downloadStatus(download.status);
    } else {
      const kind = sniffKind(download.body, download.contentType);
      let extracted: Extracted | null = null;
      try {
        extracted = kind === "pdf" ? await extractPdf(download.body) : kind === "docx" ? await extractDocx(download.body) : kind === "html" ? extractHtml(download.body) : null;
      } catch {
        extracted = null;
      }
      if (extracted?.textStatus === "ok") {
        const text = extracted.pages.map((page) => page.text).join("\n");
        for (const finding of findings.values()) {
          rowsByItem[index]!.push({ findingId: finding.id, handbookId: finding.docId, url: doc.url, checkedOn,
            status: quoteStatus(text, finding.quote) });
        }
        return;
      }
    }
    for (const finding of findings.values()) rowsByItem[index]!.push({ findingId: finding.id, handbookId: finding.docId, url: doc.url, checkedOn, status });
  }
  await Promise.all(Array.from({ length: Math.min(8, items.length) }, async () => {
    for (;;) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      await checkItem(index);
    }
  }));
  return rowsByItem.flat();
}

if (process.argv[1]?.endsWith("pipeline/recheck/run.ts")) {
  runNightlyRecheck().then(async (rows) => {
    const output = join(process.cwd(), "pipeline/recheck/results.json");
    await writeFile(output, `${JSON.stringify({ checkedAt: new Date().toISOString(), rows }, null, 2)}\n`);
    console.log(`${rows.length} finding checks written to ${output}`);
  }).catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
