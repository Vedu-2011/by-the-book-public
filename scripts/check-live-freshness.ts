import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findingsSourceVersion } from "@/scripts/findings-source";

type Artifact = { sourceFindingsGeneratedAt?: string };
export function staleArtifacts(indexAt: string, artifacts: Record<string, Artifact>) {
  return Object.entries(artifacts).filter(([, value]) => value.sourceFindingsGeneratedAt !== indexAt).map(([name]) => name);
}

function main() {
  const root = process.cwd();
  const sourceVersion = findingsSourceVersion(root);
  const required = ["reuse.json", "consistency.json", "trap.json"];
  const liveRoot = join(root, "public-data/live");
  const artifacts: Record<string, Artifact> = {};
  for (const name of required) {
    const path = join(liveRoot, name);
    if (existsSync(path)) artifacts[name] = JSON.parse(readFileSync(path, "utf8")) as Artifact;
  }
  const missing = required.filter((name) => !existsSync(join(liveRoot, name)));
  const stale = staleArtifacts(sourceVersion, artifacts);
  if (missing.length || stale.length) {
    const affected = [...new Set([...missing, ...stale])];
    console.error(`Findings-derived files need rebuilding from state indexes: ${affected.join(", ")}`);
    process.exitCode = 1;
  } else console.log(`Freshness: all ${required.length} findings-derived files match their source-index versions.`);
}

if (process.argv[1]?.endsWith("check-live-freshness.ts")) main();
