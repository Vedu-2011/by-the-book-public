// Guards against a source file silently missing from git. A bare "data/" line in .gitignore once hid app/data/, so
// the /data page was never committed and any deploy from a clean checkout answered 404.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const SOURCE_DIRS = ["app", "components", "lib", "messages", "tests/ui"];
const SKIP = new Set(["node_modules", ".next"]);

function filesUnder(dir: string): string[] {
  const abs = path.join(ROOT, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const rel = path.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(rel) : [rel];
  });
}

/** The files git would ignore (git check-ignore exits 1 when none are). */
function gitIgnored(files: string[]): string[] {
  try {
    return execFileSync("git", ["check-ignore", "--no-index", "--stdin"], { cwd: ROOT, input: files.join("\n") })
      .toString()
      .split("\n")
      .filter(Boolean);
  } catch (error) {
    if ((error as { status?: number }).status === 1) return [];
    throw error;
  }
}

describe("every site source file can be committed", () => {
  it("no file in app/, components/, lib/, messages/ or tests/ui/ is git-ignored", () => {
    const files = SOURCE_DIRS.flatMap(filesUnder);
    expect(files.length).toBeGreaterThan(50);
    expect(gitIgnored(files)).toEqual([]);
  });

  it("the /data page and its downloads exist", () => {
    for (const file of ["page.tsx", "findings.csv/route.ts", "results.json/route.ts", "schools.json/route.ts", "index.json/route.ts"]) {
      expect(existsSync(path.join(ROOT, "app/(en)/data", file)), file).toBe(true);
    }
  });
});
