// The school list for a data folder, shared by the engine scripts (run-engine, bench). A state folder
// (DATA_DIR/states/<xx>) has its own schools.jsonl and never falls back to California's list.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SchoolSchema, type School } from "@/lib/schema";
import { IlSchoolSchema } from "@/pipeline/states/il/parse";
import { MnSchoolSchema } from "@/pipeline/states/mn/parse";
import { OkSchoolSchema } from "@/pipeline/states/ok/parse";
import { CtSchoolSchema } from "@/pipeline/states/ct/parse";
import { WvSchoolSchema } from "@/pipeline/states/wv/parse";

/** A school row: Illinois (state "IL"), Minnesota ("MN") and Oklahoma ("OK") rows use their own schema; everything else is a California school. */
export function parseSchool(raw: unknown): School {
  const state = raw && typeof raw === "object" ? (raw as { state?: unknown }).state : undefined;
  if (state === "IL") return IlSchoolSchema.parse(raw);
  if (state === "MN") return MnSchoolSchema.parse(raw);
  if (state === "CT") return CtSchoolSchema.parse(raw);
  if (state === "WV") return WvSchoolSchema.parse(raw);
  // The Oklahoma list has no charter column: every row counts as a district school (ok-recess covers charters anyway).
  if (state === "OK") return { ...OkSchoolSchema.parse(raw), charter: false };
  return SchoolSchema.parse(raw);
}

/** The state a school is in (California rows carry no state field). */
export function schoolJurisdiction(school: School): string {
  const state = (school as School & { state?: unknown }).state;
  return typeof state === "string" ? state : "CA";
}

async function readOptional(path: string): Promise<string | null> {
  try { return await readFile(path, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}

/**
 * The folder's schools, or null when it has none. Order: DATA_DIR/schools.jsonl (state folders),
 * DATA_DIR/schools.json, public-data/live/schools.json (California), DATA_DIR/manual/schools.json.
 */
export async function readSchoolList(dataDir: string): Promise<School[] | null> {
  const lines = await readOptional(join(dataDir, "schools.jsonl"));
  if (lines !== null) {
    const rows = lines.split(/\r?\n/).filter(Boolean);
    if (rows.length) return rows.map((line, i) => {
      try { return parseSchool(JSON.parse(line)); }
      catch (error) { throw new Error(`Could not parse school on line ${i + 1} of ${join(dataDir, "schools.jsonl")}: ${(error as Error).message}`); }
    });
  }
  for (const path of [join(dataDir, "schools.json"), join(process.cwd(), "public-data/live/schools.json"), join(dataDir, "manual/schools.json")]) {
    const source = await readOptional(path);
    if (source === null) continue;
    try {
      const parsed: unknown = JSON.parse(source);
      if (Array.isArray(parsed)) return parsed.map(parseSchool);
    } catch (error) {
      throw new Error(`Could not parse schools from ${path}: ${(error as Error).message}`);
    }
  }
  return null;
}
