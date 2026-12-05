import { readFile } from "node:fs/promises";
import { join } from "node:path";

export type CurrentDocLink = {
  docId: string;
  scope: "school" | "district";
  cds: string[];
  districtCds: string;
  site?: string | null; // the website the crawler found the link on
};

/** A re-checked version of a file (DATA_DIR/recheck/links.jsonl). `replaces` = the old file it takes over from, or null. */
export type RecheckLink = CurrentDocLink & { replaces: string | null };

async function readLinkFile(path: string, label: string): Promise<Record<string, unknown>[] | null> {
  let source: string;
  try {
    source = await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  return source.split(/\r?\n/).filter(Boolean).map((line, index) => {
    let row: unknown;
    try { row = JSON.parse(line); }
    catch { throw new Error(`Invalid JSON on line ${index + 1} of ${label}`); }
    const link = row as Record<string, unknown>;
    if (!row || typeof row !== "object" || typeof link.docId !== "string" || (link.scope !== "school" && link.scope !== "district")
      || !Array.isArray(link.cds) || !link.cds.every((cds) => typeof cds === "string")
      || typeof link.districtCds !== "string") {
      throw new Error(`Invalid document link on line ${index + 1} of ${label}`);
    }
    return link;
  });
}

const toLink = (link: Record<string, unknown>): CurrentDocLink =>
  ({ docId: link.docId as string, scope: link.scope as CurrentDocLink["scope"], cds: link.cds as string[], districtCds: link.districtCds as string, site: typeof link.site === "string" ? link.site : null });

/** Versions the re-check found. A same-year version replaces the old file; a newer year's handbook is added beside it. */
export async function readRecheckLinks(dataDir: string): Promise<RecheckLink[]> {
  const rows = await readLinkFile(join(dataDir, "recheck/links.jsonl"), "recheck/links.jsonl");
  return (rows ?? []).map((row) => ({ ...toLink(row), replaces: typeof row.replaces === "string" ? row.replaces : null }));
}

/** old file id → the re-checked file that replaced it (followed to the newest version). */
export async function readReplacements(dataDir: string): Promise<Map<string, string>> {
  const direct = new Map((await readRecheckLinks(dataDir)).flatMap((link) => link.replaces ? [[link.replaces, link.docId] as const] : []));
  const out = new Map<string, string>();
  for (const oldId of direct.keys()) {
    let id = oldId;
    for (let hop = 0; hop < 20 && direct.has(id); hop += 1) id = direct.get(id)!;
    out.set(oldId, id);
  }
  return out;
}

/** Current pipeline picks are authoritative when present; old append-only docs stay history. Re-checked versions apply on top. */
export async function readCurrentDocLinks(dataDir: string): Promise<CurrentDocLink[] | null> {
  const rows = await readLinkFile(join(dataDir, "raw/doc-links.jsonl"), "raw/doc-links.jsonl");
  if (rows === null) return null;
  const recheck = await readRecheckLinks(dataDir);
  const replaced = await readReplacements(dataDir);
  const kept = rows.map(toLink).filter((link) => !replaced.has(link.docId));
  const added = recheck.filter((link) => !replaced.has(link.docId))
    .map((link): CurrentDocLink => ({ docId: link.docId, scope: link.scope, cds: link.cds, districtCds: link.districtCds }));
  return [...kept, ...added];
}

export async function readCurrentDocIds(dataDir: string): Promise<Set<string> | null> {
  const links = await readCurrentDocLinks(dataDir);
  return links === null ? null : new Set(links.map((link) => link.docId));
}
