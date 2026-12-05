// Which engine /api/check uses: Codex's checkDocument (engine/check), live, by default.
// CHECK_ENGINE=fake → the stand-in (for local UI work and tests; never spends money).
// No ANTHROPIC_API_KEY → null, and the route answers "unavailable".
import "server-only";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkDocument } from "@/engine/check";
import type { CheckEngine } from "@/lib/ui/check";
import { fakeCheckEngine } from "@/lib/ui/check-fake";

// Vercel functions can only write to /tmp. The engine keeps its spend ledger there; each check is still capped by
// CHECK_MAX_USD (default $0.05), and /api/check allows at most 100 checks a day.
const LEDGER_DIR = path.join(tmpdir(), "bythebook-check");

const realEngine: CheckEngine = ({ url, pdfBytes }, { onProgress, onFindings, onLogic, logic }) =>
  checkDocument(url ? { url } : { pdfBytes }, { mode: "live", dataDir: LEDGER_DIR, onProgress, onFindings, onLogic, logic: logic === true });

export function getCheckEngine(): CheckEngine | null {
  if (process.env.CHECK_ENGINE === "fake") return fakeCheckEngine;
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return realEngine;
}
