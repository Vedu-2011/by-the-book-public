import { readFileSync } from "node:fs";
import { join } from "node:path";

export function findingsSourceVersion(root = process.cwd()) {
  const ca = JSON.parse(readFileSync(join(root, "public-data/live/index.json"), "utf8")) as { generatedAt: string };
  const il = JSON.parse(readFileSync(join(root, "public-data/live/states/il/index.json"), "utf8")) as { generatedAt: string };
  return `CA:${ca.generatedAt};IL:${il.generatedAt}`;
}
