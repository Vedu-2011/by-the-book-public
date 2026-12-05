import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawn } from "node:child_process";
import { buildReviewDataset, writeReviewCards } from "./review-data";
import { labelsPath, loadLabels, saveLabel } from "./review-store";
import type { Answer } from "./census-lib";

const directory = join(process.cwd(), "bench/person");
const dataset = buildReviewDataset();
writeReviewCards(dataset.cards, directory);
const cardsJson = JSON.stringify(dataset.cards);
const asset = (name: string) => readFileSync(join(process.cwd(), "review", name));
const answerSet = new Set<Answer>(["conflict", "no conflict", "cannot tell"]);

function reply(res: ServerResponse, status: number, body: string, type = "application/json; charset=utf-8"): void {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
  });
  res.end(body);
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => {
      body += chunk;
      if (body.length > 4096) { reject(new Error("Request is too large.")); req.destroy(); }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function isLocalOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return req.method !== "POST";
  try {
    const parsed = new URL(origin);
    const address = server.address();
    const localHost = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    const originPort = parsed.port || (parsed.protocol === "http:" ? "80" : "443");
    return localHost && address !== null && typeof address !== "string" && originPort === String(address.port);
  } catch { return false; }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (!isLocalOrigin(req)) return reply(res, 403, JSON.stringify({ error: "This page only accepts local requests." }));
  if (req.method === "GET" && url.pathname === "/") return reply(res, 200, asset("index.html").toString("utf8"), "text/html; charset=utf-8");
  if (req.method === "GET" && url.pathname === "/app.js") return reply(res, 200, asset("app.js").toString("utf8"), "text/javascript; charset=utf-8");
  if (req.method === "GET" && url.pathname === "/style.css") return reply(res, 200, asset("style.css").toString("utf8"), "text/css; charset=utf-8");
  if (req.method === "GET" && url.pathname === "/api/cards") return reply(res, 200, cardsJson);
  if (req.method === "GET" && url.pathname === "/api/labels") return reply(res, 200, JSON.stringify(loadLabels()));
  if (req.method === "POST" && url.pathname === "/api/labels") {
    try {
      const value = JSON.parse(await readBody(req)) as { id?: unknown; answer?: unknown; note?: unknown };
      if (typeof value.id !== "string" || typeof value.answer !== "string" || !answerSet.has(value.answer as Answer) || typeof value.note !== "string") {
        return reply(res, 400, JSON.stringify({ error: "Card, answer, or note is missing." }));
      }
      if (!dataset.cards.some((card) => card.id === value.id)) return reply(res, 400, JSON.stringify({ error: "That card is not in this review." }));
      saveLabel({ id: value.id, answer: value.answer as Answer, note: value.note });
      return reply(res, 200, JSON.stringify({ saved: true }));
    } catch (error) {
      return reply(res, 400, JSON.stringify({ error: error instanceof Error ? error.message : "Could not save that answer." }));
    }
  }
  return reply(res, 404, JSON.stringify({ error: "Page not found." }));
});

const requestedPort = Number(process.env.REVIEW_PORT ?? 0);
if (!Number.isInteger(requestedPort) || requestedPort < 0 || requestedPort > 65535) throw new Error("REVIEW_PORT must be between 0 and 65535.");
server.listen(requestedPort, "127.0.0.1", () => {
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not read the local server address.");
  const page = `http://127.0.0.1:${address.port}`;
  console.log(`Person review: ${page}`);
  console.log(`Answers: ${labelsPath()}`);
  mkdirSync(dirname(labelsPath()), { recursive: true });
  if (!existsSync(labelsPath())) closeSync(openSync(labelsPath(), "wx", 0o600));
  if (process.platform === "darwin") spawn("open", [page], { detached: true, stdio: "ignore" }).unref();
});
