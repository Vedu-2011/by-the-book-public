// Local-only labeling page for bench/to-label.csv. Run: `npm run label` (this computer) or `npm run label -- --phone`
// (also reachable from a phone on the same Wi-Fi). Never deployed: it lives outside app/, .vercelignore drops tools/,
// and it refuses to start on Vercel. It never shows what the AI decided (the accuracy test must be blind).
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isLabel, pacificDay, parseLabelCsv, resumeIndex, serializeLabelCsv, withLabel, type LabelRow } from "./csv";

export const LABEL_PORT = 3014;
const MAX_BODY_BYTES = 2000;

export interface LabelServerOptions {
  csvPath: string;
  dataDir: string;
  cardsDir: string;
  token: string;
  labeler?: string;
  now?: () => Date;
}

interface DocInfo {
  schoolYear: string | null;
  url: string | null;
}

interface RuleInfo {
  title: string;
  plain: string;
  cite: string;
}

/** School year + link per handbook, from the pipeline's documents files (last line wins). Missing files are fine. */
function loadDocInfo(dataDir: string): Map<string, DocInfo> {
  const info = new Map<string, DocInfo>();
  for (const file of ["documents.jsonl", "manual/documents.jsonl"]) {
    const full = path.join(dataDir, file);
    if (!existsSync(full)) continue;
    for (const line of readFileSync(full, "utf8").split("\n")) {
      if (!line.trim()) continue;
      try {
        const doc = JSON.parse(line) as { id?: string; schoolYear?: string | null; url?: string };
        if (doc.id) info.set(doc.id, { schoolYear: doc.schoolYear ?? null, url: doc.url ?? null });
      } catch {
        // A broken line only loses the school year for that handbook.
      }
    }
  }
  return info;
}

/** The rules that are switched on (the passages were drawn for these). */
function loadRules(cardsDir: string): RuleInfo[] {
  if (!existsSync(cardsDir)) return [];
  return readdirSync(cardsDir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(path.join(cardsDir, f), "utf8")) as { status: string; title: string; plain: { en: string }; law: { cite: string } })
    .filter((card) => card.status === "on")
    .map((card) => ({ title: card.title, plain: card.plain.en, cite: card.law.cite }));
}

function send(res: ServerResponse, status: number, body: string, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(body);
}

async function readBody(req: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function createLabelServer(options: LabelServerOptions): Server {
  const labeler = options.labeler ?? "Vedhanth";
  const now = options.now ?? (() => new Date());
  const docs = loadDocInfo(options.dataDir);
  const rules = loadRules(options.cardsDir);
  const page = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "page.html"), "utf8");
  let writing: Promise<unknown> = Promise.resolve();

  const readRows = async (): Promise<LabelRow[]> => parseLabelCsv(await readFile(options.csvPath, "utf8"));

  // Re-read from disk on every save so nothing else's edit is lost; one save at a time; write-then-rename so a
  // crash never leaves half a file.
  const save = (passageId: string, label: unknown) => {
    const task = writing.then(async () => {
      const rows = withLabel(await readRows(), passageId, label === null ? null : isLabel(label) ? label : fail(), labeler, pacificDay(now()));
      const tmp = `${options.csvPath}.saving`;
      await writeFile(tmp, serializeLabelCsv(rows), "utf8");
      await rename(tmp, options.csvPath);
      return rows.filter((r) => r.label).length;
    });
    writing = task.catch(() => undefined);
    return task;
  };

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (url.searchParams.get("t") !== options.token) return send(res, 403, JSON.stringify({ error: "Open the link printed in the terminal." }));

      if (req.method === "GET" && url.pathname === "/") {
        return send(res, 200, page.replace("__TOKEN__", options.token), "text/html; charset=utf-8");
      }
      if (req.method === "GET" && url.pathname === "/api/items") {
        const rows = await readRows();
        const items = rows.map((r) => {
          const doc = docs.get(r.docId);
          return { passageId: r.passageId, page: Number(r.page), text: r.text, schoolYear: doc?.schoolYear ?? null, fileUrl: doc?.url ?? null, label: r.label || null };
        });
        return send(res, 200, JSON.stringify({ rules, items, start: resumeIndex(rows) }));
      }
      if (req.method === "POST" && url.pathname === "/api/label") {
        const raw = await readBody(req);
        if (raw === null) return send(res, 413, JSON.stringify({ error: "Too big." }));
        const body = JSON.parse(raw) as { passageId?: unknown; label?: unknown };
        if (typeof body.passageId !== "string") return send(res, 400, JSON.stringify({ error: "No passage." }));
        const done = await save(body.passageId, body.label ?? null);
        return send(res, 200, JSON.stringify({ ok: true, done }));
      }
      return send(res, 404, JSON.stringify({ error: "Not found." }));
    } catch (error) {
      return send(res, 400, JSON.stringify({ error: error instanceof Error ? error.message : "Could not save." }));
    }
  });
}

function fail(): never {
  throw new Error("Label must be conflict, not or unclear.");
}

function lanAddress(): string | null {
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === "IPv4" && !a.internal) return a.address;
  }
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    console.error("The label page is for this computer only. It does not run on a server.");
    process.exit(1);
  }
  const phone = process.argv.includes("--phone");
  const root = process.cwd();
  const csvPath = path.join(root, "bench/to-label.csv");
  if (!existsSync(csvPath)) {
    console.error("bench/to-label.csv is missing. Ask Codex to run scripts/sample-for-labels.ts first.");
    process.exit(1);
  }
  const token = randomBytes(9).toString("hex");
  const server = createLabelServer({
    csvPath,
    dataDir: process.env.DATA_DIR ?? path.join(root, "data"),
    cardsDir: path.join(root, "engine/cards"),
    token,
  });
  const host = phone ? "0.0.0.0" : "127.0.0.1";
  server.listen(LABEL_PORT, host, () => {
    console.log(`\nLabel page is ready. Open:\n  http://localhost:${LABEL_PORT}/?t=${token}`);
    const lan = lanAddress();
    if (phone && lan) console.log(`On your phone (same Wi-Fi):\n  http://${lan}:${LABEL_PORT}/?t=${token}`);
    if (!phone) console.log("For your phone too, stop this (Ctrl+C) and run: npm run label -- --phone");
    console.log("Every answer saves right away. Stop with Ctrl+C; run it again to continue where you stopped.\n");
  });
}
