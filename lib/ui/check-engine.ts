// Which engine /api/check uses: Codex's checkDocument (engine/check), live, by default.
// CHECK_ENGINE=fake → the stand-in (for local UI work and tests; never spends money).
// No ANTHROPIC_API_KEY → null, and the route answers "unavailable".
import "server-only";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkDocument } from "@/engine/check";
import type { CheckEngine } from "@/lib/ui/check";
import { fakeCheckEngine } from "@/lib/ui/check-fake";

// Vercel functions can only write to /tmp. The engine keeps its spend ledger there, with a lock around each AI call, so
// every check gets its own folder: one visitor's check never waits for, or is stopped by, another's. Each check is
// capped by CHECK_MAX_USD (default $0.05), and /api/check allows at most 100 checks a day (counted in Upstash).
const LEDGER_PREFIX = path.join(tmpdir(), "bythebook-check-ledger-");

export async function withOwnLedger<T>(run: (dataDir: string) => Promise<T>): Promise<T> {
  const dataDir = await mkdtemp(LEDGER_PREFIX);
  try {
    return await run(dataDir);
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
}

const realEngine: CheckEngine = ({ url, pdfBytes }, { onProgress, onFindings, onLogic, logic }) =>
  withOwnLedger((dataDir) =>
    checkDocument(url ? { url } : { pdfBytes }, { mode: "live", dataDir, onProgress, onFindings, onLogic, logic: logic === true }));

export function getCheckEngine(): CheckEngine | null {
  if (process.env.CHECK_ENGINE === "fake") return fakeCheckEngine;
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return realEngine;
}
