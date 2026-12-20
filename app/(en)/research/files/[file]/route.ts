// Serves the files in public-data/research. Only names listed in MANIFEST.json can be asked for.
import { readFileSync } from "node:fs";
import path from "node:path";
import { RESEARCH_DIR, contentType, releaseFileNames } from "@/lib/ui/research";

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }): Promise<Response> {
  const { file } = await ctx.params;
  if (!releaseFileNames().includes(file)) return new Response("Not found", { status: 404 });
  return new Response(readFileSync(path.join(RESEARCH_DIR, file)), {
    headers: {
      "Content-Type": contentType(file),
      "Content-Disposition": `attachment; filename="by-the-book-${file}"`,
    },
  });
}
