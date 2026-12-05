import { loadEnvConfig } from "@next/env";
import { checkDocument } from "@/engine/check";

loadEnvConfig(process.cwd());

async function main() {
  const url = process.argv[2];
  if (!url || process.argv.length !== 3) {
    process.stderr.write("Usage: npx tsx scripts/check-url.ts <url>\n");
    process.exitCode = 2;
    return;
  }

  const started = Date.now();
  try {
    const result = await checkDocument({ url }, { mode: "live" });
    process.stdout.write(`${JSON.stringify({ elapsedMs: Date.now() - started, ...result }, null, 2)}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The handbook check failed.";
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  }
}

void main();
