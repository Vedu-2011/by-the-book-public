// Serves one research release file (public-data/research). Used by /research/files and /data/files.
import { readFileSync } from "node:fs";
import path from "node:path";
import { RESEARCH_DIR, contentType, releaseFileNames } from "@/lib/ui/research";

/** One release file, saved as `saveAs(name)`. Names outside the manifest get a 404. */
export function serveReleaseFile(file: string, saveAs: (name: string) => string): Response {
  if (!releaseFileNames().includes(file)) return new Response("Not found", { status: 404 });
  return new Response(readFileSync(path.join(RESEARCH_DIR, file)), {
    headers: { "Content-Type": contentType(file), "Content-Disposition": `attachment; filename="${saveAs(file)}"` },
  });
}
